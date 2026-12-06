package game.world;

import jakarta.annotation.PostConstruct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.json.JsonMapper;
import java.util.*;
import java.security.SecureRandom;

/** One authoritative world owner in v1. All mutations enter this monitor; no network handler owns game state. */
@Service
public class WorldService {
    @org.springframework.beans.factory.annotation.Autowired private NpcDirector npcs;
    @org.springframework.beans.factory.annotation.Autowired private LogisticsRoster logisticsRoster;
    @org.springframework.beans.factory.annotation.Autowired private LogisticsDemandService logisticsDemands;
    @org.springframework.beans.factory.annotation.Autowired private LogisticsDirector logisticsDirector;
    @org.springframework.beans.factory.annotation.Autowired private LogisticsLedger logisticsLedger;
    private boolean npcDispatching;
    public synchronized boolean advanceNpcs(long now){
        npcDispatching=true;
        try{var actions=new NpcDirector.Actions(){
            public void stop(UUID a){sceneRoutes.remove(a);routes.remove(a);}
            public boolean moving(UUID a){return sceneRoutes.containsKey(a)||routes.containsKey(a);}
            public void navigate(UUID a,NpcNavigation.Leg leg){switch(leg.action()){
                case "move" -> moveScene(a,leg.cell().q(),leg.cell().r(),world.version());
                case "door" -> useDoor(a,leg.door(),world.version());
                case "cross" -> crossScene(a,leg.direction(),world.version());
                case "arrived" -> {}
                default -> throw AccountService.bad("未知导航动作");
            }}
            public void attack(UUID a,UUID target){if(battles.engaged(target))tx.executeWithoutResult(s->battles.joinResident(a,now));else startBattle(a,target,world.version());}
            public void loot(UUID a,UUID corpse,String action){lootCommand(a,new LootService.Command(action,corpse,null,null,world.version(),battles.currentId(a),null));}
            public void claim(UUID a,UUID station,UUID corpse){claimBounty(a,new LawService.Claim(station,corpse,UUID.nameUUIDFromBytes((a+":"+corpse).getBytes(java.nio.charset.StandardCharsets.UTF_8))));}
            public void buy(UUID a,String code,int n){trade(a,new ShopService.Order("buy",List.of(new ShopService.Line(code,n,null)),UUID.randomUUID()));}
            public void life(UUID a,String action){lifeAction(a,action,a);}
        };tx.executeWithoutResult(s->{npcs.prepare(now,actions);logisticsRoster.ensure(now);logisticsDemands.synchronize(now);});
        var cargo=new LogisticsDirector.Actions(){
            public boolean moving(UUID a){return actions.moving(a);}
            public void navigate(UUID a,NpcNavigation.Leg leg){if(!battles.engaged(a)){actions.navigate(a,leg);return;}if(!leg.action().equals("move"))throw AccountService.bad("战斗中须按撤离规则离场");var p=sceneRuntime.position(a);var path=sceneRuntime.map(p.sceneId()).topology().path(p.hex(),leg.cell(),sceneRuntime.occupied(p.sceneId(),a));if(path.isEmpty())throw AccountService.bad("战斗路线受阻");var next=path.getFirst();battles.step(a,next.q(),next.r(),onlineUsers(),System.currentTimeMillis());}
            public void collect(LogisticsLedger.Need need,long at){var request=new HandoverService.Offer(need.carrier(),"gift",List.of(),UUID.randomUUID(),List.of(need.corpse()));UUID id=handovers.proposeLogistics(need.recipient(),request,need.id(),need.version(),null,at);var accepted=handovers.npcAcceptance(id);if(accepted==null)throw AccountService.bad("暂时不能接尸");handovers.accept(need.carrier(),accepted,at);if(battles.engaged(need.recipient()))battles.payHandover(need.recipient(),onlineUsers(),at);}
            public void claim(UUID a,UUID station,UUID corpse,long at){actions.claim(a,station,corpse);}
            public void transfer(LogisticsLedger.Need need,UUID sender,int quantity,long cost,long at){var request=new HandoverService.Offer(need.carrier(),"sell",List.of(new HandoverService.Line(need.code(),quantity)),UUID.randomUUID());UUID id=handovers.proposeLogistics(sender,request,need.id(),need.version(),cost,at);var accepted=handovers.npcAcceptance(id);if(accepted==null)throw AccountService.bad("调货接收失败");handovers.accept(need.carrier(),accepted,at);if(battles.engaged(sender))battles.payHandover(sender,onlineUsers(),at);}
            public void buy(UUID a,String code,int quantity,UUID post,long at){UUID receipt=UUID.randomUUID();long price=db.queryForObject("select buy_price from item_definitions where code=?",Long.class,code);trade(a,new ShopService.Order("buy",List.of(new ShopService.Line(code,quantity,null)),receipt));logisticsLedger.purchase(a,post,code,quantity,price,receipt,at);}
            public void deliver(LogisticsLedger.Need need,long at){int quantity=need.reserved();logisticsLedger.releaseForHandover(need.id(),need.version(),need.carrier(),quantity);var request=new HandoverService.Offer(need.recipient(),"sell",List.of(new HandoverService.Line(need.code(),quantity)),UUID.randomUUID());UUID id=handovers.proposeLogistics(need.carrier(),request,need.id(),need.version(),null,at);var accepted=handovers.npcAcceptance(id);if(accepted==null)throw AccountService.bad("收货方暂不接受配送");handovers.accept(need.recipient(),accepted,at);if(battles.engaged(need.carrier()))battles.payHandover(need.carrier(),onlineUsers(),at);hotbar.sync(need.carrier());hotbar.sync(need.recipient());}
        };
        battles.logisticsAction((actor,at)->{
            var deliverable=logisticsLedger.query("where carrier=? and kind='supply' and reserved>0 and state in ('claimed','pickup') order by urgency desc,created_at,id",actor);
            if(deliverable.isEmpty())return false;
            var n=deliverable.getFirst();var a=sceneRuntime.position(actor);var b=sceneRuntime.position(n.recipient());
            if(a==null||b==null||!characters.get(n.recipient()).alive()||!a.sceneId().equals(b.sceneId()))return false;
            if(WorldMap.distance(a.hex(),b.hex())==1){cargo.deliver(n,at);return true;}
            var map=sceneRuntime.map(a.sceneId());var occupied=sceneRuntime.occupied(a.sceneId(),actor);List<WorldMap.Hex> shortest=null;
            for(var goal:b.hex().neighbors()){var path=map.topology().path(a.hex(),goal,occupied);if(!path.isEmpty()&&(shortest==null||path.size()<shortest.size()))shortest=path;}
            if(shortest==null)return false;var next=shortest.getFirst();battles.step(actor,next.q(),next.r(),onlineUsers(),at);return true;
        });
        boolean logisticsChanged=false;for(UUID actor:logisticsDirector.ready(now))try{tx.executeWithoutResult(s->logisticsDirector.act(actor,world,now,cargo));logisticsChanged=true;}catch(org.springframework.web.server.ResponseStatusException rejected){tx.executeWithoutResult(s->logisticsDirector.rejected(actor,now));}
        return npcs.tick(now,actions)||logisticsChanged;}finally{npcDispatching=false;}
    }
    /** Advances queued NPC routes through the same terrain/occupancy step as human routes. */
    synchronized void stepNpcRoutes(){tx.executeWithoutResult(s->{for(var e:new ArrayList<>(sceneRoutes.entrySet())){UUID a=e.getKey();if(!characters.get(a).npc())continue;var route=e.getValue();if(battles.engaged(a)||!characters.get(a).alive()||route.steps().isEmpty()){sceneRoutes.remove(a);continue;}if(!sceneRuntime.step(a,route.sceneId(),route.steps().remove())||route.steps().isEmpty())sceneRoutes.remove(a);}});}
    private final JdbcTemplate db;private final AccountService accounts;private final TransactionTemplate tx;
    private final JsonMapper json=JsonMapper.builder().build();
    private WorldMap world;
    private final Map<UUID,ArrayDeque<WorldMap.Hex>> routes=new HashMap<>();
    private record SceneRoute(UUID sceneId,ArrayDeque<WorldMap.Hex> steps) {}
    @org.springframework.beans.factory.annotation.Autowired private SkillPreparation preparations;
    @org.springframework.beans.factory.annotation.Autowired private BattleExploration exploration;
    @org.springframework.beans.factory.annotation.Autowired private SceneActionReceipts sceneActionReceipts;
    @org.springframework.beans.factory.annotation.Autowired private SceneLoggingCamp camps;
    private final ArrayDeque<BattleExploration.Effect> explorationEffects=new ArrayDeque<>();
    public synchronized Object exploreAction(UUID actor,String version,String action,Integer q,Integer r,UUID requestId){
        long now=System.currentTimeMillis();
        if(requestId==null)throw AccountService.bad("缺少动作编号");
        var resolved=tx.execute(s->{
            if(!sceneActionReceipts.reserve(actor,requestId,action,q,r,now))return null;
            sceneReady(actor,version);
            var position=sceneRuntime.position(actor);
            if(position==null)throw AccountService.bad("请先进入局部地图");
            if(sceneRoutes.containsKey(actor))throw AccountService.bad("请先停下");
            if(q!=null&&r!=null&&battles.sceneEncounterActive(position.sceneId()))throw AccountService.bad("此场景已有战斗，请先加入");
            var outcome=exploration.act(actor,position,action,q,r,now);
            var target=outcome.enemies().stream().filter(id->!battles.engaged(id))
                .filter(id->characters.get(id).npc()||accounts.get(id).approved()).findFirst();
            if(target.isPresent()&&characters.get(actor).alive()){
                battles.start(actor,target.get(),version,world,now,outcome.enemies());
                battles.actorIds().forEach(combatActor->{production.cancel(combatActor);resources.cancel(combatActor);releaseChest(combatActor);});
            }
            return outcome;
        });
        if(resolved!=null){
            if(resolved.effect()!=null){
                explorationEffects.removeIf(e->now-e.happenedAt()>e.lifetime());
                explorationEffects.add(resolved.effect());
            }
            battles.actorIds().forEach(id->{sceneRoutes.remove(id);routes.remove(id);});
            battleRevision++;broadcast();
        }
        return Map.of("preparation",preparations.state(actor,now).name(),"battle",battles.engaged(actor));
    }
    private final Map<UUID,SceneRoute> sceneRoutes=new HashMap<>();
    @org.springframework.beans.factory.annotation.Autowired private SceneRuntime sceneRuntime;
    private record Connection(UUID user,String token,String ip,WebSocketSession socket) {}
    private final Map<String,Connection> connections=new HashMap<>();
    public record Emote(UUID accountId,String code,long startedAt,long expiresAt,UUID sceneId) {}
    private static final Set<String> EMOTE_CODES=Set.of("happy","sad","angry","question","thumb","heart","help","ok");
    private final Map<UUID,Emote> emotes=new HashMap<>();
    private long tick=0,battleRevision=0,passageRevision=-1;
    private final ResourceService resources;private final ModerationService moderation;
    private final CharacterService characters;private final EquipmentService equipment;
    private final BattleService battles;private final FerryService ferry;private final HotbarService hotbar;
    private final LootService loot;private final SkillService skills;
    @org.springframework.beans.factory.annotation.Autowired private StatusService statuses;
    @org.springframework.beans.factory.annotation.Autowired private ShopService shops;
    @org.springframework.beans.factory.annotation.Autowired private SceneService scenes;
    @org.springframework.beans.factory.annotation.Autowired private ProductionService production;
    @org.springframework.beans.factory.annotation.Autowired private ProductionResults productionResults;
    @org.springframework.beans.factory.annotation.Autowired private SceneContentService content;
    @org.springframework.beans.factory.annotation.Autowired private TownService towns;
    @org.springframework.beans.factory.annotation.Autowired private HandoverService handovers;
    @org.springframework.beans.factory.annotation.Autowired private LawService law;
    public synchronized Object handovers(UUID actor){tx.executeWithoutResult(s->handovers.prune(onlineUsers()));return handovers.view(actor);}
    public synchronized Object offer(UUID actor,HandoverService.Offer request){if(!characters.get(actor).npc()&&!onlineUsers().contains(actor))throw AccountService.bad("请先连接游戏世界");tx.executeWithoutResult(s->handovers.prune(onlineUsers()));var id=tx.execute(s->{var result=handovers.propose(actor,request,System.currentTimeMillis());var accepted=handovers.npcAcceptance(result);if(accepted!=null){handovers.accept(request.recipient(),accepted,System.currentTimeMillis());if(battles.engaged(actor))battles.payHandover(actor,onlineUsers(),System.currentTimeMillis());}return result;});battleRevision++;broadcast();return Map.of("id",id);}
    public synchronized Object acceptHandover(UUID actor,HandoverService.Accept request){tx.executeWithoutResult(s->handovers.prune(onlineUsers()));var result=tx.execute(s->{boolean old=handovers.completed(request.offerId());var out=handovers.accept(actor,request,System.currentTimeMillis());UUID sender=handovers.sender(request.offerId());if(!old&&battles.engaged(sender))battles.payHandover(sender,onlineUsers(),System.currentTimeMillis());hotbar.sync(actor);hotbar.sync(sender);return out;});battleRevision++;broadcast();return result;}
    public synchronized void cancelHandover(UUID actor,UUID id){tx.executeWithoutResult(s->handovers.cancel(actor,id));broadcast();}
    public synchronized Object lawStations(UUID actor){return law.stations(actor);}
    public synchronized Object requestNpcStop(UUID actor,UUID target){return tx.execute(s->{
        characters.requireAlive(actor);var npc=characters.get(target);var a=sceneRuntime.position(actor);var b=sceneRuntime.position(target);long now=System.currentTimeMillis();
        if(!npc.npc()||a==null||b==null||!a.sceneId().equals(b.sceneId())||WorldMap.distance(a.hex(),b.hex())>1)throw AccountService.bad("请靠近要请求停留的NPC");
        if(Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from logistics_stops where requester=? and target=? and requested_at>?)",Boolean.class,actor,target,now-10000)))throw AccountService.bad("请稍后再请求");
        boolean accepted=npc.alive()&&!battles.engaged(target)&&npc.hp()*3>npc.maxHp()&&!Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from npc_tasks where actor_id=? and task in ('pursue','collect'))",Boolean.class,target));
        db.update("insert into logistics_stops(requester,target,requested_at,expires_at,accepted) values(?,?,?,?,?) on conflict(requester,target) do update set requested_at=excluded.requested_at,expires_at=excluded.expires_at,accepted=excluded.accepted",actor,target,now,now+5000,accepted);
        if(accepted){sceneRoutes.remove(target);routes.remove(target);}return Map.of("accepted",accepted,"message",accepted?"对方同意短暂停留":"对方正在忙，未同意停留");
    });}
    public synchronized Object logisticsView(UUID actor,boolean admin){
        var needs=admin?db.queryForList("select n.id,n.kind,n.state,n.remaining,n.delivered,n.message,coalesce(c.name,'驻点备货') as recipient,coalesce(i.name,'尸体') as item from logistics_needs n left join characters c on c.id=n.recipient left join item_definitions i on i.code=n.code order by n.id desc limit 100"):db.queryForList("select n.id,n.kind,n.state,n.remaining,n.delivered,n.message,coalesce(c.name,'官方人员') as recipient,coalesce(i.name,'尸体') as item from logistics_needs n left join characters c on c.id=n.recipient left join item_definitions i on i.code=n.code where n.recipient=? or n.carrier=? order by n.id desc limit 100",actor,actor);
        var events=admin?db.queryForList("select e.id,e.kind,e.code,e.quantity,e.copper,e.happened_at,coalesce(c.name,'已离开人员') as actor from logistics_events e left join characters c on c.id=e.actor order by e.id desc limit 100"):List.of();
        return Map.of("admin",admin,"needs",needs,"events",events);
    }
    public synchronized Object lawBoard(UUID actor,UUID station){return tx.execute(s->law.board(actor,station,System.currentTimeMillis()));}
    public synchronized Object lawEligible(UUID actor,UUID station){return law.eligible(actor,station);}
    public synchronized Object claimBounty(UUID actor,LawService.Claim claim){var result=tx.execute(s->law.claim(actor,claim,System.currentTimeMillis()));broadcast();return result;}
    public synchronized Object production(UUID actor){return production.view(actor);}
    public synchronized void startProduction(UUID actor,ProductionService.Start request){sceneReady(actor,world.version());if(!characters.get(actor).npc()&&!onlineUsers().contains(actor))throw AccountService.bad("请先连接游戏世界");if(routes.containsKey(actor)||sceneRoutes.containsKey(actor))throw AccountService.bad("请先停下再开始任务");tx.executeWithoutResult(s->{long now=System.currentTimeMillis();production.start(actor,world,request,now);preparations.interrupt(actor,now);});broadcast();}
    public synchronized void cancelProduction(UUID actor){tx.executeWithoutResult(s->production.cancel(actor));broadcast();}
    private void requireShop(UUID id){characters.requireAlive(id);ferry.requireAshore(id);if(battles.engaged(id))throw AccountService.bad("战斗中不能交易");if(routes.containsKey(id)||sceneRoutes.containsKey(id))throw AccountService.bad("请先停下");towns.requireService(id,"shop");}
    public synchronized Object shop(UUID id){requireShop(id);return shops.view(id);}
    public synchronized Object trade(UUID id,ShopService.Order order){var result=tx.execute(s->{var saved=shops.replay(id,order);if(saved!=null)return saved;requireShop(id);var out=shops.transact(id,order);hotbar.sync(id);return out;});battleRevision++;broadcast();return result;}
    WorldService(JdbcTemplate db,AccountService accounts,PlatformTransactionManager manager,ResourceService resources,ModerationService moderation,BattleService battles,FerryService ferry,CharacterService characters,EquipmentService equipment,HotbarService hotbar,LootService loot,SkillService skills){this.skills=skills;this.loot=loot;this.hotbar=hotbar;this.characters=characters;this.equipment=equipment;this.ferry=ferry;this.moderation=moderation;this.resources=resources;this.db=db;this.accounts=accounts;this.battles=battles;tx=new TransactionTemplate(manager);}
    @PostConstruct void load(){
        var rows=db.queryForList("select document from worlds where id=1",String.class);
        if(rows.isEmpty()) {world=WorldMap.generate(new SecureRandom().nextLong());db.update("insert into worlds values(1,?)",json.writeValueAsString(world));}
        else world=json.readValue(rows.getFirst(),WorldMap.class);
        WorldMap previous=world;world=WorldMap.expand(world);
        battles.world(world);
        scenes.initialize(world.version());
        battles.passages(scenes::open);characters.passages(scenes::open);
        sceneRoutes.clear();routes.clear();
        tx.executeWithoutResult(s->{
            // Unfinished long actions are interrupted on process restart, never completed offline.
            db.update("delete from world_actions");
            production.restart();loot.restartViews();
            db.update("update handovers set state='cancelled' where state='pending'");
            db.update("update characters set timer_kind=null,timer_end=0 where timer_kind='rest'");
            if(!previous.version().equals(world.version())){
                db.update("update worlds set document=? where id=1",json.writeValueAsString(world));
                db.update("update battle_encounters set world_version=? where world_version=?",world.version(),previous.version());
                db.update("update loot_containers set world_version=? where world_version=?",world.version(),previous.version());
            }
            boolean empty=resources.nodes().isEmpty();resources.initialize(world);
            if(!empty&&!previous.version().equals(world.version()))resources.extend(previous,world);
            ferry.initialize(world,System.currentTimeMillis());characters.initialize(world,System.currentTimeMillis());
            law.initialize(world);
            npcs.initialize(world);
            battles.recoverAfterRestart(System.currentTimeMillis());
            sceneRuntime.reconcile(world);
        });
    }
    public synchronized WorldMap map(){return world;}
    public synchronized WorldMap clientMap(){
        var site=sceneRuntime.campSite(world);
        if(site==null)return world;
        return new WorldMap(world.version(),world.seed(),world.name(),world.radius(),world.spawn(),world.tiles().stream()
            .map(tile->tile.hex().equals(site)?new WorldMap.Tile(tile.q(),tile.r(),tile.terrain(),tile.road(),
                new WorldMap.Place(SceneLoggingCamp.NAME,"ruin","进入森林观察巡逻，寻找营地货箱。")):tile).toList());
    }
    public synchronized Object scene(UUID actor){
        var position=sceneRuntime.position(actor);
        if(position==null)return Map.of("active",false);
        var map=sceneRuntime.map(position.sceneId());
        if(map.level()==3&&map.generationVersion()<2&&Boolean.TRUE.equals(tx.execute(s->towns.upgradeEntrance(map)))){
            broadcast();
            return Map.of("active",true,"map",sceneRuntime.map(map.id()),"position",sceneRuntime.position(actor));
        }
        return Map.of("active",true,"map",map,"position",position);
    }
    private void sceneReady(UUID actor,String version){if(!world.version().equals(version))throw AccountService.bad("世界已更新");characters.requireAlive(actor);ferry.requireAshore(actor);if(battles.engaged(actor))throw AccountService.bad("战斗中请使用战斗行动与撤离");if(!characters.get(actor).npc()&&!accounts.get(actor).approved())throw AccountService.bad("游戏权限已撤销");}
    public synchronized void enterScene(UUID actor,String version){
        sceneReady(actor,version);if(routes.containsKey(actor))throw AccountService.bad("请先停下再进入");
        tx.executeWithoutResult(s->{var c=characters.get(actor);var existing=battles.summaries(version).stream().filter(b->b.q()==c.q()&&b.r()==c.r()).findFirst();if(existing.isPresent())battles.join(actor,existing.get().id(),version,world,System.currentTimeMillis());else{var map=sceneRuntime.outdoor(world,c.hex());sceneRuntime.enter(actor,map,false,sceneRuntime.incoming(actor,map));}production.cancel(actor);releaseChest(actor);resources.cancel(actor);characters.cancelTimer(actor);});
        sceneRoutes.remove(actor);battleRevision++;broadcast();
    }
    public synchronized void useDoor(UUID actor,UUID doorId,String version){
        sceneReady(actor,version);if(routes.containsKey(actor)||sceneRoutes.containsKey(actor))throw AccountService.bad("请先停下再过门");
        tx.executeWithoutResult(s->{var p=sceneRuntime.position(actor);if(p==null)throw AccountService.bad("请先进入地块");var door=towns.requireDoor(p.sceneId(),doorId,p.hex());var destination=sceneRuntime.map(door.destinationScene());
            if(towns.upgradeEntrance(destination)){
                destination=sceneRuntime.map(destination.id());
                door=towns.requireDoor(p.sceneId(),doorId,p.hex());
            }
            var cell=TownService.landing(destination,door.destination(),sceneRuntime.occupied(destination.id(),actor));if(cell==null)throw AccountService.bad("这扇门附近没有空位");
            preparations.interrupt(actor,System.currentTimeMillis());production.cancel(actor);releaseChest(actor);resources.cancel(actor);characters.cancelTimer(actor);sceneRuntime.put(actor,destination.id(),cell);if(destination.level()==2)characters.relocate(actor,destination.owner().q(),destination.owner().r());battles.joinResident(actor,System.currentTimeMillis());
        });sceneRoutes.remove(actor);battleRevision++;broadcast();
    }
    public synchronized void leaveScene(UUID actor,String version){sceneReady(actor,version);tx.executeWithoutResult(s->{var p=sceneRuntime.position(actor);if(p==null)return;if(sceneRuntime.map(p.sceneId()).level()!=2)throw AccountService.bad("室内必须从门离开");sceneRuntime.leave(actor);preparations.interrupt(actor,System.currentTimeMillis());production.cancel(actor);releaseChest(actor);resources.cancel(actor);characters.cancelTimer(actor);});sceneRoutes.remove(actor);battleRevision++;broadcast();}
    public synchronized void crossScene(UUID actor,int direction,String version){
        sceneReady(actor,version);if(direction<0||direction>5)throw AccountService.bad("方向无效");
        tx.executeWithoutResult(s->{var p=sceneRuntime.position(actor);if(p==null)throw AccountService.bad("请先进入二级地图");var map=sceneRuntime.map(p.sceneId());if(map.level()!=2)throw AccountService.bad("室内必须从门离开");if(!SceneRuntime.sides(p.hex(),map.radius()).contains(direction))throw AccountService.bad("请先走到对应边缘");
            var d=BattleService.DIRECTIONS.get(direction);var to=new WorldMap.Hex(map.owner().q()+d.q(),map.owner().r()+d.r());if(!scenes.open(map.owner(),to))throw AccountService.bad("通道已封闭");
            var existing=battles.summaries(version).stream().filter(b->b.q()==to.q()&&b.r()==to.r()).findFirst();
            if(existing.isPresent())battles.join(actor,existing.get().id(),version,world,System.currentTimeMillis());else{var target=sceneRuntime.outdoor(world,to);var cell=SceneRuntime.edgeCell(target,(direction+3)%6,sceneRuntime.occupied(target.id(),actor));if(cell==null)throw AccountService.bad("对应边缘没有合法空位");sceneRuntime.put(actor,target.id(),cell);characters.relocate(actor,to.q(),to.r());}
            sceneRuntime.arrived(actor,version,map.owner(),to);preparations.interrupt(actor,System.currentTimeMillis());production.cancel(actor);releaseChest(actor);resources.cancel(actor);characters.cancelTimer(actor);
        });sceneRoutes.remove(actor);battleRevision++;broadcast();
    }
    public synchronized List<WorldMap.Hex> previewScene(UUID actor,int q,int r,String version,boolean adjacent){
        sceneReady(actor,version);
        var p=sceneRuntime.position(actor);
        if(p==null)throw AccountService.bad("请先进入场景");
        var target=new WorldMap.Hex(q,r);
        if(!adjacent){
            if(p.hex().equals(target))return List.of();
            var path=sceneRuntime.path(actor,target);
            if(path.isEmpty())throw AccountService.bad("此处不可到达");
            return path;
        }
        List<WorldMap.Hex> shortest=null;
        for(var neighbor:target.neighbors()){
            if(p.hex().equals(neighbor))return List.of();
            var path=sceneRuntime.path(actor,neighbor);
            if(!path.isEmpty()&&(shortest==null||path.size()<shortest.size()))shortest=path;
        }
        if(shortest==null)throw AccountService.bad("没有可到达的操作位置");
        return shortest;
    }
    public List<WorldMap.Hex> moveScene(UUID actor,int q,int r,String version){
        return moveScene(actor,q,r,version,false);
    }
    public synchronized List<WorldMap.Hex> moveScene(UUID actor,int q,int r,String version,boolean adjacent){
        var path=previewScene(actor,q,r,version,adjacent);
        if(path.isEmpty()){
            sceneRoutes.remove(actor);
            broadcast();
            return path;
        }
        var position=sceneRuntime.position(actor);
        tx.executeWithoutResult(s->{preparations.interrupt(actor,System.currentTimeMillis());production.moving(actor);releaseChest(actor);resources.cancel(actor);characters.cancelTimer(actor);});
        sceneRoutes.put(actor,new SceneRoute(position.sceneId(),new ArrayDeque<>(path)));
        broadcast();
        return path;
    }
    private record SnapshotFrame(Map<String,Object> envelope,List<Map<String,Object>> players,
        Map<UUID,CharacterService.Character> profiles,Set<UUID> battling,long now,FerryService.State ferry,
        List<LootService.Container> ground,List<WorldPassages.Edge> blocked,List<ProductionService.VisualAction> visualActions,Map<UUID,String> preparationVisuals) {}

    public synchronized Map<String,Object> snapshot(){return snapshot(null);}
    public synchronized Map<String,Object> snapshot(UUID viewer){return snapshot(viewer,readSnapshotFrame());}
    private SnapshotFrame readSnapshotFrame(){
        Set<UUID> online=new HashSet<>();connections.values().forEach(c->online.add(c.user));
        Set<UUID> battling=battles.actorIds();
        var profiles=new HashMap<UUID,CharacterService.Character>();
        var charactersInWorld=characters.all();
        charactersInWorld.forEach(c->profiles.put(c.id(),c));
        // Pending accounts have never entered the world and must not appear on the map.
        Set<UUID> entered=new HashSet<>(db.queryForList("select id from accounts where entered=true",UUID.class));
        var players=charactersInWorld.stream().filter(c->!c.life().equals("dead")&&(entered.contains(c.id())||c.kind().equals("monster"))).map(c->{
            Map<String,Object> p=new LinkedHashMap<>();p.put("id",c.id());p.put("username",law.displayName(c.id(),c.name()));p.put("q",c.q());p.put("r",c.r());p.put("color",c.npc()?("claw".equals(c.species())?"#6c7a48":"#b0524a"):accounts.get(c.id()).color());p.put("species",c.species());p.put("online",c.npc()||online.contains(c.id()));p.put("moving",routes.containsKey(c.id()));p.put("inBattle",battling.contains(c.id()));p.put("kind",c.kind());p.put("life",c.life());p.put("hp",c.hp());p.put("maxHp",c.maxHp());p.put("appearance",CharacterVisuals.of(c));return p;
        }).toList();
        long now=System.currentTimeMillis();
        return new SnapshotFrame(Map.of("type","state","version",world.version(),"tick",tick,"serverTime",now,
            "resources",resources.nodes(),"actions",resources.actions(),"battles",battles.summaries(world.version()),
            "battleRevision",battleRevision),players,profiles,battling,now,ferry.state(),loot.ground(world.version(),now),scenes.blocked(),production.visualActions(),preparations.visibleStates(now));
    }
    private Map<String,Object> snapshot(UUID viewer,SnapshotFrame frame){
        var viewing=viewer==null?null:frame.profiles().get(viewer);
        if(viewer!=null&&viewing==null)throw AccountService.bad("角色不存在");
        boolean soul=viewing!=null&&viewing.life().equals("soul");
        var local=viewer==null||soul?null:sceneRuntime.position(viewer);
        UUID scene=local==null?null:local.sceneId();
        long now=frame.now();
        var battling=frame.battling();
        var visibleEmotes=viewer==null||soul?List.<Emote>of():emotes.values().stream()
            .filter(e->e.expiresAt()>now&&!battling.contains(e.accountId())&&Objects.equals(scene,e.sceneId()))
            .filter(e->{var origin=sceneRuntime.position(e.accountId());return Objects.equals(scene,origin==null?null:origin.sceneId());})
            .toList();
        var out=new LinkedHashMap<String,Object>(frame.envelope());
        out.put("players",frame.players().stream().filter(p->soul?viewer.equals(p.get("id")):!"soul".equals(p.get("life"))).map(p->{var row=new LinkedHashMap<>(p);row.put("activity",frame.preparationVisuals().get(p.get("id")));return row;}).toList());
        out.put("emotes",visibleEmotes);
        out.put("visualActions",soul?List.of():frame.visualActions().stream().filter(a->Objects.equals(scene,a.sceneId())).toList());
        out.put("ferry",soul?null:frame.ferry());
        if(soul){out.put("resources",List.of());out.put("actions",List.of());out.put("battles",List.of());}
        out.put("loot",soul?List.of():frame.ground());
        out.put("blockedEdges",frame.blocked());
        out.put("scenePosition",local);out.put("sceneDoors",local==null?List.of():towns.doors(local.sceneId()));out.put("sceneService",local==null?null:towns.service(viewer));
        if(local!=null){
            out.put("fireballPreparation",preparations.state(viewer,now).name());
            out.put("sceneEffects",explorationEffects.stream().filter(e->e.sceneId().equals(local.sceneId())&&now-e.happenedAt()<=e.lifetime()).toList());
        }
        if(local!=null&&!battling.contains(viewer))out.put("sceneLoot",loot.nearby(new LootService.Context(viewer,world.version(),viewing.q(),viewing.r(),null,null,null),now));
        if(local!=null){out.put("sceneMoving",sceneRoutes.containsKey(viewer));out.put("sceneResidents",sceneRuntime.residents(local.sceneId()).stream().map(p->{var c=characters.get(p.characterId());Map<String,Object> row=new LinkedHashMap<>(Map.of("id",p.characterId(),"q",p.q(),"r",p.r(),"username",law.displayName(c.id(),c.name()),"life",c.life(),"hp",c.hp(),"maxHp",c.maxHp(),"kind",c.kind()));row.put("appearance",CharacterVisuals.of(c));row.put("activity",frame.preparationVisuals().get(c.id()));row.put("species",c.species());row.put("moving",sceneRoutes.containsKey(c.id()));return row;}).toList());}
        if(viewing!=null){out.put("character",viewing);out.put("inventory",resources.inventory(viewer));out.put("carriedCorpses",loot.carried(viewer));out.put("production",production.view(viewer));out.put("actionResults",productionResults.recent(viewer));out.put("chestViews",loot.views());out.put("chestRestocks",loot.restocks());if(local!=null)out.put("sceneObjects",content.objects(local.sceneId(),now));}return out;
    }
    public synchronized AccountService.Account register(String name,String pass){return tx.execute(s->{var a=accounts.register(name,pass,world.spawn());characters.ensurePlayers();equipment.give(a.id(),"copper_coin",30);return a;});}
    public record RoutePreview(String version,WorldMap.Hex origin,List<WorldMap.Hex> path) {}

    public synchronized RoutePreview previewRoute(UUID id,int q,int r,String version){
        return planWorldRoute(id,q,r,version,null);
    }

    private RoutePreview planWorldRoute(UUID id,int q,int r,String version,WorldMap.Hex expectedOrigin){
        sceneRuntime.requireWorld(id);
        if(!world.version().equals(version))throw AccountService.bad("世界已更新，请刷新地图后重试");
        AccountService.Account a=accounts.get(id);
        if(!a.approved())throw AccountService.bad("游戏权限已被撤销");
        ferry.requireAshore(id);
        String life=characters.get(id).life();
        if(life.equals("down"))throw AccountService.bad("倒地后无法移动");
        if(battles.engaged(id))throw AccountService.bad("角色正在战斗中，大世界视角只能查看");
        WorldMap.Hex target=new WorldMap.Hex(q,r),from=new WorldMap.Hex(a.q(),a.r());
        if(expectedOrigin!=null&&!from.equals(expectedOrigin))throw AccountService.bad("当前位置已变化，请重新预览路线");
        if(from.equals(target))return new RoutePreview(version,from,List.of());
        boolean soul=life.equals("soul");
        if(!soul&&battles.blocked(q,r))throw AccountService.bad("此格正在战斗，已封锁通行；请从相邻格选择参战");
        var available=new HashMap<>(world.index());
        if(!soul)battles.summaries(world.version()).forEach(b->available.remove(new WorldMap.Hex(b.q(),b.r())));
        List<WorldMap.Hex> path=WorldMap.path(available,from,target,false,scenes::open);
        if(path.isEmpty())throw AccountService.bad("无法到达这里，请选择陆地或经桥梁绕行");
        return new RoutePreview(version,from,path);
    }

    public List<WorldMap.Hex> move(UUID id,int q,int r,String version){
        return move(id,q,r,version,null);
    }

    public synchronized List<WorldMap.Hex> move(UUID id,int q,int r,String version,WorldMap.Hex expectedOrigin){
        List<WorldMap.Hex> path=planWorldRoute(id,q,r,version,expectedOrigin).path();
        if(path.isEmpty()){routes.remove(id);return path;}
        tx.executeWithoutResult(s->{production.moving(id);releaseChest(id);resources.cancel(id);characters.cancelTimer(id);});
        routes.put(id,new ArrayDeque<>(path));broadcast();return path;
    }
    public synchronized void stop(UUID id){
        ferry.requireAshore(id);
        if(characters.get(id).life().equals("down"))throw AccountService.bad("倒地后无法移动");
        if(battles.engaged(id))throw AccountService.bad("角色正在战斗中，大世界视角只能查看");
        routes.remove(id);sceneRoutes.remove(id);tx.executeWithoutResult(s->{production.cancel(id);resources.cancel(id);releaseChest(id);camps.released(System.currentTimeMillis());});broadcast();
    }
    public synchronized void connect(UUID id,String token,String ip,WebSocketSession raw){
        // Approval is checked again under the world lock to serialize against revocation.
        try{accounts.authenticate(token);moderation.requireGame(id,ip);}catch(Exception e){try{raw.close(CloseStatus.POLICY_VIOLATION);}catch(Exception ignored){}return;}
        if(!accounts.get(id).approved()){try{raw.close(CloseStatus.POLICY_VIOLATION);}catch(Exception ignored){}return;}
        if(connections.size()>=40){try{raw.close(CloseStatus.SERVICE_OVERLOAD);}catch(Exception ignored){}return;}
        boolean wasOnline=onlineUsers().contains(id);
        db.update("update accounts set entered=true where id=?",id);
        connections.put(raw.getId(),new Connection(id,token,ip,new ConcurrentWebSocketSessionDecorator(raw,2000,131072)));
        boolean resumed=battles.resume(id,System.currentTimeMillis());
        if(resumed||!wasOnline&&battles.engaged(id))battleRevision++;
        broadcast();
    }
    public synchronized void disconnect(String socketId){
        Connection c=connections.remove(socketId);
        if(c!=null && connections.values().stream().noneMatch(x->x.user.equals(c.user))){
            routes.remove(c.user);sceneRoutes.remove(c.user);tx.executeWithoutResult(s->{production.cancel(c.user);resources.cancel(c.user);releaseChest(c.user);});characters.cancelTimer(c.user);
            if(battles.engaged(c.user))battleRevision++;
        }
        broadcast();
    }
    public synchronized void closeUser(UUID id){
        routes.remove(id);sceneRoutes.remove(id);tx.executeWithoutResult(s->{production.cancel(id);resources.cancel(id);releaseChest(id);});emotes.remove(id);characters.cancelTimer(id);
        var matches=connections.entrySet().stream().filter(e->e.getValue().user.equals(id)).toList();
        for(var e:matches){connections.remove(e.getKey());try{e.getValue().socket.close(CloseStatus.POLICY_VIOLATION);}catch(Exception ignored){}}
        if(!matches.isEmpty()&&battles.engaged(id))battleRevision++;
        broadcast();
    }
    public synchronized void approve(UUID actor,UUID target,boolean allowed){
        var a=accounts.get(target);
        if(a.admin())throw AccountService.bad("不能撤销管理员的游戏权限");
        tx.executeWithoutResult(s->{db.update("update accounts set approved=? where id=?",allowed,target);audit(actor,allowed?"approve":"revoke",target.toString());});
        if(!allowed){boolean removed=Boolean.TRUE.equals(tx.execute(s->{resources.cancel(target);return battles.remove(target,onlineUsers(),System.currentTimeMillis());}));if(removed)battleRevision++;closeUser(target);}else broadcast();
    }
    public synchronized void resetPassword(UUID actor,UUID target,String password){
        if(accounts.get(target).admin())throw AccountService.bad("管理员密码请通过服务器维护流程修改");
        tx.executeWithoutResult(s->{accounts.resetPassword(target,password);audit(actor,"reset-password",target.toString());});closeUser(target);
    }
    public synchronized WorldMap regenerate(UUID actor){
        WorldMap next=WorldMap.expand(WorldMap.generate(new SecureRandom().nextLong()));
        tx.executeWithoutResult(s->{db.update("update worlds set document=? where id=1",json.writeValueAsString(next));
            production.restart();loot.restartViews();db.update("update accounts set q=?,r=?",next.spawn().q(),next.spawn().r());resources.reset(next);loot.resetGround();battles.reset();ferry.reset(next,System.currentTimeMillis());characters.reset(next,System.currentTimeMillis());audit(actor,"regenerate",next.version());});
        world=next;battles.world(world);scenes.initialize(world.version());law.initialize(world);npcs.initialize(world);routes.clear();sceneRoutes.clear();sceneRuntime.reconcile(world);emotes.clear();battleRevision++;broadcast();return world;
    }
    private LootService.Context lootContext(UUID id,String version,UUID battleId){
        if(!world.version().equals(version))throw AccountService.bad("世界已更新，请刷新");
        if(!Objects.equals(battles.currentId(id),battleId))throw AccountService.bad("战斗状态已变化，请重新打开列表");
        characters.requireAlive(id);ferry.requireAshore(id);
        if(routes.containsKey(id)||sceneRoutes.containsKey(id))throw AccountService.bad("请停下后操作");
        if(battleId!=null)return battles.lootContext(id,version);
        var c=characters.get(id);if(battles.blocked(c.q(),c.r()))throw AccountService.bad("此格已被战斗封锁");
        return new LootService.Context(id,version,c.q(),c.r(),null,null,null);
    }
    private void releaseChest(UUID actor){loot.release(actor);camps.released(System.currentTimeMillis());}
    public synchronized List<ProductionResults.Result> actionResults(UUID actor){characters.get(actor);return productionResults.recent(actor);}
    public synchronized LootService.Viewer openChest(UUID actor,UUID chest,String version,UUID battleId){var context=lootContext(actor,version,battleId);var result=tx.execute(s->{long now=System.currentTimeMillis();loot.pruneViews(now);camps.released(now);var view=loot.open(chest,context,now);camps.released(now);return view;});broadcast();return result;}
    public synchronized void closeChest(UUID actor,UUID chest,UUID token){tx.executeWithoutResult(s->{loot.close(chest,actor,token);camps.released(System.currentTimeMillis());});broadcast();}
    public synchronized Object lootList(UUID id,String version,UUID battleId){var c=lootContext(id,version,battleId);return Map.of("ground",loot.nearby(c,System.currentTimeMillis()),"carried",loot.carried(id));}
    public synchronized Object lootContents(UUID id,UUID container,String version,UUID battleId){var c=lootContext(id,version,battleId);return tx.execute(s->loot.contents(container,c,System.currentTimeMillis()));}
    public synchronized void lootCommand(UUID id,LootService.Command cmd){
        var c=lootContext(id,cmd.version(),cmd.battleId());long now=System.currentTimeMillis();
        tx.executeWithoutResult(s->{
            if(c.battleId()!=null)battles.requireLootAction(id);
            loot.execute(c,cmd,now);
            if(cmd.containerId()!=null&&Set.of("take","takeAll").contains(cmd.action()))camps.markTaken(cmd.containerId(),now);
            if(c.battleId()!=null)battles.payLootAction(id,onlineUsers(),now);else preparations.interrupt(id,now);
            characters.hostile(id);resources.cancel(id);hotbar.sync(id);
        });battleRevision++;broadcast();
    }
    public synchronized List<Map<String,Object>> inventory(UUID id){accounts.get(id);return resources.inventory(id);}
    public synchronized Map<String,String> collect(UUID id,int q,int r,String version){
        throw AccountService.bad("一级地图只显示资源概况，请进入二级地图后同格采集");
    }
    private AccountService.Account requireFerryAction(UUID id,String version){
        sceneRuntime.requireWorld(id);
        characters.requireAlive(id);
        if(!world.version().equals(version))throw AccountService.bad("世界已更新，请刷新地图");
        var a=accounts.get(id);
        if(!a.approved())throw AccountService.bad("游戏权限已被撤销");
        if(battles.engaged(id))throw AccountService.bad("请先离开战斗");
        if(routes.containsKey(id))throw AccountService.bad("请先到达岸边并停下");
        return a;
    }
    public synchronized Map<String,String> contribute(UUID id,String version,String item,int quantity){
        var a=requireFerryAction(id,version);ferry.requireAshore(id);var port=world.place("port");
        if(a.q()!=port.q()||a.r()!=port.r())throw AccountService.bad("请先到达望潮港");
        String message=tx.execute(s->ferry.contribute(id,item,quantity,System.currentTimeMillis()));broadcast();return Map.of("message",message);
    }
    public synchronized void ferryBoard(UUID id,String version){
        var a=requireFerryAction(id,version);
        tx.executeWithoutResult(s->{ferry.advance(System.currentTimeMillis());ferry.board(id,a.q(),a.r());resources.cancel(id);});
        emotes.remove(id);broadcast();
    }
    public synchronized void ferryDisembark(UUID id,String version){
        requireFerryAction(id,version);
        tx.executeWithoutResult(s->{ferry.advance(System.currentTimeMillis());var dock=ferry.dock();
            if(dock!=null&&battles.blocked(dock.q(),dock.r()))throw AccountService.bad("停靠点正在战斗，暂时无法下船");
            ferry.disembark(id);
        });broadcast();
    }
    private Set<UUID> onlineUsers(){Set<UUID> online=new HashSet<>();connections.values().forEach(c->online.add(c.user));return online;}
    private void requireBattle(UUID actor,UUID battleId){
        if(battleId==null||!battleId.equals(battles.currentId(actor)))throw AccountService.bad("战斗已变化，请刷新战场");
    }
    public synchronized Object battleReport(UUID actor){return battles.publicReport(actor);}
    public synchronized Object currentBattle(UUID actor){return battles.publicCurrent(actor,onlineUsers());}
    public synchronized HotbarService.State hotbar(UUID actor){return tx.execute(s->hotbar.state(actor,battles.current(actor,onlineUsers())));}
    public synchronized HotbarService.State editHotbar(UUID actor,HotbarService.Edit edit){
        var result=tx.execute(s->{hotbar.edit(actor,edit);return hotbar.state(actor,battles.current(actor,onlineUsers()));});
        battleRevision++;broadcast();return result;
    }
    public synchronized UUID startBattle(UUID actor,UUID target,String version){
        ferry.requireAshore(actor);ferry.requireAshore(target);
        if(routes.containsKey(actor)||routes.containsKey(target))throw AccountService.bad("双方需先在同一世界格停下");
        UUID id=tx.execute(s->{
            long now=System.currentTimeMillis();
            var residents=camps.residents();
            UUID next=residents.contains(actor)||residents.contains(target)
                ?battles.startDuel(actor,target,version,world,now)
                :battles.start(actor,target,version,world,now);
            battles.actorIds().forEach(combatActor->{production.cancel(combatActor);resources.cancel(combatActor);releaseChest(combatActor);});
            return next;
        });
        battles.actorIds().forEach(idInBattle->{routes.remove(idInBattle);sceneRoutes.remove(idInBattle);emotes.remove(idInBattle);});battleRevision++;broadcast();return id;
    }
    public synchronized UUID joinBattle(UUID actor,UUID battleId,String version){
        ferry.requireAshore(actor);
        if(routes.containsKey(actor))throw AccountService.bad("请先停下再加入战斗");
        UUID id=tx.execute(s->{UUID next=battles.join(actor,battleId,version,world,System.currentTimeMillis());production.cancel(actor);resources.cancel(actor);releaseChest(actor);return next;});
        routes.remove(actor);sceneRoutes.remove(actor);battleRevision++;broadcast();return id;
    }
    public synchronized void battleStep(UUID actor,UUID battleId,int q,int r){
        requireBattle(actor,battleId);
        tx.executeWithoutResult(s->battles.step(actor,q,r,onlineUsers(),System.currentTimeMillis()));
        battleRevision++;broadcast();
    }
    public synchronized void battleAttack(UUID actor,UUID battleId,UUID target,Integer q,Integer r){
        requireBattle(actor,battleId);
        tx.executeWithoutResult(s->{if(q!=null&&r!=null)battles.attackCell(actor,q,r,onlineUsers(),System.currentTimeMillis());else battles.attack(actor,target,onlineUsers(),System.currentTimeMillis());});
        battleRevision++;broadcast();
    }
    public synchronized void battleWithdraw(UUID actor,UUID battleId,int direction,boolean force){
        requireBattle(actor,battleId);
        tx.executeWithoutResult(s->battles.withdraw(actor,direction,force,onlineUsers(),System.currentTimeMillis()));
        battleRevision++;broadcast();
    }
    public synchronized void battleEndTurn(UUID actor,UUID battleId){
        requireBattle(actor,battleId);
        tx.executeWithoutResult(s->battles.endTurn(actor,onlineUsers(),System.currentTimeMillis()));
        battleRevision++;broadcast();
    }
    public synchronized Emote emote(UUID id,String code,String version){
        characters.requireAlive(id);
        if(!world.version().equals(version))throw AccountService.bad("世界已更新，请刷新后再发送表情");
        if(!accounts.get(id).approved())throw AccountService.bad("游戏权限已被撤销");
        ferry.requireAshore(id);
        if(battles.engaged(id))throw AccountService.bad("角色正在战斗中，不能发送大世界表情");
        if(code==null||!EMOTE_CODES.contains(code))throw AccountService.bad("不支持的表情");
        long now=System.currentTimeMillis();var previous=emotes.get(id);
        if(previous!=null&&now-previous.startedAt()<250)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,"表情发送太快，请稍后再试");
        var position=sceneRuntime.position(id);
        var next=new Emote(id,code,now,now+3000,position==null?null:position.sceneId());emotes.put(id,next);broadcast();return next;
    }
    public synchronized AccountService.Account login(String name,String password,jakarta.servlet.http.HttpServletRequest req,jakarta.servlet.http.HttpServletResponse res){
        var a=accounts.login(name,password,req,res);closeInvalidSessions();broadcast();return a;
    }
    private void closeInvalidSessions(){
        for(var entry:List.copyOf(connections.entrySet())){var c=entry.getValue();try{accounts.authenticate(c.token);moderation.requireGame(c.user,c.ip);}catch(Exception e){connections.remove(entry.getKey());try{c.socket.close(CloseStatus.POLICY_VIOLATION);}catch(Exception ignored){}if(connections.values().stream().noneMatch(x->x.user.equals(c.user))){routes.remove(c.user);sceneRoutes.remove(c.user);tx.executeWithoutResult(s->{production.cancel(c.user);resources.cancel(c.user);releaseChest(c.user);});if(battles.engaged(c.user))battleRevision++;}}}
    }
    public synchronized void notifyChat(Set<UUID> users){
        var payload=new TextMessage("{\"type\":\"chat-changed\"}");
        for(var c:List.copyOf(connections.values()))if(users==null||users.contains(c.user)){try{c.socket.sendMessage(payload);}catch(Exception ignored){}}
    }
    public synchronized UUID ban(UUID actor,String actorIp,String type,String target,String scope,Long minutes,String reason){
        UUID id=tx.execute(s->moderation.create(actor,actorIp,type,target,scope,minutes,reason));
        if("game".equals(scope)){
            Set<UUID> affected=new HashSet<>();
            if("account".equals(type))affected.add(UUID.fromString(target));
            else for(var c:connections.values())if(c.ip.equals(ModerationService.ip(target)))affected.add(c.user);
            boolean removed=Boolean.TRUE.equals(tx.execute(s->{affected.forEach(resources::cancel);boolean changed=false;for(UUID user:affected)changed|=battles.remove(user,onlineUsers(),System.currentTimeMillis());return changed;}));
            if(removed)battleRevision++;closeInvalidSessions();broadcast();
        }
        notifyChat(null);return id;
    }
    public synchronized void unban(UUID actor,UUID id){tx.executeWithoutResult(s->moderation.revoke(actor,id));notifyChat(null);}
    private void audit(UUID actor,String action,String target){db.update("insert into admin_audit(actor,action,target) values(?,?,?)",actor,action,target);}
    @Scheduled(fixedDelay=350) public synchronized void advance(){
        tick++;
        boolean passagesChanged=passageRevision!=scenes.revision();
        if(passagesChanged){passageRevision=scenes.revision();battleRevision++;}
        boolean emotesChanged=emotes.values().removeIf(e->e.expiresAt()<=System.currentTimeMillis());
        long now=System.currentTimeMillis();
        var soulsBefore=characters.all().stream().filter(c->c.life().equals("soul")).map(CharacterService.Character::id).toList();
        boolean lifeChanged=Boolean.TRUE.equals(tx.execute(s->{boolean changed=characters.advance(now,onlineUsers());for(UUID id:soulsBefore)if(characters.get(id).alive())battles.rejoinAtCell(id,now);return changed;}));
        if(lifeChanged)battleRevision++;
        boolean monstersChanged=Boolean.TRUE.equals(tx.execute(s->{sceneRuntime.reconcile(world);var excluded=battles.actorIds();excluded.addAll(sceneRuntime.activeActors());excluded.addAll(camps.residents());return characters.wander(now,excluded);}));
        boolean sceneChanged=Boolean.TRUE.equals(tx.execute(s->{boolean changed=false;for(var entry:new ArrayList<>(sceneRoutes.entrySet())){UUID actor=entry.getKey();var route=entry.getValue();if(battles.engaged(actor)||!characters.get(actor).alive()||route.steps().isEmpty()){sceneRoutes.remove(actor);changed=true;continue;}var next=route.steps().remove();if(!sceneRuntime.step(actor,route.sceneId(),next)||route.steps().isEmpty())sceneRoutes.remove(actor);changed=true;}
            return changed;}));
        if(tick%3==0){
            sceneChanged=advanceNpcs(now)||sceneChanged;
            sceneChanged=Boolean.TRUE.equals(tx.execute(s->camps.advance(sceneRuntime,onlineUsers(),battles.actorIds(),now)))||sceneChanged;
        }
        boolean encounterChanged=Boolean.TRUE.equals(tx.execute(s->monsterEncounters(now)));
        if(encounterChanged)battleRevision++;
        boolean ferryChanged=Boolean.TRUE.equals(tx.execute(s->ferry.advance(now)));
        boolean lootChanged=Boolean.TRUE.equals(tx.execute(s->{boolean changed=loot.pruneViews(now);camps.released(now);return loot.expire(now)||changed;}));
        if(lootChanged)battleRevision++;
        boolean workChanged=Boolean.TRUE.equals(tx.execute(s->{boolean changed=production.advance(now);changed=handovers.prune(onlineUsers())||changed;changed=law.advance(now)||changed;var revived=new ArrayList<>(towns.respawn(now));revived.addAll(law.respawn(now));for(UUID npc:revived){battles.joinResident(npc,now);changed=true;}return content.refreshStones(now)||changed;}));
        boolean resourcesChanged=Boolean.TRUE.equals(tx.execute(s->resources.advance(world,now)))||lootChanged||workChanged;
        boolean battlesChanged=Boolean.TRUE.equals(tx.execute(s->battles.advance(onlineUsers(),now)));
        if(battlesChanged){battleRevision++;for(var c:characters.all())if(!c.alive()){if(!c.life().equals("soul"))routes.remove(c.id());resources.cancel(c.id());}}
        if(tick%60==0){
            closeInvalidSessions();
        }
        if(routes.isEmpty()){if(sceneChanged||passagesChanged||lifeChanged||monstersChanged||encounterChanged||resourcesChanged||emotesChanged||battlesChanged||ferryChanged||tick%30==0)broadcast();return;}
        routes.entrySet().removeIf(e->battles.engaged(e.getKey())||characters.get(e.getKey()).life().equals("down")||!characters.get(e.getKey()).life().equals("soul")&&!e.getValue().isEmpty()&&battles.blocked(e.getValue().peek().q(),e.getValue().peek().r()));
        Map<UUID,WorldMap.Hex> steps=new HashMap<>();
        routes.forEach((id,path)->{if(!path.isEmpty()){
            if(scenes.open(characters.get(id).hex(),path.peek()))steps.put(id,path.peek());
            else path.clear();
        }});
        // Commit positions before announcing them; a restart cannot roll back an acknowledged step.
        tx.executeWithoutResult(s->steps.forEach((id,h)->{sceneRuntime.arrived(id,world.version(),characters.get(id).hex(),h);db.update("update accounts set q=?,r=? where id=?",h.q(),h.r(),id);}));
        steps.keySet().forEach(id->routes.get(id).remove());
        tx.executeWithoutResult(s->{for(var e:routes.entrySet())if(characters.get(e.getKey()).life().equals("soul")&&!e.getValue().isEmpty()){
            var h=e.getValue().peek();
            if(scenes.open(characters.get(e.getKey()).hex(),h)){e.getValue().remove();characters.relocate(e.getKey(),h.q(),h.r());}
            else e.getValue().clear();
        }});
        routes.entrySet().removeIf(e->e.getValue().isEmpty());
        if(Boolean.TRUE.equals(tx.execute(s->monsterEncounters(now))))battleRevision++;
        broadcast();
    }
    private boolean monsterEncounters(long now){
        boolean changed=false;
        Set<UUID> entered=new HashSet<>(db.queryForList("select id from accounts where entered=true and approved=true",UUID.class));
        var campResidents=camps.residents();
        var profiles=characters.all();
        var candidates=new HashMap<WorldMap.Hex,List<UUID>>();
        for(var c:profiles)if(!c.npc()&&entered.contains(c.id()))
            candidates.computeIfAbsent(c.hex(),key->new ArrayList<>()).add(c.id());
        for(var monster:profiles)if(monster.kind().equals("monster")&&monster.alive()&&!battles.engaged(monster.id())&&!battles.blocked(monster.q(),monster.r())){
            boolean isCamp=campResidents.contains(monster.id());
            var target=candidates.getOrDefault(monster.hex(),List.of()).stream().map(characters::get)
                .filter(c->(c.alive()||c.life().equals("down"))&&c.protectedUntil()<=now&&c.hex().equals(monster.hex())&&!battles.engaged(c.id())&&!ferry.aboard(c.id())
                    &&(isCamp?campContact(monster.id(),c.id()):sceneRuntime.samePlace(monster.id(),c.id()))).findFirst();
            if(target.isPresent()){
                var opponent=target.get();
                if(isCamp)battles.startDuel(monster.id(),opponent.id(),world.version(),world,now);
                else battles.start(monster.id(),opponent.id(),world.version(),world,now);
                changed=true;
                continue;
            }
            if(isCamp||sceneRuntime.position(monster.id())!=null)continue;
            var adjacent=battles.adjacentEncounter(monster.q(),monster.r());
            if(adjacent!=null){try{battles.join(monster.id(),adjacent,world.version(),world,now);changed=true;}catch(Exception ignored){}}
        }
        if(changed)battles.actorIds().forEach(id->{routes.remove(id);sceneRoutes.remove(id);resources.cancel(id);characters.cancelTimer(id);});return changed;
    }
    private boolean campContact(UUID monster,UUID target){
        var from=sceneRuntime.position(monster);
        var to=sceneRuntime.position(target);
        return from!=null&&to!=null&&from.sceneId().equals(to.sceneId())&&
            sceneRuntime.map(from.sceneId()).topology().canStep(from.hex(),to.hex(),Set.of());
    }
    public synchronized CharacterService.Character character(UUID id){return characters.get(id);}
    public synchronized Object status(UUID id){return Map.of("statuses",statuses.list(id),"paused",!battles.engaged(id),"selectedAmmo",equipment.selectedAmmo(id,"arrow"));}
    public synchronized void selectAmmo(UUID id,String code){characters.requireAlive(id);tx.executeWithoutResult(s->equipment.selectAmmo(id,code));battleRevision++;broadcast();}
    public synchronized List<Map<String,Object>> catalog(){return equipment.catalog();}
    public synchronized void equip(UUID id,String code){equip(id,code,null);}
    public synchronized void equip(UUID id,String main,String off){equip(id,main,off,characters.loadout(id).body());}
    public synchronized void equip(UUID id,String main,String off,String body){characters.requireAlive(id);ferry.requireAshore(id);if(battles.engaged(id))throw AccountService.bad("战斗中请使用战斗栏换装");tx.executeWithoutResult(s->{equipment.equip(id,main,off,body);preparations.interrupt(id,System.currentTimeMillis());hotbar.sync(id);});broadcast();}
    public synchronized void grant(UUID admin,UUID target,String code,int quantity){characters.get(target);tx.executeWithoutResult(s->{equipment.give(target,code,quantity);if(!characters.get(target).npc())hotbar.sync(target);audit(admin,"grant-item",target+":"+code+":"+quantity);});battleRevision++;broadcast();}
    /** 管理员在固定地点投放一只生物（恶霸/利爪怪）。坐标无效或已被占用则拒绝；投放的怪会自己游荡、被打死后不重生。 */
    public synchronized void deploy(UUID admin,String species,int q,int r){CharacterSpecies.require(species);var tile=world.index().get(new WorldMap.Hex(q,r));if(tile==null)throw AccountService.bad("这个位置在世界之外");if(!tile.walkable())throw AccountService.bad("这里不可通行，无法投放");boolean occupied=characters.all().stream().anyMatch(c->!c.life().equals("soul")&&!c.life().equals("dead")&&c.q()==q&&c.r()==r);if(occupied)throw AccountService.bad("这里已有角色，请另选一格");tx.executeWithoutResult(s->{characters.deploy(species,q,r,System.currentTimeMillis());audit(admin,"deploy-creature",species+"@"+q+","+r);});battleRevision++;broadcast();}
    public synchronized void lifeAction(UUID id,String action,UUID target){
        if(action==null)throw AccountService.bad("请选择行动");
        long now=System.currentTimeMillis();
        tx.executeWithoutResult(s->{
            if(action.equals("surrender")){battles.surrender(id,onlineUsers(),now);routes.remove(id);}
            else if(action.equals("rescue")&&battles.engaged(id))battles.rescue(id,target,onlineUsers(),now);
            else {
                if(battles.engaged(id))throw AccountService.bad("请先离开战斗");
                ferry.requireAshore(id);
                if(routes.containsKey(id)||sceneRoutes.containsKey(id))throw AccountService.bad("请先停下");
                if(action.equals("bind"))sceneRuntime.requireWorld(id);
                if(target!=null&&!sceneRuntime.samePlace(id,target))throw AccountService.bad("目标不在当前同一格");
                switch(action){
                    case "antidote" -> {characters.requireAlive(id);if(!statuses.has(id,"poison"))throw AccountService.bad("当前没有中毒");equipment.consume(id,"antidote",1);statuses.remove(id,"poison");}
                    case "bind" -> characters.bind(id);
                    case "rest" -> {if(!characters.get(id).npc()&&!onlineUsers().contains(id))throw AccountService.bad("请先连接游戏世界");production.start(id,world,new ProductionService.Start("rest",null,null,null,null),now);}
                    case "recall" -> {if(production.current(id)!=null)throw AccountService.bad("已有持续任务，请先取消");resources.cancel(id);characters.begin(id,action,now);}
                    case "revive" -> {characters.returnToMark(id,now);battles.rejoinAtCell(id,now);}
                    case "cancel" -> {production.cancel(id);characters.cancelTimer(id);}
                    case "rescue" -> {characters.requireAlive(id);var a=characters.get(id);var t=characters.get(target);if(t.npc()||!a.hex().equals(t.hex())||battles.engaged(target))throw AccountService.bad("请与倒地旅人处于同一世界格");characters.rescue(target);}
                    case "potion" -> {characters.requireAlive(id);var c=characters.get(id);if(c.hp()>=c.maxHp())throw AccountService.bad("生命已满");equipment.consume(id,"healing_potion",1);characters.heal(id,6);}
                    case "bandage" -> {characters.requireAlive(id);var a=characters.get(id);UUID healTarget=target==null?id:target;var t=characters.get(healTarget);if(!a.hex().equals(t.hex()))throw AccountService.bad("战斗外绷带只能治疗同格角色");if(!t.alive())throw AccountService.bad("只能治疗站立存活角色");if(t.hp()>=t.maxHp())throw AccountService.bad("目标已满血");equipment.consume(id,"bandage",1);characters.heal(healTarget,4);}
                    default -> throw AccountService.bad("行动不存在");
                }
                preparations.interrupt(id,now);
            }
            hotbar.sync(id);
        });battleRevision++;broadcast();
    }
    public synchronized void battleGuard(UUID actor,UUID battleId){requireBattle(actor,battleId);tx.executeWithoutResult(s->battles.guard(actor,System.currentTimeMillis()));battleRevision++;broadcast();}
    public synchronized void battleCancelGuard(UUID actor,UUID battleId){requireBattle(actor,battleId);tx.executeWithoutResult(s->battles.cancelGuard(actor,System.currentTimeMillis()));battleRevision++;broadcast();}
    public synchronized void battleBandage(UUID actor,UUID target){UUID battleId=battles.currentId(actor);requireBattle(actor,battleId);tx.executeWithoutResult(s->{battles.bandage(actor,target,onlineUsers(),System.currentTimeMillis());hotbar.sync(actor);});battleRevision++;broadcast();}
    public synchronized void battleEquip(UUID actor,String main,String off){battleEquip(actor,main,off,characters.loadout(actor).body());}
    public synchronized void battleEquip(UUID actor,String main,String off,String body){UUID battleId=battles.currentId(actor);requireBattle(actor,battleId);tx.executeWithoutResult(s->{battles.equip(actor,main,off,body,onlineUsers(),System.currentTimeMillis());hotbar.sync(actor);});battleRevision++;broadcast();}
    public synchronized void battleAction(UUID actor,UUID battleId,String action,UUID target,Integer q,Integer r){requireBattle(actor,battleId);tx.executeWithoutResult(s->{battles.action(actor,action,target,q,r,onlineUsers(),System.currentTimeMillis());hotbar.sync(actor);});battleRevision++;broadcast();}
    public synchronized Object adminCharacters(){return characters.all();}
    public synchronized Object behavior(UUID id){if(!characters.get(id).npc())throw AccountService.bad("仅NPC可设置行为倾向");return Map.of("behavior",db.queryForObject("select behavior from characters where id=?",String.class,id));}
    public synchronized void behavior(UUID admin,UUID id,String value){behavior(id);if(!Set.of("balanced","aggressive","cautious").contains(Objects.requireNonNullElse(value,"")))throw AccountService.bad("未知倾向");tx.executeWithoutResult(s->{db.update("update characters set behavior=? where id=?",value,id);audit(admin,"behavior",id+":"+value);});}
    public synchronized Object learnedSkills(UUID id){characters.get(id);return skills.learned(id);}
    public synchronized void grantSkill(UUID admin,UUID target,String code,boolean granted){characters.get(target);tx.executeWithoutResult(s->{skills.set(target,code,granted);if(!characters.get(target).npc())hotbar.sync(target);audit(admin,"skill",target+":"+code+":"+granted);});battleRevision++;broadcast();}
    private void broadcast(){
        if(npcDispatching)return;
        if(connections.isEmpty())return;

        List<String> dead=new ArrayList<>();
        SnapshotFrame frame=null;
        for(var entry:connections.entrySet()){
            var c=entry.getValue();
            try{
                if(!c.socket.isOpen()){dead.add(entry.getKey());continue;}
                if(frame==null)frame=readSnapshotFrame();
                c.socket.sendMessage(new TextMessage(json.writeValueAsString(snapshot(c.user,frame))));
            }catch(Exception e){dead.add(entry.getKey());}
        }
        for(String id:dead){Connection c=connections.remove(id);if(c!=null){try{c.socket.close();}catch(Exception ignored){}
            if(connections.values().stream().noneMatch(x->x.user.equals(c.user))){routes.remove(c.user);sceneRoutes.remove(c.user);tx.executeWithoutResult(s->{production.cancel(c.user);resources.cancel(c.user);releaseChest(c.user);});if(battles.engaged(c.user))battleRevision++;}}}
    }
}
