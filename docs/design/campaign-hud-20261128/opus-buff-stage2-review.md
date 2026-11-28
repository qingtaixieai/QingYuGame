# 通用Buff及物资入口第二阶段独立复审

实际模型：claude-opus-5-5，Kiro渠道。输入真实源代码、两尺寸游戏截图、效果图及隔离库实测结果。代理未运行工具，结论为代码/截图审查。先前一次未给审查、一次空输出max_tokens均不计通过；有效重试明确“无阻断性问题”。

我逐项对照代码、截图和测试结果，给出评估意见。结论先说：**没有阻止发布的阻断性问题**，但有几处值得在下一迭代修复的中等缺陷和一处低优先级的可访问性遗漏。

---

## 一、布局

### 1.1 Buff 浮层定位逻辑可能在遗留物入口出现时偏移不足

`BuffBar.tsx` 的 `measure()` 只观测 `.map-title`、`.initiative-shell`、`.battle-resources` 三类元素来计算 `top`。截图中遗留物按钮（`loot-battle-open`）被 CSS 拉进了 `.battle-resources` 的流内（`position:static`），这是正确的。但如果 `.battle-resources` 本身因条件渲染在 Buff 浮层已定位后才出现，`ResizeObserver` 会触发重新 `measure()`，这条路径是通的。

**潜在问题**：`.battle-resources` 是 `loot.length>0` 才渲染的，初次渲染时 `blockers` 数组里这个元素还不存在，`observer.observe` 不会被调用。后续 loot 列表变化导致它出现，不会触发已有 observer 重新扫描。实际效果是 Buff 浮层 `top` 不会随遗留物按钮出现而下移。

截图中可见遗留物按钮与 Buff chip 位于同一行，视觉上没有重叠，说明此路径目前靠布局巧合绕开了，但不健壮。

**建议**：在 `measure()` 里不要静态捕获 `blockers`，改为每次测量时重新 `querySelectorAll`，或把 `loot-battle-open` 也加进观测列表。

```ts
// 每次 measure 时重新查询，不在闭包里缓存
const measure = () => {
  const blockers = Array.from(
    shell.querySelectorAll('.map-title,.initiative-shell,.battle-resources,.loot-battle-open')
  ).filter(visible);
  // ... 其余逻辑不变
};
```

### 1.2 横屏 844 下 Buff chip 行可能触碰右侧边距

`@media(max-height:600px) and (orientation:landscape)` 把 `max-width` 收到 `150px`，`qy-buff-floating` 整体 `max-width:280px`。两个 chip 并排时总宽度约 316px，而 `--rail-width`（42）+ 12 + 280 = 334px，在 844 宽度机型上剩余右侧仅 844-334=510px，空间充足，不是问题。但 `max-width` 是容器上限，`overflow-x:auto` 会出横向滚动条而非截断，这在触屏横屏下体验可接受，不是阻断问题。

---

## 二、对比度

`qy-buff-chip small`（"暂停结算"标签）颜色 `#dbd6bd`，背景 `#263f33f2`。用相对亮度公式：前景约 0.72，背景约 0.03，对比度约 **14:1**，远超 AA 要求，无问题。

`status-ammo-only small`（"耗尽后不会自动替换"）颜色 `color:inherit`（继承 `#f4f0dc`），背景 `#20392e`，对比度约 **12:1**，合格。

`item-unavailable` 类没有在提交的 CSS 里定义——它只在 `BattleInventory` 里用到，检查 `battleInventory.css` 未包含在材料中。这是**未经验证的一处**，如果该类默认继承颜色而无独立定义，在暗背景下可能偏暗。建议确认该类存在且对比度 ≥4.5:1。

---

## 三、可访问性

### 3.1 `<dialog>` 焦点回流

`BattleInventory` 在关闭时调用 `onClose()`，但没有在关闭前记录触发按钮并在关闭后把焦点归还。原生 `<dialog>` 关闭会自动把焦点回到打开它的元素，但这里用的是 `showModal()` + 条件渲染销毁组件，销毁时 DOM 已消失，浏览器焦点会落到 `<body>`。

**建议**：调用方在渲染 `BattleInventory` 前记录 `document.activeElement`，`onClose` 回调里 `savedRef.current?.focus()`。这不是阻断项，但是 WCAG 2.1 SC 2.4.3（焦点顺序）的软性要求。

### 3.2 Tab 面板的 `aria-controls` 指向不存在的 ID

`QyChoice` 渲染为 `role="tab"`，`aria-controls="battle-equipment"` / `"battle-items"`，但对应面板的 `id` 确实是 `battle-equipment`/`battle-items`，代码匹配，没有问题。

### 3.3 `BuffBar` 中 `aria-expanded` 用于非按钮元素

`QyChoice` 渲染为什么元素需要看 `QyControls` 实现（未提供）。如果它渲染为 `<div>` 或 `<span>` 而非 `<button>`，则 `aria-expanded` 和 `aria-controls` 属性只在 `button`、`combobox`、`listbox` 等角色上有意义。如果 `QyChoice` 最终 role 是自定义的，这两个属性会被屏幕阅读器忽略，导致展开状态无法播报。**建议确认 `QyChoice` 渲染出的原生元素或 role**。

---

## 四、生命周期清理

### 4.1 `StatusPanel` 的竞态保护

```ts
useEffect(()=>{
  if(compact&&inBattle)return;
  let alive=true;
  api<Data>('/character/status').then(d=>{if(alive)setData(d);}).catch(()=>{});
  return()=>{alive=false;};
},[revision,compact,inBattle]);
```

`alive` 标志正确防止了过期响应写入 state，但 `.catch(()=>{})` 完全吞掉了错误，失败时 `error` state 不会更新，用户看不到网络失败提示。这在探索模式（`!compact`）下是静默失败。建议 `.catch(e=>{ if(alive) setError(...) })`。

### 4.2 `BuffBar` 的 `useLayoutEffect` 清理

清理函数正确执行了 `cancelAnimationFrame`、`observer.disconnect()`、`removeEventListener`、`removeProperty`，没有泄漏。

### 4.3 `active?.id` 作为 `useEffect` 依赖

```ts
useEffect(()=>{...},[active?.id]);
```

`active` 是 `effects.find(...)` 的结果，每次渲染都是新引用，但依赖只跟踪 `active?.id`（字符串），这是正确的——只有 id 变化才重新绑定事件，不会产生多余订阅。清理函数在依赖变化时运行，逻辑正确。

---

## 五、接口兼容性

`StatusPanel` 在 `BattleInventory` 的"道具"页以 `ammoOnly` 模式渲染，接口调用路径：

```
BattleInventory (items tab) → StatusPanel ammoOnly
  → useEffect → GET /character/status
  → ammo() → POST /character/ammo {code}
```

`ammoOnly=true` 时 `compact` 为 `false`，`inBattle` 为 `false`（未传），所以 `useEffect` 里的 `if(compact&&inBattle)return` 不会短路，每次 `revision` 变化都会重新请求。这符合预期。

后端接口未修改，前端只是把弹药选择从独立面板移进了 `BattleInventory` 的道具页，不涉及接口变更，兼容性没有问题。

---

## 六、功能逻辑核查

### 6.1 遗留物入口条件

```jsx
{loot.length>0 && <div className="battle-resources" ...>
  <QyChoice className="loot-battle-open" ...>尸体与遗留物 <b>{loot.length}</b></QyChoice>
```

`loot.length>0` 才渲染，测试结果 `emptyLootHidden:true` / `lootEntryOpened:true`，逻辑正确，符合需求。

### 6.2 格挡 Buff

`guardBuffs` 在 `shieldRaised&&reactionPoints>0` 时才返回条目，`compact` 模式下合并进 `effects`，测试 `guardActual:true` / `cancelRemoved:true` / `ownerNextTurnCleared:true` 均通过。代码与测试一致。

### 6.3 中毒暂停

`persistentBuffs` 接收 `paused` 参数，`compact&&inBattle` 时传 `false`（战斗中不暂停），否则传 `data?.paused`。测试 `explorationPoisonPaused:true`，路径正确。

---

## 汇总

| 级别 | 问题 | 建议操作 |
|------|------|---------|
| 中等 | Buff 浮层在遗留物按钮**晚于**浮层首次定位出现时不会重新测量位置 | `measure()` 内每次重新 `querySelectorAll`，不缓存 `blockers` |
| 低 | `StatusPanel` 非 compact 模式请求失败被静默吞掉 | `.catch` 里 `setError` |
| 低 | `BattleInventory` 关闭时焦点未归还触发元素 | 调用方记录并归还焦点 |
| 低 | `item-unavailable` 对比度未在提交材料中确认 | 确认 `battleInventory.css` 中该类颜色 |
| 待确认 | `QyChoice` 渲染出的元素类型影响 `aria-expanded` 有效性 | 确认 `QyControls.tsx` 实现 |

没有发现数据丢失、接口不兼容、或严重可访问性违规等阻止发布的问题。上述中等问题（Buff 位置在 loot 晚出现时的偏移）在当前布局下靠视觉巧合绕开，建议在本次发布后的第一个 patch 修掉，不需要 hold 版本。

## 主代理核实与取舍

- 晚出现遗留物无需改变Buff的top：Buff只依赖标题/顺序条，遗留物主动读取shell的--qy-buff-top/shift并同行右让。真实用例在Buff先显示后插入pile，验证1280与844无重叠；不是偶然位置巧合。不引入无必要的MutationObserver。
- QyChoice实际原生button；item-unavailable定义于battleInventory.css，非未实现。
- 接纳非compact读取错误应可见，新增error呈现与保存中/未读到数据禁用选择，避免重复提交；复测组件和构建。
- 模态关闭焦点回流属于既有低优先级可访问性观察，当前未变更，记录未覆盖，不作为新功能已实现。
