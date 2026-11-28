# 原版内部美术指令

实际模型：claude-opus-5-5；stop：end_turn。只读美术建议，未执行代码或浏览器。

# 美术指令（150字）

**图标系统**：统一12-16px像素艺术风格，轮廓线条明确（1-2px黑边），保留剑盾、火焰、准星、瓶子、手掌等原型辨识度。禁用填充渐变，采用平面分色。

**槽位材质**：内部深苔绿#2d5a3d石质纹理，表面细微凹陷纹样（垂直微划痕），边框金色内框线，槽位间隔清晰。

**按钮状态**：常态无投影，悬停状态边框亮度+15%，按压凹陷感（内阴影-2px），禁用槽位降低饱和度10%，选中态边框绿色辉光（无模糊）。

**装饰元素**：边缘仅根茎浅浮雕效果，不超过3px，左下角角标数字采用投影而非白边，成本标签嵌入槽位右下，锁定/错误图标红色渲染。

---

# imagegen提示词（300字）

A compact retro pixel art game UI hotbar system integrated with gnarled root-stone frame borders, maintaining the authentic terrain moss ecosystem aesthetic. The action grid displays 2×3 slots per category tab (通用/武器/道具/技能/法术/职业) with deep moss-green #2d5a3d stone inlay interior. Each slot features:

**Icon set**: Simplified 16×16px pixel art silhouettes—flaming sword, crossbow sight reticle, healing potion vial, throwing hand gesture, circular shield, movement footprints icon. Monochromatic black outlines on transparent, no gradients or emoji. Clear contour edges ensuring readability at small scale.

**Slot finish**: Embossed stone texture with subtle vertical scratch patterns, gold inner bevel border #c9a961, micro-gaps between cells. Interior maintains pure shadow depth without grayscale wash.

**State variants**: Normal, hover (rim highlight +15% brightness), pressed (internal shadow recess), disabled (10% desaturated), locked (red padlock overlay). No blur/feather on effects—clean pixel boundaries throughout.

**Corner accents**: Minimal gnarled root flourish at frame edges (tan/brown #8b6f47), weathered moss spots on borders. Text numbers use drop shadow rather than white outlines; cost labels embed bottom-right of slots with tan background tile.

**Transparency grid**: Nine-slice seamless background for all 4 UI states, text layered via DOM with consistent shadow casting. Maintains nostalgic SNES-era RPG UI authenticity.

## 主代理取舍
采用统一像素图标、深苔绿石质内凹槽与少量根石接头。拒绝其2×3重排、禁用仅去饱和10%、锁统一变红、火焰剑等越界建议。原布局/数量/功能/点击保持；禁用全灰度，选中细米白轮廓，图标绘画不新增动作，根石外框不变。
