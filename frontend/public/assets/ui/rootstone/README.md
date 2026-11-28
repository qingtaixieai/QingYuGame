# Rootstone HUD theme v1

Original imagegen material assets derived from the approved QingYu V7 concept; SC2 is a structural reference only. No Blizzard source texture is shipped.

- frame.png:1254x1254 RGBA, transparent center and exterior. Nine-slice160, fixed desktop30px/mobile22px render width; edges round-repeat, corners fixed. Individual corner files are unnecessary because border-image keeps corners separate.
- slate.png:1254x1254 RGB, subdued grey-teal stone/root relief, repeat tile384px. Never stretch a whole concept sheet.
- control.png:1261x1247 RGBA, no text, calm dark-green center, nine-slice180 fill,7px slot edge. Same base for normal/pressed/disabled/highlight via CSS. No baked labels.
- theme.json: asset metadata. Shared rules in src/shared/rootstone.css; Hotbar owns responsive layout.

Generation prompts: transparent square root/slate border with ornament confined to outside band and stretch-safe center edges; opaque seamless cool grey-teal slate underlay with subtle root-vein relief; transparent square no-text inset green/slate control with corner-only ornament and clear center. All referenced materials-v7-sc2-structure.png. Built-in imagegen, no Python image editing.

Press feedback: .05s darken/translate3px/scale95%, .15s release; reduced-motion omits transform. One shared sound on pointer press, avoiding duplicate QyButton sound. Disabled fully grey, opacity1. Full action names/description remain native DOM. Browser constraints and validation in docs/superpowers/plans/2026-11-29-rootstone-hud-implementation.md.

Limitations: generated PNGs total about4.6MB; not measured on a physical mobile device. Current Lucide icons and generic portrait silhouette retained; not pixel-identical to the concept. No collectible theme ownership implementation.
