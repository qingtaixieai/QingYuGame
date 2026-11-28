# V7实装前岗位讨论

Claude API claude-opus-5-5，end_turn。同一次请求分别审视美术、架构、验收，不冒充三个独立代理验收。输入v7图片与Hotbar.tsx/hotbar.css；未执行浏览器。

## UI美术岗

**切图规范**
从v7材质包导出以下独立资产：
- `hotbar-bg-center.png`：内部石纹区域，设计为可平铺的小砖（建议64×64或128×128），用`background-repeat: repeat`填充底板，不拉伸
- `hotbar-frame-[tl/tr/bl/br].png`：四角藤蔓角饰，固定尺寸定位，`position: absolute`叠加
- `hotbar-border-h.png` / `hotbar-border-v.png`：上下左右边框条，用九宫格或`border-image-slice`拼接，支持宽度变化
- `slot-normal.png` / `slot-movement.png` / `slot-reaction.png` / `slot-turn.png` / `slot-disabled.png`：五态槽位背景，每个约72×72px，配合现有cost-kind类名换图而非换色
- `tab-active.png` / `tab-idle.png`：页签按钮两态

**风险**：角饰在横屏844×390下可能压缩过窄，需提供一套缩减版角饰（去掉上方叶片），由媒体查询切换。禁用态用`slot-disabled.png`替换背景图而非`opacity`，保持全灰效果但文字对比度须≥3:1。

---

## 前端架构岗

**实装策略**
`.action-hotbar`换用九宫格结构：外层`div.hotbar-shell`用`border-image`引用边框切片，内层`div.hotbar-inner`设`background-image: url(hotbar-bg-center.png); background-repeat: repeat`。四角饰以`::before/::after`加两个额外伪元素（或`<span aria-hidden>`）绝对定位，`pointer-events: none`，`z-index`高于内容但不阻断点击。

`.action-slot`改为多层背景：`background-image: url(slot-[costKind].png)`；文字、图标、费用标签全部保留为原生DOM，不做任何改动。禁用态在CSS里对该槽位background-image切换到`slot-disabled.png`，移除现有`opacity:.48`规则，改为`color: #7a8a7a; cursor: not-allowed`。

按压反馈：复用现有`:active`样式，仅将`outline`颜色从`#f1da9d`调暗或替换为素材中的按压帧图片（若美术提供），不新建组件。

探索/战斗共用同一套shell结构，`exploration`prop控制是否渲染`hotbar-resources`区块和"结束回合"按钮，框体本身不变。动态槽位数量由`data.slots`驱动，不硬编码。

**风险**：`border-image`在Safari 15以下有渲染偏差；`env(safe-area-inset-*)`与绝对定位角饰叠加需在真机横屏下验证。图片资产加载失败时须有CSS纯色fallback，不能白框。

---

## 独立验收岗

**验收清单**

| # | 验收项 | 判定标准 |
|---|--------|---------|
| 1 | 材质拼接 | 底板纹理repeat无明显接缝，角饰不变形，放大200%无拉伸像素 |
| 2 | 槽位动态 | 增减槽位后框体横向自适应，角饰不偏移 |
| 3 | 禁用全灰 | 禁用槽位整体呈灰色调，文字可辨认（对比度≥3:1），opacity不低于1.0 |
| 4 | 按压反馈 | 可用槽位按下有视觉变化，与旧版行为一致，无新增延迟 |
| 5 | 探索模式 | 无行动点区块、无结束回合按钮，框体结构完整 |
| 6 | 桌面1280×800 | 底栏不超出屏幕高度，不遮挡地图中心区域，地图可点击 |
| 7 | 横屏844×390 | 触控目标≥44px，收起/展开功能正常，无内容溢出遮挡地图 |
| 8 | 图片加载失败 | 断网状态下框体显示纯色fallback，功能不中断 |
| 9 | 六分类页签 | 切换后槽位正确过滤，行为与现有逻辑一致 |
| 10 | 后端不变 | Network面板确认无新增接口请求，`/hotbar`和`/hotbar/layout`报文结构不变 |

**主要风险**：横屏下角饰高度超出可用空间是最高概率失败项，建议优先在真机或DevTools 844×390下走一遍验收3→7顺序。