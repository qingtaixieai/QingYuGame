package game.world;

/** Public worn-item projection. Never includes inventory, stats or hidden intentions. */
public final class CharacterVisuals {
    private CharacterVisuals() {}
    public record Appearance(String mainHand, String offHand, String body) {}
    public static Appearance of(CharacterService.Character actor) {
        return new Appearance(actor.weapon(), actor.offhand(), actor.body());
    }
}
