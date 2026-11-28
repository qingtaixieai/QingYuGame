# 左下信息区讨论

claude-opus-5-5；end_turn。一次请求分别从UI、前端、验收视角分析当前真实截图和代码，不算三次独立验收。

## 三岗位简短意见

**UI设计**：当前战斗资源区把"6 AP 反应0/2"挤成一行小字，视觉层级与大号AP数字矛盾。改为两行独立资源块：第一行"行动 **6**"，第二行"格挡 **0**/2"，字号与AP保持一致。探索模式隐藏整个`.hotbar-resources`，只留生命/名字。无护盾时不渲染格挡行（`reaction`字段为0且`armor`为0时整行不输出）。

**前端**：只改`.hotbar-resources`的JSX和对应CSS，其余不动。将`<small>反应 {reaction}/2</small>`替换为条件渲染的两个`<div className="hud-resource-row">`，分别承载行动点和格挡点。禁用态用`opacity:.55`而非灰色+opacity:1。按下效果已有`playButtonPress`，确认CSS有`transform:translateY(3px) scale(.95)`在`:active`上、transition出0.05s入0.15s，`@media(prefers-reduced-motion:reduce)`下去掉transform只保留音效。

**验收**：① 战斗模式：显示"行动 6""格挡 0/2"两行，字号≥10px可读；② 探索模式：资源区不可见；③ 角色无盾（`reaction===0 && armor===0`）时格挡行不渲染；④ 禁用按钮全灰opacity:1（非半透明消失）；⑤ 普通按钮`:active`有3px下沉、0.05s压暗，release 0.15s回弹；⑥ `prefers-reduced-motion`下无位移。

---

## 左下角局部图编辑提示词

> Pixel-art game HUD, bottom-left character panel, fantasy RPG, dark green stone frame border.
> Left side: small pixel portrait (32×48px, pixelated rendering) inside a carved wooden frame.
> Right of portrait, top row: character name "citytest16..." in bold 11px warm cream text.
> Below name: "生命 20/20" label and a horizontal HP bar (green fill, dark border, full).
> Below HP bar, two separate resource rows stacked vertically, each ~18px tall:
> Row 1 — large amber number "6" (17px), small label "行动" to its right.
> Row 2 — "格挡 0/2" in 10px cream text; row is absent when no shield is equipped.
> No armor value shown. No AP pip dots. No single cramped line mixing all stats.
> Warm parchment tones, legible at small size, no extra buttons, no tooltip overlays.
> Style: 16-bit JRPG UI, Stardew-adjacent palette, pixel-perfect crisp edges.

主代理取舍：采用生命与两行独立资源层级、反应文案改格挡点，否决reaction0+armor0推断没盾，否决禁用opacity.55（与其验收段自相矛盾），不删除真实非零护甲信息。字段reactionPoints与游戏判定保持。探索仍只显示人物生命，战斗显示格挡点不表示已经举盾。