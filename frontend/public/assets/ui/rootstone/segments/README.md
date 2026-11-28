# Modular rootstone HUD v2

User-approved reference: docs/design/campaign-hud-20261128/materials-v7-sc2-structure.png. Only V3 in-game panels supply the compact size comparison. The latest user explicitly prohibits a generated whole frame.

Independent imagegen assets: left-cap (right mirrored in CSS), shoulder connector (right mirrored), top repeating strip, bottom repeating strip, thin vertical divider. No whole-frame image is used by RootstoneFrame. PNG artwork stays original; CSS aligns alpha margins in repeat windows. No Python image editing. Shoulders/caps use fixed rendering dimensions; edges repeat; no whole HUD bitmap stretching. Internal surface is an independent clipped slate/green layer.

Other independent resources: icons.png is4x4,16 pixel icons; portrait.png is a default cosmetic portrait, not equipped gear or a character customization promise. Labels and costs remain DOM/backend data. Control backgrounds continue to use the same original nine-slice normal base for all four code-driven states.

Primary code: src/shared/RootstoneFrame.tsx, rootstoneSegments.css, rootstoneHudCompact.css, Hotbar.tsx. Decorative pieces and filler wells have no pointer events and are aria-hidden; filler count only fills visual space and never changes persisted slots. Empty saved slots remain real interactive edit targets.

Prompt set: individual transparent left C endcap with flat connection stubs; chunky S shoulder with low-left/high-right flat stubs; independent seamless horizontal top/root-slate and bottom/root-stone strips; independent vertical thin root divider; equal4x4 colorful pixel action atlas; brown-haired blue-scarf pixel bust. Each generated with the approved reference using built-in imagegen. Rejected full-frame attempt is not shipped as this assembly.

Geometry: body176px desktop/156px landscape; bottom decoration adds4px; left/right tops below center29px/27px. All action slots44px. Collapse handle is a separate small protruding control. Desktop1280x800 and landscape844x390 are tested in Edge, not a physical phone performance certification. Generation resolution is large; mobile cold-load cost remains a measured optimization task before any performance claims.


## Rejected-frame correction v3
Active frame files are listed in manifest.json. New prompts: chunky slate/root C endcap, substantial3-stone divider, almost straight low-repeat root/slate rail, small slate socket joint. Each independently generated transparent image. Current body180/160px, framebottom within bounds; tab glyphs move inside unchanged44px targets. Generic piece class names replaced by rs-* after a global divider rule compressed the pillar to14px. Source art, rejected versions and old historical measurements remain only for traceability. User visual acceptance pending.
