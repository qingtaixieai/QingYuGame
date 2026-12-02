package game.world;

import java.util.*;

/** Placement preference only. Caller retains counts, spacing, reachability and persistence. */
final class SceneResourceLayout {
 private static final WorldMap.Hex CENTER=new WorldMap.Hex(0,0);
 private SceneResourceLayout(){}
 static List<SceneMap.Cell> rank(SceneMap map,List<SceneMap.Cell> candidates,String biome,String code,long seed,int occurrence){
  var target=target(map,biome,code,seed,occurrence);
  return candidates.stream().sorted(Comparator
   .comparingInt((SceneMap.Cell c)->WorldMap.distance(c.hex(),target)*100+terrainPenalty(code,c.terrain())*400)
   .thenComparingInt(c->Math.floorMod(Objects.hash(seed,c.q(),c.r()),97))
   .thenComparingInt(SceneMap.Cell::q).thenComparingInt(SceneMap.Cell::r)).toList();
 }
 private static WorldMap.Hex target(SceneMap map,String biome,String code,long seed,int occurrence){
  boolean quarry=Set.of("hill","mountain").contains(biome);
  var center=quarry?rockCenter(map):CENTER;
  WorldMap.Hex offset;
  if(quarry)offset=code.equals("iron_ore")?(occurrence%2==0?new WorldMap.Hex(-3,1):new WorldMap.Hex(3,-1)):new WorldMap.Hex(0,6);
  else offset=code.equals("wood")?switch(occurrence%3){case 0->new WorldMap.Hex(3,0);case 1->new WorldMap.Hex(4,2);default->new WorldMap.Hex(1,6);}:new WorldMap.Hex(-4,-1);
  double scale=Math.min(1,map.radius()/15.0);
  offset=new WorldMap.Hex((int)Math.round(offset.q()*scale),(int)Math.round(offset.r()*scale));
  for(int i=0;i<Math.floorMod(seed,6);i++)offset=new WorldMap.Hex(-offset.r(),offset.q()+offset.r());
  return new WorldMap.Hex(center.q()+offset.q(),center.r()+offset.r());
 }
 private static WorldMap.Hex rockCenter(SceneMap map){
  var rocks=new HashSet<WorldMap.Hex>();map.cells().stream().filter(c->c.terrain().equals("rock")).forEach(c->rocks.add(c.hex()));
  var neighborhood=new ArrayList<WorldMap.Hex>();for(int q=-2;q<=2;q++)for(int r=-2;r<=2;r++)if(WorldMap.distance(CENTER,new WorldMap.Hex(q,r))<=2)neighborhood.add(new WorldMap.Hex(q,r));
  return rocks.stream().filter(h->WorldMap.distance(CENTER,h)<=Math.max(1,map.radius()-4))
   .sorted(Comparator.comparingInt((WorldMap.Hex h)->{
    int count=0;for(var d:neighborhood)if(rocks.contains(new WorldMap.Hex(h.q()+d.q(),h.r()+d.r())))count++;
    return -count*100+WorldMap.distance(CENTER,h)*2;
   }).thenComparingInt(WorldMap.Hex::q).thenComparingInt(WorldMap.Hex::r)).findFirst().orElse(CENTER);
 }
 private static int terrainPenalty(String code,String terrain){
  return switch(code){case "wood"->terrain.equals("forest")?0:1;case "iron_ore"->terrain.equals("rock")?0:1;default->Set.of("grass","forest","sand").contains(terrain)?0:1;};
 }
}
