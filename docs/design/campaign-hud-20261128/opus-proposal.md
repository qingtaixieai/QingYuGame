# opus-proposal

实际模型：claude-opus-5-5；stop：end_turn。设计/概念审查，不代表运行验证。

# 青屿底栏设计方案

## 1 布局与双尺寸指标

### 桌面 1280×800

| 区域 | 宽度 | 说明 |
|------|------|------|
| 左：角色状态 | 80px | 头像+HP+AP点+反应点 |
| 中：动作区 | 自适应 flex:1 | 页签行+双排动作格+提示行 |
| 右：指令区 | 88px | 结束回合/取消/设置 |

**总高 164px**（底部含 10px safe-area 预留）。地图区实际可用高度约 636px（800 - 顶栏约 60px - 底栏 104px 底边距 - 底栏 164px + 重叠）。

页签行高 28px，双排动作格各 60px，行间距 4px，提示行 20px，上下内边距各 8px：28+4+60+4+60+4+20+8+8 = **196px 内容** → 收入 164px 壳体通过内部滚动（动作行横向 overflow-auto）和折叠提示行实现。

**命中区：** 页签按钮 min 44×28（垂直不足靠 padding 补足到 44px 触摸区），动作格 60×60 ≥ 44，右侧结束回合按钮 80×54 ≥ 44。

### 手机横屏 844×390

**总高 128px**，单排动作格 44px 高，页签行 24px，提示行省略（折叠态），上下内边距各 6px。

| 区域 | 宽度 |
|------|------|
| 左：状态（精简） | 48px |
| 中：动作区 | flex:1 |
| 右：指令区 | 64px |

动作格 50×44px，满足 44px 命中。地图区可用 390 - 顶栏 44px - 底栏 128px = **218px 有效视野**（待实机验证后微调）。

---

## 2 模块方案

### 2.1 数据与主题资产解耦结构

```
ThemeDescriptor {
  id: string                    // "qingyu-default"
  name: string                  // "青屿行旅"
  version: string
  assets: {
    // 九宫格拉伸背景（PNG透明，无字）
    shell_bg:        "shell_bg.png"        // 整体底壳背景
    shell_tl:        "corner_tl.png"       // 左上角部装饰
    shell_tr:        "corner_tr.png"
    shell_bl:        "corner_bl.png"
    shell_br:        "corner_br.png"
    edge_top:        "edge_top.png"        // 上边接头/藤蔓生长纹
    edge_bottom:     "edge_bottom.png"
    edge_left:       "edge_left.png"
    edge_right:      "edge_right.png"
    // 独立装饰层（绝对定位叠加）
    deco_left:       "deco_root_left.png"  // 左侧根茎浮雕
    deco_right:      "deco_vine_right.png" // 右侧藤蔓收尾
    // 动作格底纹（九宫格，slot内层背景）
    slot_bg_normal:  "slot_normal.png"
    slot_bg_move:    "slot_move.png"
    slot_bg_react:   "slot_react.png"
    slot_bg_turn:    "slot_turn.png"
    // 页签激活下划线
    tab_active:      "tab_underline.png"
    // 右侧指令区分隔纹
    divider:         "divider_vine.png"
  }
  colors: {
    shell_bg:     "#243b32f5"   // 允许主题覆盖CSS变量
    slot_border:  "#c5ad72"
    text_primary: "#f0f5e8"
    text_cost:    "#ffe3a0"
    tab_active:   "#e9ce87"
    ap_pip_on:    "#cce59f"
    ap_pip_off:   "#142921"
  }
  sound: {
    press:   "sfx_press.ogg"    // ≤80ms 轻质感木石音
    confirm: "sfx_confirm.ogg"
  }
}
```

**加载机制：** CSS 变量 + `data-theme="qingyu-default"` 属性驱动，切换时仅替换 descriptor JSON 和重设 CSS 变量，DOM 文字、命中区、JS 逻辑零改动。图片路径从 `public/themes/{id}/` 读取。

### 2.2 PNG 资产规范

- 全部 PNG 透明底，无嵌入文字
- 角部图：64×64px（桌面），32×32px（手机）
- 九宫格边：1px×64px 拉伸段（边缘纹理），两端各 16px 固定
- 装饰层：自然尺寸，`pointer-events:none`，`position:absolute` 叠在壳体上方
- 导出时去白边（Photoshop「修边」→「去除白色杂边」或 TinyPNG 无损压缩）

### 2.3 四态按钮规范（同一精灵板）

动作格四态在同一 sprite sheet 横排，列顺序：默认 / 悬停 / 按下 / 禁用。

```css
/* 按压动效 */
.action-slot:active:not([aria-disabled="true"]) {
  transform: scale(0.95) translateY(3px);
  transition: transform 50ms ease-out;
}
/* 回弹 */
.action-slot {
  transition: transform 150ms cubic-bezier(0.34,1.56,0.64,1);
}
/* 低性能模式：关闭变换和阴影 */
@media (prefers-reduced-motion: reduce) {
  .action-slot { transition: none; }
  .action-slot:active { transform: none; }
}
```

短音效在 `onClick` 前播放（Web Audio API，duration ≤ 80ms），低性能设备（`navigator.hardwareConcurrency ≤ 2`）跳过音效和 box-shadow 过渡。

### 2.4 "青屿行旅"默认主题视觉语言

外框：**粗树根与板岩片咬合**承重边框。左右角部是露出地表的老树根截面，上边缘是树根横向生长纹，藤蔓沿右侧垂落收尾。内槽底色 `#243b32`（深苔绿），动作格嵌片 `#46634f`（浅苔绿）。信息文字区（提示行、AP数字）使用 `#f0f5e8` 米白色嵌片感。像素密度保持现有 1px 边框精度，不做发光、模糊等现代效果，色彩饱和度克制。

---

## 3 阶段验收

**A — 效果图确认**（本阶段）：imagegen 渲染双屏效果图，确认外框造型、色调、比例，不写代码。

**B — 静态 HTML 原型**：用真实尺寸 CSS 搭双尺寸骨架，贴占位色块，确认命中区、地图剩余空间、折叠/展开提示行交互，不接后端。

**C — 主题 descriptor 接口**：实现 `ThemeProvider`，读取 descriptor 注入 CSS 变量，能在"青屿行旅"和"无主题（纯色）"之间切换，不涉及商城后台。

**D — 底栏代码替换**：将现有 `Hotbar.tsx` / `hotbar.css` 迁移至新布局，接入现有 `/hotbar` 接口，双尺寸回归测试，验收命中区、拖放、锁定、加载/错误态。

**E — 资产填充**：美术交付正式 PNG，替换占位色块，验收去白边、九宫格拉伸、装饰层叠放、音效时序。

---

## 4 Imagegen 效果图提示词

```
像素艺术游戏UI概念图，横向宽幅单张图，左半为桌面端1280x800布局、
右半为手机横屏844x390布局，两屏共享同一主题风格，白色细线分隔。

整体风格：像素密度高、色彩克制、无发光无模糊，东方山野博物学气质，
暖绿色调，米白与苔绿搭配。

底部控制栏主题"青屿行旅"：外框由粗老树根与深色板岩片咬合生长而成，
左右角部是老树根截面纹理，上边缘有树根横向延伸纹，右侧藤蔓自然垂落
收尾，整体外框具有承重厚实感。内槽深苔绿色#243b32，动作格嵌片浅苔绿
#46634f，米白色文字信息嵌片点缀，1像素精度边框，不复制星际争霸虫族
外观。

桌面端左半（占画面左55%）：
- 顶部：绿色六边形格子世界地图占据大部分画面，树木像素精灵点缀
- 底部：厚实底栏高约164px，从左到右分三区：
  左区80px宽：人物头像圆形框+生命值+行动点数字+6个pip指示灯（绿色亮起）
  中区自适应：上方页签行（通用/武器/道具/技能/法术/职业，武器页签金色下划线
  激活），下方两排动作格（各60px高，格内图标+名称+右上角消耗点数，第一格
  有高亮金色描边），最下方一行动作说明提示文字（"移动：消耗1点/格"）
  右区88px：结束回合大按钮（三角播放图标）+取消按钮，金色边框
- 底栏外框左右角部有老树根截面装饰，上边缘有树根横纹

手机横屏右半（占画面右45%）：
- 顶部：同款六边形地图但竖向压缩，视野窗口高约218px
- 底部：单排底栏高约128px，布局紧凑：
  左区48px：精简状态（大号AP数字+pip灯）
  中区：单排动作格（50x44px），横向滚动箭头提示
  右区64px：结束回合按钮
- 底栏外框同款树根主题，比例缩小

整体无皮肤商店界面、无弹窗，仅展示游戏实际界面，
原创根石材质不直接抄袭任何已知游戏截图。
```