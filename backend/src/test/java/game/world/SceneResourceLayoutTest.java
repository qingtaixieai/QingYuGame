package game.world;

import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class SceneResourceLayoutTest {
 private SceneMap map(String terrain){
  var cells=new ArrayList<SceneMap.Cell>();
  for(int q=-15;q<=15;q++)for(int r=-15;r<=15;r++)if(WorldMap.distance(new WorldMap.Hex(0,0),new WorldMap.Hex(q,r))<=15)
   cells.add(new SceneMap.Cell(q,r,terrain,true));
  return new SceneMap(new UUID(0,1),"test",3,2,new WorldMap.Hex(1,0),"测试",15,cells);
 }
 @Test void forestArcIsDeterministicCompactAndHasAClearingBranch(){
  var map=map("forest");var placed=new ArrayList<WorldMap.Hex>();
  for(int ordinal=0;ordinal<3;ordinal++){
   var h=SceneResourceLayout.rank(map,map.cells(),"forest","wood",17,ordinal).stream()
    .filter(c->placed.stream().allMatch(p->WorldMap.distance(p,c.hex())>=3)).findFirst().orElseThrow().hex();placed.add(h);
  }
  assertEquals(3,new HashSet<>(placed).size());
  assertTrue(placed.stream().allMatch(h->WorldMap.distance(h,new WorldMap.Hex(0,0))<=8));
  for(var a:placed)for(var b:placed)if(!a.equals(b))assertTrue(WorldMap.distance(a,b)>=3&&WorldMap.distance(a,b)<=8);
  var a=SceneResourceLayout.rank(map,map.cells(),"forest","fiber",17,0);
  var reversed=new ArrayList<>(map.cells());Collections.reverse(reversed);
  assertEquals(a,SceneResourceLayout.rank(map,reversed,"forest","fiber",17,0));
  assertTrue(placed.stream().allMatch(h->WorldMap.distance(h,a.getFirst().hex())>=3));
 }
 @Test void quarryTargetsOppositeFlanksWithoutChangingCandidateCells(){
  var map=map("rock");var first=SceneResourceLayout.rank(map,map.cells(),"hill","iron_ore",21,0).getFirst();
  var second=SceneResourceLayout.rank(map,map.cells(),"hill","iron_ore",21,1).getFirst();
  assertTrue(WorldMap.distance(first.hex(),second.hex())>=3&&WorldMap.distance(first.hex(),second.hex())<=8);
  var subset=List.of(new SceneMap.Cell(1,0,"grass",true));
  assertEquals(subset,SceneResourceLayout.rank(map,subset,"hill","iron_ore",21,0));
 }
 @Test void campReservesChestPatrolAndFenceAsImmutableSharedFootprint(){
  var reserved=SceneLoggingCamp.reservedCells();
  assertTrue(reserved.contains(SceneLoggingCamp.CHEST));assertTrue(reserved.containsAll(SceneLoggingCamp.PATROL));
  assertTrue(reserved.contains(new WorldMap.Hex(2,0)));
  assertThrows(UnsupportedOperationException.class,()->reserved.add(new WorldMap.Hex(99,99)));
 }
}
