# 中毒与格挡共享Buff模块讨论

claude-opus-5-5，end_turn；同一次请求多岗位视角，不是多次独立验收。

# BuffBar 通用化改造：开发文档补充

## 四方视角简短讨论（约400字）

**UI视角**

当前毒状态挂在右下 `.status-strip`，骷髅图标硬编码，图标、名称、计数均不可配置。格挡若用同一套机制承载，需要新增 `icon`、`unit`、`pauseOnZero` 等字段，让 BuffBar 组件读配置渲染而非分支判断。左上区域从截图看，顶部有地点标题栏、战斗顺序条占据约 100px，左侧有导航图标栏约 40px 宽；BuffBar 应从左侧导航右边、顺序条下方起始（约 `top: 110px; left: 48px`），竖向排列 pill，横屏矮屏时点击 pill 才展开描述，避免遮挡地图主体。未知状态不能用骷髅，建议以 `?` 或通用光圈图标兜底，`icon` 字段缺省时走 fallback。

**前端视角**

`Status` 类型扩展最小化：加 `icon?: string`、`unit?: string`、`pauseLabel?: string`。新建 `BuffBar.tsx` 复用 `Status` 类型，从 `/character/status` 读中毒；格挡数据来自战斗状态已有字段 `own.shieldRaised && reactionPoints > 0`，在战斗视图层组装成符合同一 `Status` 结构的对象传入 `BuffBar`，不新增接口。`StatusPanel` 人物页保持不动，`ammoOnly` / `compact` 逻辑不改，弹药选择入口原位保留。左下区域只留生命/行动点原有显示和非零护甲说明文字，不重绘边框。

**验收视角**

- 中毒 Buff：`/character/status` 返回数据直接驱动，`remaining` 为 0 时 pill 消失，探索暂停时显示 `pauseLabel` 配置文字，非战斗场景下同样可见。
- 格挡 Buff：`shieldRaised === false` 或 `reactionPoints === 0` 时 pill 消失，回合结束后自动消失，`remaining` 显示剩余格挡点，单位显示 `unit` 配置值（如"点"）。
- 不依赖 `armor === 0` 推断任何状态。
- 未提供 `icon` 的状态显示通用图标，不显示骷髅。
- `StatusPanel` 人物页详情、弹药选择、`compact` 模式行为与改造前一致。
- 横屏高度 ≤ 600px 时 BuffBar 各 pill 默认折叠描述，点击展开。

---

## 局部图编辑提示词（供设计稿/标注参考）

```
Take the existing game screenshot. Keep all existing UI elements unchanged.
Add a vertical stack of rounded pill-shaped buff indicators in the top-left area,
starting at approximately x=48px from the left edge (right of the nav icon column)
and y=110px from the top (below the turn-order bar).
Each pill is 28px tall, auto-width, dark green semi-transparent background (#263b32e8),
with a small 16×16 icon on the left, a short name label, then a numeric count
and a unit string (e.g. "3 次" or "2 点"), all in #efe9cf at 12px.
Show two example pills: one labeled "中毒" with a purple droplet icon and "3 次",
one labeled "格挡" with a shield icon and "2 点".
Pills are left-aligned, spaced 4px apart vertically.
No skull icons. Unknown buff uses a soft circular glow "?" icon.
Do NOT move or redraw the bottom-left HP/AP panel, the action bar, the turn-order bar,
the location title, or any other existing element.
Annotate with arrows: "BuffBar top-left anchor", "pill = icon + name + count + unit",
"collapses on short screens".
```

---

**数据接口约定（备忘，不猜后端实现）**

格挡 pill 由前端战斗层从已有 `own.shieldRaised` 和 `reactionPoints` 字段在本地组装，结构对齐 `Status`，不新增后端路由：

```ts
// 仅前端组装，不调用新接口
const shieldBuff: Status & { icon: string; unit: string } = {
  code: 'shield',
  name: '格挡',
  icon: 'shield',          // 映射到本地图标资源
  description: '每次受到攻击消耗一点，降至0或回合结束时移除。',
  remaining: own.reactionPoints,
  unit: '点',
  damage: 0,
  sourceId: null,
};
```

中毒沿用 `/character/status` 现有字段，`icon` / `unit` / `pauseLabel` 由后端在响应中补充或前端按 `code` 做静态映射表，两种方式均可，确认后填入，此处不预填默认值。

主代理纠偏：格挡在本人下次回合开始清空，不是结束当前回合；仅有效减伤扣点，不是任何攻击都扣。不能修改API Status结构硬塞格挡造成单位混淆，改为独立Buff呈现模型和两个适配器。拒绝pauseOnZero等未定义逻辑。不能在y110覆盖顺序条，也不将28px作为触控高度：实际44px芯片在顺序条下、原尸体/弹药同行右让。后端不加图标字段，前端配置映射，未知效果通用图标。