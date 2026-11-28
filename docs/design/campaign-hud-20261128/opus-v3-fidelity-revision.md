# V3还原修订讨论

claude-opus-5-5；end_turn。输入V3及实际桌面/横屏战斗截图和Hotbar代码。

# HUD 尺寸修订方案文档

## 核心指标重定

**桌面（1280×800）**
- **HUD 总高度**：168px（当前249px，减少32%）
- **内容高度**：128px（2×56px 双排槽位 + 8px 间距）
- **顶部页签**：32px（代替当前 44px，保留 44px 触控热区但视觉压缩）
- **底部说明条**：28px（单行，当前 ~40px）
- **水平分区**：左肖像 110px | 中槽位区 ~780px（自适应） | 右命令 90px

**横屏（844×390）**
- **HUD 总高度**：144px（当前 ~160px）
- **槽位**：1×6 纵向排列，48px/格
- **页签**：28px 视觉高度，44px 触控
- **说明条**：24px

---

## 分区调整

### 左分区（肖像+资源）
- 肖像框：48px（从 58px 缩小）
- 像素人物头像：自绘，替代 UserRound 图标
- 生命条：6px 高
- 资源显示行内排列（AP 数字 + 6 格 pip + 反应/护甲小标签）
- 总宽度固定 110px

### 中分区（双排槽位）
- 2 行 × 6 列网格（桌面）
- 槽位尺寸：56px（从 60px 降低 7%）
- 间距：6px
- **必须保留**：彩色像素动作图标（自绘或像素化处理）、数字量显示、成本标签
- 页签在上方，整行可滚动查看其他分类

### 右分区（命令区）
- 宽 90px，对齐底部
- 结束回合/取消按钮各 44px × 44px
- 在横屏版隐藏或堆叠

---

## 页签及说明条

**页签行**
- 高度：32px（桌面）/ 28px（横屏），但触控热区保持 44px（向上延伸）
- 视觉厚度：边框 4px（从 7px）+ 内间距 3px
- 六个分类按钮等宽分布或自适应溢出滚动
- 状态指示用下边框（当前金色线条）+ 淡色阴影替代 inset 效果

**说明条**
- 高度：28px（单行）
- 字号：11px
- 显示内容：当前动作名 + 消耗 | 编辑模式提示 | 禁用原因
- 不换行，超长用省略号

---

## 视觉恢复（资产提示词）

### 1. 底板九宫格（无字纹理）
**提示词**：
_Rootstone ornate border frame, 9-slice grid system, organic root-and-stone carved texture, center section: subtle repeated slate diagonal pattern at 20% opacity; corners and edges: thicker carved depth with shadow, mudstone brown #4a5345 base + moss green #6b8b6e accents; must support tiling without visible seams_

### 2. 像素肖像
**提示词**：
_16×20px pixel art character portrait, RPG style, brown-skinned adventurer with simple features, 4-color indexed palette including skin, hair, clothing, shadow; must be recognizable at 48×56px when scaled_

### 3. 彩色像素动作图标
**提示词**：
_12×12px pixel art action icons set: sword attack (yellow/gold), shield defense (cyan/blue), fireball spell (red/orange gradient), movement (green arrow), potion (brown bottle with red liquid), hand/interact (peach/beige), crosshair (teal outline). Each icon must remain clear when scaled to 18×18px and support 4-state variations (normal, disabled/grayscale, selected/glow, active/highlight)_

### 4. 背景纹理改进
**提示词**：
_Seamless slate/stone tileable texture, 384×384px, diagonal scratch pattern that fades from 30% opacity at center to 50% at edges; NO repeating wave border or geometric frame pattern; natural rock grain variation only; mudstone base with moss accents_

---

## 真实数据要求

- **角色数值**：从后端 API `/character` 拉取实时 HP/MAX_HP、AP、反应值、护甲值
- **武器/技能图标与名称**：勿用占位符；对应真实可用列表（如剑、盾、火球、移动等）
- **成本显示**：回合制（"回合"）/ 移动点（"/格"）/ 反应（"反应"）的准确标签

---

## 修改执行清单

1. **CSS 变量更新**：`--hud-slot: 56px`；padding 调整至 `12px 16px 10px`；gap 改 `12px`
2. **页签行高度**：32px + 4px 边框，热区向上到 44px
3. **说明条**：单行 28px，字号 11px；超长截断
4. **左肖像框**：48px，调整 grid；资源行内横排
5. **替换所有 Lucide 图标**：用自绘像素图标 PNG sprite 表（12px × 12px 单元）
6. **底板纹理**：替换 slate.png，改为无重复波纹设计
7. **横屏媒体查询**：1 列 × 6 行，48px 槽位，HUD 总高 144px

---

**待用户确认后，可启动设计资产制作和代码集成。**

主代理纠偏：否决横屏改单列六行、固定2x6槽数、隐藏右命令区、扩展触控区互相重叠、新增角色API请求。其高度预算加总不成立，不能照抄168/144结论。实际上一版249/198px，不是横屏160px。以实测最终总高桌面≤180、横屏≤160作为约束；双排保留、44px命中不重叠，槽数动态。