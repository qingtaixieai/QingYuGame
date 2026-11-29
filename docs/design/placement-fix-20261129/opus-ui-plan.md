# 方案讨论：opus-ui-plan.md

实际模型：claude-opus-5-5，用户自有Kiro API。仅只读代码/截图分析，无Shell、无本机编辑，非运行验收；建议须经主代理逐项核实，不能将其中猜测的行号或类名当作事实。

# 青屿 UI 布局修正方案

## 问题诊断汇总

### 问题一：initiative-shell 左对齐而非顶部居中

当前规则（scene.css）将战斗顺序条锚定到左侧：
```css
.game-shell .battle-surface-shared .initiative-shell {
  left: calc(var(--rail-width) + 12px); right: auto; align-items: flex-start;
  width: min(34vw, 335px); top: calc(var(--top-height, 76px) + 4px);
}
```
应改为相对地图可视区域顶部居中。

### 问题二：social-launch 被裁切

测量数据显示 `position:relative` 被 QyButton 组件加载后覆盖了原本的 `position:absolute`，导致 x=-16（桌面）/ x=-8（横屏），溢出左侧被裁切。

### 问题三：管理员"交接与执法"按钮偏移

截图中按钮出现在左侧 rail 外，实为 `position:absolute` 丢失后随文档流漂移。

### 问题四：二级及以下场景尸体/遗留物汇总入口

规则层面确认取消，改为直接点击地图对象交互。

---

## 最小修改指令

### 修改一：initiative-shell 恢复顶部居中

**文件：** `frontend/src/scene.css`

**替换**以下整段：
```css
/* 旧规则 — 删除 */
.game-shell .battle-surface-shared .initiative-shell{
  left:calc(var(--rail-width) + 12px); right:auto; align-items:flex-start;
  width:min(34vw,335px); top:calc(var(--top-height,76px) + 4px);
}
.battle-surface-shared .initiative-strip{max-width:100%}
```

**改为：**
```css
/* 顺序条：地图可视区域顶部居中，不影响左上 Buff */
.game-shell .battle-surface-shared .initiative-shell{
  left: calc(var(--rail-width) + 12px);
  right: 12px;
  align-items: center;          /* 水平居中 */
  width: auto;                  /* 撑满可视区域宽度后由内容决定 */
  top: calc(var(--top-height, 76px) + 4px);
}
.battle-surface-shared .initiative-strip{
  max-width: min(335px, calc(100vw - var(--rail-width) - 24px));
}

@media(max-height:600px) and (orientation:landscape){
  .game-shell .battle-surface-shared .initiative-shell{
    left: calc(var(--rail-width) + 8px);
    right: 8px;
  }
  .battle-surface-shared .initiative-strip{
    max-width: min(250px, calc(100vw - var(--rail-width) - 16px));
  }
}
```

**battle-resources 和 battle-cell-loot/intent-info 的 top 值不变**，它们已经绝对定位，居中操作不影响其位置。

**Buff 独立性说明：** BuffBar.tsx 的 `measure()` 函数监听 `.initiative-shell` 的 `getBoundingClientRect().bottom`，自动跟随顺序条底部下移，不受居中影响——Buff 仍固定在左上，`left: rail+12px` 不变。资源行同理通过 `--qy-buff-shift` / `--qy-buff-top` 避让，无需额外修改。

---

### 修改二：social-launch 锚点恢复

**根本原因：** QyButton 组件的 `.qy-button { position: relative }` 在某些渲染顺序下覆盖了 `.social-launch { position: absolute }`，导致元素回归文档流。

**文件：** `frontend/src/social.css`

**在 `.social-launch` 规则中增加优先级，并显式声明 position：**
```css
/* 旧规则 */
.social-launch{position:absolute;right:16px;top:160px;z-index:21;...}

/* 新规则 — 提升特异性，防止被 QyButton 覆盖 */
.game-shell .social-launch{
  position: absolute !important;   /* 防御 QyButton position:relative 污染 */
  right: 16px;
  top: 160px;
  z-index: 21;
  background: #f7f4df;
  color: #365044;
  border: 1px solid #9caa88;
  padding: 8px 12px;
  border-radius: 6px;
}
.game-shell .social-launch i{display:inline-block;width:8px;height:8px;margin-left:6px;border-radius:50%;background:#c35346}

@media(max-height:500px){
  .game-shell .social-launch{top:112px;right:8px;padding:5px;font-size:11px}
}
```

**备选方案（更稳健，不用 !important）：** 若 JS 侧可修改，在渲染 social-launch 的组件上直接用 `style={{ position: 'absolute' }}` 内联，优先级高于任何 class。

---

### 修改三：管理员"交接与执法"按钮恢复右侧锚点

**文件：** 管理员按钮所在组件 CSS（根据截图，该按钮当前浮在左侧 rail 附近，原设计应在地图左侧可用区）

根据截图中按钮位置和命名，推断其原规则类似：
```css
/* 当前状态（推测被破坏为） */
.admin-panel-trigger { position: relative; }  /* 漂移 */
```

**修正为：**
```css
.game-shell .admin-panel-trigger{
  position: absolute;
  /* 左侧，位于 rail 右侧，不遮挡右上地点卡（右侧 ~280px）和地图工具 */
  left: calc(var(--scene-ui-left, calc(var(--rail-width) + 0px)) + 4px);
  top: calc(var(--top-height, 76px) + 8px);
  z-index: 4;
  /* 尺寸和样式保持现有按钮规范 */
  min-height: 44px;
  padding: 7px 12px;
  border: 1px solid #aeb69b;
  border-radius: 7px;
  background: #faf8ea;
  color: #314936;
}
@media(max-height:600px) and (orientation:landscape){
  .game-shell .admin-panel-trigger{
    top: calc(var(--top-height, 42px) + 6px);
    padding: 5px 8px;
    font-size: 11px;
  }
}
```

此位置在左侧 rail 右方，与右上地点卡（约 `right:24px, top:76px`）和地图工具（`right` 侧）不冲突，权限范围不扩大。

---

### 修改四：二级及以下场景取消尸体/遗留物汇总入口

**文件：** `frontend/src/scene.css`，新增一条规则：

```css
/* 二级及以下局部场景（level >= 2）隐藏附近尸体/遗留物汇总入口按钮 */
/* 大世界（level 未设或 level="1"）保留 */
.scene-view[data-level="2"] .loot-nearby-summary,
.scene-view[data-level="3"] .loot-nearby-summary,
.scene-view[data-level="2"] .corpse-summary-button,
.scene-view[data-level="3"] .corpse-summary-button{
  display: none !important;
}
```

类名 `.loot-nearby-summary` / `.corpse-summary-button` 需与实际 JSX 中按钮的 className 对齐。若类名不同，仅替换选择器，逻辑相同。

---

## 布局验收要点

### 桌面 1280×800

| 元素 | 预期位置 | 验收方法 |
|---|---|---|
| initiative-shell | top≈80px，水平居中于 `rail右边界` 到 `右边界` 之间（即 x 中心≈(1280+rail_width)/2） | DevTools 量 `.initiative-shell` 的 `left + width/2`，应约等于 `(1280 - rail_width) / 2 + rail_width` |
| initiative-strip 宽度 | ≤335px | computed width |
| Buff bar | left = rail_width + 12px，top 跟随 initiative-shell 底部，不居中 | 目测 + 坐标确认 x 仍在左侧 |
| social-launch | right:16px, top:160px，x 值为正（≈ 1264-button_width） | computed left 应为正值，不被裁切 |
| 管理员按钮 | left ≈ rail_width + 4px, top ≈ 84px，不遮挡右上地点卡 | 目测两者不重叠 |
| 二级场景汇总入口 | 不可见 | 进入局部地图，确认无"附近尸体"汇总按钮 |

### 844×390 横屏

| 元素 | 预期位置 | 验收方法 |
|---|---|---|
| initiative-shell | top≈46px，水平居中于可视区域 | 同上，中心约 (844-rail_width)/2 + rail_width |
| initiative-strip 宽度 | ≤250px | computed width |
| social-launch | right:8px，top:112px，x 值为正 | computed left 正值 |
| Buff bar | 仍在左上，不随顺序条移到中间 | x ≈ rail_width + 8px |
| 管理员按钮 | top ≈ 48px（42px header + 6px），字号 11px | 目测 |

---

## 效果图编辑提示词

以下提示词用于在截图基础上标注修改后的预期状态（供 Figma / Photoshop / 在线标注工具操作）：

```
在第三张截图（1280×800战斗场景）基础上执行以下编辑：

1. 【顺序条居中】
   将左上角的"第1轮 轮到你行动"顺序条（initiative-shell）
   从当前位置（x≈78, y≈80）水平移动到地图可视区域顶部水平居中：
   新位置 x ≈ (1280 - 42)/2 - 335/2 ≈ 452，y 不变（≈80px）。
   条带宽度保持335px，深色背景圆角条带样式不变。

2. 【Buff 保持左上】
   若原截图有Buff图标（如中毒/增益chip），确保其仍固定在
   x ≈ 54（rail右侧），y ≈ 顺序条底部下方6px，不跟随居中。

3. 【social-launch 修正】
   在第一张截图（大地图）中，将右上"社交"浮动按钮
   从超出左边界的位置移回到 right:16px（x ≈ 1264-130=1134），
   top:160px，确保完整显示，无左侧裁切。

4. 【管理员按钮修正】
   将"交接与执法"按钮从漂移位置移回到
   left ≈ rail右侧+4px（x≈46），top ≈ 84px，
   米白底色、深绿文字，不超出左侧 rail 覆盖范围。

5. 保持所有其他元素（右上地点卡、底部技能栏、战斗棋盘）位置不变。
   风格：米白(#faf8ea)按钮、深绿(#314936)文字、44px最小触控高度。
   不添加新UI元素，不修改地图棋盘内容。
```