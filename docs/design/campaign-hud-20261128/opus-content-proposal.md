# Opus内部细化意见

实际模型：claude-opus-5-5；stop：end_turn。原始建议存在不符合现有规则的内容，以开发方案取舍为准。

# 底栏内部细化指令

## 一、已知初图错误的修正清单

**武器标签**：旧图左下角显示「⚔ 石剑」——石剑在真实代码中不存在。武器区应显示真实装备状态：当前角色持空手（`空手`，cost 0），或服务端返回的实际武器名。概念图一律改为「空手」或留空，不虚构武器名。

**火球消耗**：旧图通用页有火球格标注「🔥 4」——与真实不符。火球正确规则：吟唱消耗 2 AP + 占用一整回合（探索模式约 3 秒冷却）；吟唱完成后就绪释放消耗 0 AP。概念图中法术页火球格标注「2→0」或「吟唱 2」，不写「4」。

**分类混搭**：旧图通用页把移动、攻击、防守、绷带、火球全挤在一排——真实代码按 source 字段分页，通用页只含 source=common 的动作（移动、交互等），火球属于 source=spell 只在法术页出现。概念图各页只示意本页真实动作，不跨类混放。

**探索模式命令区**：旧图探索底栏右侧出现「结束回合」和「取消」两个按钮——探索无回合制，不应有「结束回合」。「取消」仅在有可取消操作时出现。探索命令区示意为空或仅显示情境命令。

**空槽数量**：旧图双排共 12 格，大量空框无内容——真实槽位数以服务端实际分配为准，空槽不渲染为视觉等重的暗格，改为浅色占位线框，避免误导「有 12 个动作待分配」。

---

## 二、内部排版规范

### 左区（头像 + 资源）

- 头像 56×56 px，石框嵌入，左对齐竖排。
- ❤ 生命值：`20/20` 大字 + 绿色细血条，占一行。
- ⚡ AP：仅战斗模式显示，`AP 6` 大字 + 六格 pip，占一行；探索不显示 AP 行。
- ↺ 反应：`反应 2/2`，小字一行；仅战斗显示。
- 武器名：`空手` 或服务端返回值，图标+短名，底部一行；探索与战斗均显示。
- 护甲（armor>0 时）：`🛡+2` 追加在武器行右侧，不单独占行。

### 中区（分类标签 + 双排槽位）

**标签行**：通用 / 武器 / 道具 / 技能 / 法术 / 职业，横排，当前页高亮，右端两个小工具图标（整理⚙、翻页·仅多页时显示），不与动作按钮等高。

**双排槽位**：每排最多 6 格，共 12 格上限；实际只渲染服务端返回的槽位数量。空槽以 1px 浅描边占位，无填充色，不渲染加号或暗格，视觉重量接近零。

每格内部（44×44 px 触控目标）：
- 上：16×16 像素图标，居中。
- 中：短名，≤4 字，10px。
- 右下角：消耗角标，8px，`1/格`、`2→0`、`回合` 等。
- 左上角（有限量时）：数量徽章，8px 白字深色圆。
- 当前激活态：金色外描边；禁用态：整体 40% 透明。

**触控行为**：点击选中，显示说明栏；不自动执行动作，需再次确认或说明栏内点执行。44 px 命中区严格保证。

### 说明栏（中区底部横条）

单行短句，格式：`动作名 · 消耗 · 条件/吟唱状态`

示例：
- 探索通用页选中移动：`移动 · 1点/格 · 点选目标格`
- 战斗法术页选中火球（未吟唱）：`火球 · 吟唱2AP，占一回合 · 点击施放开始吟唱`
- 战斗法术页选中火球（吟唱就绪）：`火球 · 就绪释放0AP · 点击释放`
- 未选中任何格：`先选择移动或攻击`（从服务端 hint 读取）

说明栏不出现虚构技能名、不显示当前页以外动作的信息。

### 右区（命令）

**探索模式**：命令区为空白或显示情境命令（如「更多操作」），无「结束回合」，无「取消」（除非有可取消操作进行中）。

**战斗模式**：固定显示「结束回合」（`▷▷`）；「取消」仅在 `mode` 有可撤销状态时渲染，否则整个取消按钮不出现，不占位。

按钮高度 44 px，宽约 100 px，纵向排列，与中区底部说明栏底边对齐。

---

## 三、imagegen 编辑提示词

> **仅供概念确认，用户批准后再执行**

```
Edit the existing hotbar concept image with the following precise changes. Keep all root-stone frame shapes, materials, and three-zone layout (left resource / center grid / right commands) exactly as approved.

LEFT ZONE: Show pixel avatar (56px) in stone inset. Below avatar: red heart "20/20" with green HP bar. BATTLE MODE ONLY — add AP row "⚡ AP 6" with six pip dots, and "↺ 反应 2/2" small text. Both modes show weapon row: crossed-hand icon + label "空手" (remove any "石剑" text entirely). If armor > 0 add "🛡+2" inline with weapon row.

CENTER ZONE — TABS: Six tabs 通用/武器/道具/技能/法术/职业, horizontal, active tab gold highlight. Right of tabs: small gear icon (整理) and dot-menu (翻页), same visual weight as small utility icons, not action buttons.

CENTER ZONE — GRID: Two rows of slots, max 6 per row. Render ONLY slots returned by server. Empty slots = thin 1px light border, no fill, no plus icon, no dark fill — near-invisible placeholders. Each filled slot 44×44px touch target: 16px pixel icon centered top, 4-char name below, cost badge bottom-right corner (use "1/格" for move, "2→0" for fireball charge/release, "回合" for full-turn actions). Quantity badge top-left if applicable. Active slot = gold outer stroke. Disabled slot = 40% opacity.

EXPLORATION CONCEPT (通用 tab): Show only 3–4 real common actions — move (footprints icon, "移动", "1/格"), interact (hand icon, "交互", "—"), search (magnifier, "搜索", "—"). No fireball, no attack, no shield. Remaining slot positions = invisible placeholders.

BATTLE CONCEPT (法术 tab): Show only fireball — flame icon, "火球", cost badge "2→0". One slot filled, rest invisible placeholders.

DESCRIPTION BAR: Single-line text below grid. EXPLORATION selected move: "移动 · 1点/格 · 点选目标格". BATTLE fireball uncharged: "火球 · 吟唱2AP，占整回合". No fictional skill names.

RIGHT ZONE — EXPLORATION: Empty command area or single contextual button if applicable. NO "结束回合" button. NO "取消" unless a cancellable action is in progress (omit it in concept).

RIGHT ZONE — BATTLE: "▷▷ 结束回合" button (44px tall, ~100px wide). Below it "✕ 取消" button ONLY if cancellable state shown; otherwise leave that space empty.

MOBILE FRAME (right inset): Same rules apply. All touch targets ≥ 44px. Total hotbar height ~136px. Description bar fits in one short line.

ALL text labels (tab names, slot names, cost badges, description bar text, button labels) must remain as DOM text overlays, NOT baked into the base image texture.

Retain existing nine-grid four-state button system and press sound effect specifications unchanged.

This is a concept for user review only — do not finalize production assets.
```