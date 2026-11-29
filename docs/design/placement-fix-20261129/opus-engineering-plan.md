# 方案讨论：opus-engineering-plan.md

实际模型：claude-opus-5-5，用户自有Kiro API。仅只读代码/截图分析，无Shell、无本机编辑，非运行验收；建议须经主代理逐项核实，不能将其中猜测的行号或类名当作事实。

# 前端工程审查：战斗UI与交互布局

## 一、核心问题分析

### 1. **行动顺序条（Initiative）布局问题**

**现状定位：**
```tsx
// BattleView.tsx L298-299
<div className="initiative-shell">
  <div className="initiative-caption">...</div>
  <div className="initiative-strip" aria-label="本轮行动顺序">
```

**风险：**
- `initiative-shell` 目前作为独立块级元素，布局由 CSS 控制但无可见居中约束
- BuffBar.tsx 的浮动定位依赖 `initiative-shell` 的 `getBoundingClientRect().bottom` 计算（L40-42）
- 若将 `initiative-shell` 改为 `position: relative` 或 `margin: 0 auto`，会影响 BuffBar 的 `top` 值计算
- 顺序条本身宽度未固定，可能在不同分辨率下溢出或不对齐

**建议：**
```css
/* 推荐的 CSS 方案 */
.initiative-shell {
  display: flex;
  flex-direction: column;
  align-items: center;         /* 内部内容居中 */
  margin: 0 auto;              /* 容器本身居中 */
  max-width: min(100%, 1000px);
  position: relative;
}

.initiative-strip {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
}
```

---

### 2. **局部地图尸体遗留物交互模式**

**现状问题：**
```tsx
// SceneView.tsx L540-543
{mode==='inspect'&&selected&&<div className="battle-cell-loot">{loot.filter(x=>x.battleQ===selected.q&&x.battleR===selected.r).map(x=><button key={x.id} disabled={!connected||busy} onClick={()=>onLoot(x.id)}>...
```

- 现在在 `inspect` 模式下点击格子后才显示该格的 loot 按钮列表
- 用户反馈需要**取消"附近汇总"入口**，改为**直接点对象交互**

**交互链复用分析：**
```tsx
// 现有链路：
// SceneView: selected → cellComponents → chosenComponent → focusedLoot → focusedAction
// BattleView: selected → reachable cells → no direct loot interaction

// 建议的改进链路：
// 应该用 interactionById 机制（已在 SceneView L367 实现）
// 类似 door/object 的处理方式，loot 应该通过 CellInteraction 对象直接点击
```

**关联接口检查：**
- `onLoot(id?: string)` 签名已支持单个ID（L546）✓
- `interactions` 数组已包含 loot（L365-366）✓
- 缺失：battle 场景下 loot 的 `CellInteraction` 整合

**风险：**
- 目前 BattleView 没有类似的交互点击系统，直接点格子只能查看，不能拾取
- 若改为点击对象拾取，需要修改 `onSelect` 回调逻辑

---

### 3. **大世界 loot 入口逻辑**

**现状（Game.tsx）：**
```tsx
// L1239-1241
{lootOpen&&world&&<LootPanel version={world.version} battle={battle} me={me.id}
  clock={clock} revision={hotbarRevision} onOpenContainer={id=>{...}} onClose={()=>setLootOpen(false)}/>}
```

```tsx
// 触发点：L1217
{battle.active&&<button className="view-switch">查看战斗地图</button>}
// L1232
{opened?<QyButton onClick={()=>{...onLoot();}}>...遗留物</QyButton>}
```

**问题：**
- 当 `battle.active=true` 时，`lootOpen` 状态可能被保留
- 用户离开战场时，若之前点开了 loot panel，会在大世界重新显示
- 未见重置逻辑

**建议检查：**
```tsx
useEffect(() => {
  if (battle.active !== previousBattle.current) {
    setLootOpen(false);  // 进出战斗时关闭
    previousBattle.current = battle.active;
  }
}, [battle.active]);
```

---

### 4. **管理员交接与执法按钮布局**

**现状（SocialPanel.tsx）：**
```tsx
// L260-261
{admin?<QyButton className="social-launch" onClick={()=>setOpen(true)}>
  交接与执法{incoming&&<i aria-label="待确认交接"/>}</QyButton>:...}
```

**定位问题追踪：**
- `QyButton` 本身无特殊定位（forwardRef button）
- `.social-launch` 类可能在 `social.css` 中被定义为 `position: relative` 或 `position: absolute`
- 若 CSS 中有 `x: negative` 的 transform 或 margin，会导致按钮歪斜

**检查清单：**
- ❓ `social.css` 中 `.social-launch` 是否有 `position: absolute; right: -Xpx`？
- ❓ 是否与 `contextHost` 的 portal 渲染产生堆叠上下文冲突？
- ❓ QyButton 的 `variant` 样式是否在某屏幕尺寸下溢出？

**验收场景：**
- 桌面 1920px：按钮应贴近右上角（如果设计意图是固定位置）
- 横屏 1024×600：按钮可能需要重新布局或缩小
- 普通竖屏 375px：按钮应全宽或居中

---

### 5. **QyButton 相对定位覆盖问题**

**根因分析：**
```tsx
// QyButton.tsx L50
style={{ '--qy-button-frame': `url("${frame}")`, ...style } as CSSProperties}
```

- QyButton 允许传入自定义 `style`，可能包含 `position: relative`
- CSS 特异性冲突：`.qy-button--primary` 可能用 `position: absolute` 而外层用 `relative`

**具体场景（social.tsx）：**
```tsx
{contextHost&&nearLaw&&createPortal(
  <QyButton onClick={...}>悬赏与交尸</QyButton>,
  contextHost
)}
```

- 若 `contextHost` 是 `position: relative` 的元素
- 而 QyButton 被渲染为 `position: absolute`
- 则会绝对定位于 contextHost 而非视口

**建议排查：**
```css
/* social.css 中可能的冲突 */
.social-launch {
  position: relative;  /* ✓ 正确 */
  /* 避免同时有 position: absolute 的兄弟元素 */
}

.qy-button {
  position: static;  /* ✓ 确保默认流 */
}
```

---

### 6. **BuffBar 布局与顺序条关联问题**

**现状（BuffBar.tsx）：**
```tsx
// L39-42
const measure = () => {
  const initiative = shell.querySelector('.initiative-shell');
  let top = header + 8;
  if (initiative && visible(initiative))
    top = initiative.getBoundingClientRect().bottom - box.top + 6;
```

**风险链：**
1. 若 `initiative-shell` 被改为居中（`margin: 0 auto`），getBoundingClientRect().bottom **不变**
2. 但若改为 `transform: translateX(...)` 居中，同样不影响 bottom 值
3. **真实风险**：若 `initiative-shell` 高度变化或消失，BuffBar 会向下移动

**无意义下移的原因：**
- 当顺序条被隐藏或高度 = 0 时，`visible()` 返回 false
- BuffBar 回退到 `top = header + 8`，可能比之前低得多

**建议修复：**
```tsx
useLayoutEffect(() => {
  const measure = () => {
    const initiative = shell?.querySelector('.initiative-shell');
    const baseTop = header + 8;

    // 显式记录上一个 top 值，防止抖动
    const previousTop = parseFloat(shell?.style.getPropertyValue('--qy-buff-top') || '0');

    let nextTop = baseTop;
    if (initiative && visible(initiative)) {
      nextTop = initiative.getBoundingClientRect().bottom - box.top + 6;
    }

    // 只在变化超过阈值时更新，防止微抖
    if (Math.abs(nextTop - previousTop) > 2) {
      shell.style.setProperty('--qy-buff-top', nextTop + 'px');
    }
  };
}, [floating, keys]);
```

---

## 二、关联组件与接口梳理

| 组件 | 当前接口 | 需变更? | 原因 |
|------|--------|-------|------|
| **BattleView** | `onLoot(id?)` | ✓ 条件改 | 需支持battle场景直接点击loot |
| **SceneView** | `onLoot(id)` | ✓ 条件改 | 需统一loot交互，使用CellInteraction |
| **SocialPanel** | `contextHost` portal | ✓ 检查 | 需明确绝对/相对定位策略 |
| **BuffBar** | `floating` layout | ✓ 改进 | 需防止顺序条变化引发的抖动 |
| **QyButton** | CSS 覆盖 | ✓ 明确 | 需统一position属性，避免冲突 |
| **Game.tsx** | 状态重置 | ✓ 改进 | 需在进出战斗时重置panel状态 |

---

## 三、验收范围与风险矩阵

### **桌面验收（1920×1080）**
- ✓ 顺序条占屏幕 80% 宽度，居中对齐
- ✓ 管理员按钮贴顶部右侧，不溢出
- ✓ BuffBar 在顺序条下方 6px，无抖动
- ⚠️ **风险**：若顺序条用 margin:auto 且有固定宽度，可能导致Buff计算偏差

### **横屏验收（1024×600，landscape）**
- ✓ 顶部栏被收起（`topHidden=true`），顺序条应成为最上层参考
- ✓ 侧栏应自动折叠
- ⚠️ **风险**：BuffBar 锚点计算依赖 `--rail-width` CSS 变量，需验证是否生效
- ⚠️ **风险**：QyButton 文字可能截断（"交接与执法"→"交接与…"）

### **普通竖屏验收（375×812）**
- ✓ 顺序条横向滚动或折行，不溢出
- ✓ 管理员按钮应在侧栏或工具栏
- ⚠️ **风险**：Loot 触发按钮位置不清（在 `battle-cell-loot` 中还是 PlaceActions？）

### **管理员 vs 普通用户**
| 用户类型 | 交接按钮位置 | Loot 入口 | 权限检查 |
|---------|-----------|---------|--------|
| 管理员 | 顶部导航右侧 | LootPanel | `admin: boolean` ✓ |
| 普通 | (无) | 格子交互 | 无需变更 |

---

## 四、具体风险与建议

### **高风险**
1. **BuffBar 抖动**（Medium Impact）
   - 原因：Initiative 高度变化未平滑处理
   - 建议：加入防抖阈值，记录前一个 top 值

2. **Battle Loot 交互缺失**（High Impact）
   - 原因：BattleView 无 CellInteraction 点击系统
   - 建议：统一使用 `interactionById` 模式，扩展到 battle 场景

3. **社交面板按钮定位**（Medium Impact）
   - 原因：Portal + 相对定位可能冲突
   - 建议：明确 contextHost 的定位策略（static 或 relative）

### **中风险**
4. **状态泄漏**（Low-Medium Impact）
   - 原因：LootPanel 在进出战斗时未重置
   - 建议：在 Game.tsx 中加 useEffect 监听 battle.active

5. **CSS 特异性冲突**（Low-Medium Impact）
   - 原因：QyButton 允许传入 style，可能覆盖类样式
   - 建议：使用 CSS 变量而非 inline style，或明确优先级规则

### **低风险**
6. **Initiative 居中设计**（Low Impact）
   - 原因：纯布局问题，不影响功能
   - 建议：使用 `margin: 0 auto` + `max-width` 方案

---

## 五、推荐实施清单

```
[ ] 1. 检查 social.css 中 .social-launch 和 .qy-button 的 position 冲突
[ ] 2. BuffBar.tsx 加入防抖逻辑，防止 top 值在 initiative 变化时抖动
[ ] 3. BattleView 集成 CellInteraction，支持直接点击 loot
[ ] 4. Game.tsx 加 useEffect 监听 battle.active，重置 lootOpen 状态
[ ] 5. SceneView 验证 loot 交互是否需要改为点对象而非点格子
[ ] 6. 横屏模式（max-height:600px）下测试所有按钮是否溢出
[ ] 7. 验证 contextHost 定位策略是否一致（Game 中定义的 socialHost）
[ ] 8. 单测：管理员 vs 普通用户在不同分辨率下的按钮可见性
```

---

**总结**：核心改进方向是统一布局定位策略、防止状态泄漏、扩展 loot 交互到 battle 场景。最紧急的是 BuffBar 抖动和管理员按钮的相对定位冲突。