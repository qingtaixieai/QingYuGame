package game.world;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
class CharacterVisualsTest {
 @Test void publicActionsCannotExposeRecipeOrInventory(){assertEquals(List.of("actor","kind","sceneId","worldQ","worldR","q","r","startedAt","dueAt","code"),Arrays.stream(ProductionService.VisualAction.class.getRecordComponents()).map(java.lang.reflect.RecordComponent::getName).toList());}
 @Test void publicAppearanceContainsOnlyVisibleSlotsAndUsesSameProjectionForNpc(){
  for(String kind:List.of("player","monster","service")){
   var c=new CharacterService.Character(UUID.randomUUID(),kind,null,"A",0,0,20,20,6,6,"alive",10,10,10,10,10,10,"axe","buckler","light_armor",0,0,null,null,null,0,0,true);
   var a=CharacterVisuals.of(c);assertEquals("axe",a.mainHand());assertEquals("buckler",a.offHand());assertEquals("light_armor",a.body());
   assertEquals(List.of("mainHand","offHand","body"),Arrays.stream(a.getClass().getRecordComponents()).map(java.lang.reflect.RecordComponent::getName).toList());
  }
 }
}
