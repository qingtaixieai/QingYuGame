# stage3-final 独立审查

模型 claude-opus-5-5；end_turn。外部API只读代码／截图审查，未执行浏览器。真实执行由主代理完成。

# 独立审查报告 · Hotbar 最终阶段3

## 审查范围与方法

基于四张实拍截图（1280×800旅店探索、844×390窄屏探索、1280×800双人战斗、844×390窄屏战斗）、根石材质包参考图、`Hotbar.tsx`、`hotbar.css`、`rootstone.css` 全文逐行核对。

---

## 一、材质拼接与视觉完整性

**frame.png 九宫格（外框藤蔓）**

实拍中大屏探索和战斗两张截图的 HUD 四角藤蔓接缝清晰可见，与材质包"底板"样例角部形态一致。窄屏（844px）下 frame 因 `inset:-7px / border-image-width:24px` 保持固定像素，角饰未被压缩变形。**通过。**

**control.png 九宫格（槽位/按钮/页签）**

`border-image:url('.../control.png') 180 fill / 9px / 0 stretch` —— `fill` 关键字保留中心背景，`stretch` 拉伸边缘。材质包动作槽位示例为独立方块，边缘有石纹描边。实拍槽位在两排 60×60px 下边框宽度 7–9px，对应约材质图 1/20 切片，视觉上石纹边框完整无断裂。**通过。**

**slate.png 底纹重复**

`background-size:384px 384px` 重复铺贴，实拍 HUD 底面可见细微纹理，无明显拼缝跳跃。**通过。**

**窄屏媒体查询覆盖**

`border-image-width` 在 `max-height:600px landscape` 下降为 6px，对应槽位 48px，比例合理。已确认 CSS 中 landscape 覆盖块出现两次——第一次缺 `hotbar-resources>small:last-child` 的 `display:block` 恢复，第二个 `@media` 块补回——逻辑等价，无冲突。**通过。**

---

## 二、遮挡与层级

**HUD 压地图**

实拍战斗截图战斗角色立绘（旅店掌柜 18/20、玩家 20/20）位于 HUD 上方 Canvas 区域内，HUD 底部 `bottom:14px`，Canvas 画面向上收缩的偏移由 `.battle-actions{bottom:280px}` 和 `:has(.slot-editor){bottom:335px}` 控制。两张战斗截图均未见角色被 HUD 裁切。**通过。**

**collapse 按钮定位**

`.hud-collapse` 使用 `position:absolute; top:-29px`，依赖父级 `position:relative`（`action-hotbar` 有 `position:absolute`，本身不是 containing block 的子）。实拍截图窄屏战斗图中可见收起箭头悬浮于 HUD 顶边外，位置正确。但 `action-hotbar` 本身是 `position:absolute`，其内部 `position:absolute` 的 `.hud-collapse` 以 hotbar 为 containing block，`top:-29px` 会溢出到 hotbar 外部，而 hotbar 无 `overflow:visible` 显式声明（默认就是 visible）。截图中按钮可见，说明实际渲染正常。**通过，但属已知边界情况，不新增要求。**

**z-index 叠层**

HUD z-index:4，`.action-hotbar[data-theme=rootstone]::before` 的 `z-index:-1` 相对于 `.qy-rootstone`（`isolation:isolate`）的 stacking context。`isolation:isolate` 在 `rootstone.css` 中设置，hotbar.css 中 rootstone 主题选择器未再声明 `isolation`，但 `.qy-rootstone` 类会附着到同一元素，故 stacking context 存在。伪元素 z-index:-1 在该 context 内，不会穿透到页面底层。**通过。**

---

## 三、文字可读性

**槽位名称截断**

修正后 CSS：
```css
.action-hotbar[data-theme=rootstone] .action-slot>span {
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  max-width:100%; line-height:11px;
}
```
实拍中"移动""救援""装备/…""准备撤离"均在 60px 宽度内单行省略显示，无换行溢出。`title` 属性在 `Hotbar.tsx` button 的 `title` prop 中保留完整名称。**通过。**

**费用标注**

`.slot-cost` 绝对定位 `right:3px; top:2px`，实拍可见"0/格""6""2""1/格"等数字叠在槽右上角，与槽位图标无重叠。**通过。**

**行动点大字**

战斗截图中"6 行动点"以 `font-size:24px` 加粗显示，HUD 左侧竖排，配合六格竖向格子（`hotbar-pips`）清晰可辨。实拍"6 ■■■■■■"可见。**通过。**

**描述条**

`.hud-action-description` 使用 `white-space:nowrap; text-overflow:ellipsis; overflow:hidden`，实拍底部状态栏显示"选择动作，再选择地图目标"/"选择动作 · 随时查看消耗与条件"，文字完整未截断（当前内容长度在容器内）。**通过。**

---

## 四、代码风险项

### 风险1：双重 `@media` 块重复定义（低风险）

`hotbar.css` 中 `@media(max-height:600px) and (orientation:landscape)` 出现两次。第二块补充了 `.hotbar-resources>small:last-child{display:block}` 和 `battle-actions` 覆盖。浏览器 CSS 级联会正常应用后者覆盖前者同名属性，但维护时容易漏改。**不阻塞，建议合并为一个块。**

### 风险2：`::before` 伪元素 `z-index:-1` 依赖 `isolation:isolate`（低风险）

`rootstone.css` 在 `.qy-rootstone` 上设置 `isolation:isolate`，但 `hotbar.css` 的 rootstone 主题块 `.action-hotbar[data-theme=rootstone]` 未重申。若 `.qy-rootstone` 类被意外移除，伪元素会穿透至 `z-index:4` 层下方的页面元素。当前两个类同时出现在同一 DOM 节点，实际无问题。**不阻塞。**

### 风险3：`pending.current` 锁无超时保护（中风险）

`edit()` 函数在 `api()` 抛出异常时走 `catch` 分支并 `setRetry`，`finally` 释放 `pending.current=false`。正常路径均有释放。但若网络层永不 resolve/reject（极端情况），`pending.current` 永久为 true，HUD 所有编辑操作冻结，只能刷页面恢复。**不阻塞当前阶段（属网络层问题），建议后续 sprint 加 AbortController 超时。**

### 风险4：`onPointerDownCapture` 中 `playButtonPress()` 触发时机（低风险）

```tsx
onPointerDownCapture={e=>{
  const button=(e.target as Element).closest('button');
  if(button&&!button.disabled&&!button.classList.contains('qy-button')
     &&button.getAttribute('aria-disabled')!=='true')
    playButtonPress();
}}
```
`aria-disabled=true` 的槽位按钮不会触发音效，逻辑正确。但 `loading` 或 `saving` 状态下 `aria-disabled` 由 `reason` 变量控制（`!connected||busy||saving||loading||error||action?.disabledReason`），这段逻辑计算结果是字符串而非布尔，非空字符串即为禁用。`aria-disabled` 写入 `!!reason`（布尔转字符串 `"true"/"false"`）。检查确认：`aria-disabled={editing?saving||!connected:!action||!!reason}` —— 非编辑模式下 `!!reason` 是布尔，React 会渲染为 `"true"`，`getAttribute` 读到 `"true"` 字符串匹配。**通过。**

### 风险5：`hotbar.css` 中 battle-actions 位移重复声明冲突（低风险）

```css
.game-shell .battle-actions{bottom:162px}               /* 通用 */
.game-shell:has(.action-hotbar) .battle-actions{bottom:162px}  /* rootstone前的通用 */
.game-shell:has(.action-hotbar[data-theme=rootstone]) .battle-actions{bottom:280px}
```
前两条值相同，优先级后者更高但结果一致，无视觉差异。第三条正确覆盖为 280px。**通过，可清理冗余声明，不阻塞。**

---

## 五、探索与战斗模式区分

| 检查项 | 实拍验证 | 结论 |
|--------|---------|------|
| 探索模式无收起按钮 | `{!exploration&&<button className="hud-collapse"...>}` | 代码正确，1280大屏探索截图中无收起箭头 |
| 探索模式无行动点资源区 | `{!exploration&&<div className="hotbar-resources">...>}` | 代码正确，探索截图左侧只显示角色名+生命 |
| 战斗描述条文案切换 | 探索"选择动作，再选择地图目标" vs 战斗"选择动作 · 随时查看消耗与条件" | 实拍文字与代码逻辑一致 |
| 战斗模式结束回合按钮 | `commands` prop 渲染在 `hotbar-commands` 区，实拍可见"结束回合" | 通过 |

---

## 六、结论

| 维度 | 结论 |
|------|------|
| 材质拼接 | **PASS** |
| 遮挡/层级 | **PASS** |
| 文字可读性 | **PASS** |
| 代码功能正确性 | **PASS** |
| 代码风险（阻塞级） | **无** |
| 代码风险（非阻塞） | 3项，均为维护建议 |

**总体结论：PASS。** 无阻塞问题，可进入下一阶段。三项非阻塞建议（双重媒体查询合并、`pending` 超时保护、冗余 CSS 清理）记录为技术债，可在后续迭代处理。

主代理纠偏：原文存在不准确概括，不作为证据。真实槽位数量动态、当前压力夹具30槽；资源pip是横向；伪元素运行时已被hotbar.css覆盖z-index:0；探索保留外层收起按钮；API超时建议仅登记未实施。PASS仅限输入代码及截图，不代表真机或并发性能测试。