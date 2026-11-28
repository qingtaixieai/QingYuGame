# 星际2根石材质参考分析

模型：claude-opus-5-5；结束：end_turn。仅分析图片及Hotbar代码，未运行浏览器。

参考源：https://github.com/sc2-arcade-watcher/asset-explorer

默认虫族控制台预览：https://dist.sc2arcade.com/star-assets/consoles-png/sc2_ui_collection_huds_large_consoleskinzergdefault.png

素材库声明版权归暴雪/原作者；取得的是控制台缩略参考，不是完整授权生产材质包。项目采用结构转译原创候选，不直接放入运行时。

## 主代理取舍

采用两端厚中段轻、连续低浮雕底板、内嵌槽位。保留青屿外框、布局、灰青与根石主题。否决禁用60%透明：禁用保持原规范全去饱和，不额外减透明。生成的是不透明样板，不是透明九宫格成品；四态/音效尚未实装。此前星际1意见已被用户“星际2”覆盖。

## Claude原始意见

## 诊断

**SC2虫族底栏结构特征（图2）：**
- 两端厚重壳体柱墩，中段横梁收窄——整体是"两端重、中间轻"的骨架逻辑
- 壳体表面是连续的筋膜隆起+凹陷槽，不是贴花，而是整块浮雕面
- 缝隙处有细分型槽（竖向分割线贯穿全高），制造分区感
- 中段底栏虽然"空"，但有横向肋条纹理，不是白板

**当前根石材质板的问题：**
- 底板内区（深石板色）是纯平面，只在外框藤蔓/两端角落有结构
- 组装示意图中，槽位行之间的间隔区域缺乏连续骨架，显得"贴格子"而不是"长出来的"
- 借鉴点：虫族的做法是**先铺满结构层再挖槽**，而不是先铺底再粘装饰

**转译方向：** 把虫族筋膜→树根主脉、凹陷槽→石刻细缝、壳体柱墩→盘根石块，让底板整面都有可感知的浮雕肌理。

---

## Imagegen 编辑提示词

```
Edit the existing root-stone UI texture sheet (图1). Keep all panel sizes, slot grid layout, outer frame silhouette, and cool-grey-teal + moss-green palette unchanged. No purple Zerg, no sci-fi elements, no new UI regions.

TARGET: replace the flat interior fill of every panel with a continuous shallow-relief structure inspired by the Zerg console's fascia-and-groove logic, translated into the root-stone language:

INTERIOR SURFACE STRUCTURE
- Lay a full-coverage low-relief base across every panel interior: interweaving shallow root veins (1–3 px raised ridges, warm tan #8B6B3D) tracing along partition edges and slot boundaries — not scattered leaves, not random vines
- Between slot rows and columns, run narrow stone-crack grooves (0.5–1 px recessed lines, cool #2A3530) as sub-veins branching off the main root paths
- Slot button centers remain visually quiet — no vein crossing the center 60% of each slot
- Two endpoint pillar zones (left resource panel, right command panel) get denser root-knot clusters and rounded stone-cobble bumps to echo the Zerg heavy-flange columns
- Mid-span horizontal bar gets faint horizontal rib striations (very low contrast, same grey-teal) so it reads as carved stone, not empty

SLOT BUTTON STATES (transparent-background, text-independent, 9-slice safe)
- Normal: dark teal well #1E3028, subtle inner bevel, root-vein border
- Pressed: darken 15%, drop inner shadow 3 px downward, scale 95% over 0.05 s then spring back 100% over 0.15 s with 2% overshoot
- Disabled: fully desaturate to grey, reduce opacity to 60%, no glow
- Highlight/hover: soft outer glow, moss-green #4A7C4E, 4 px spread

PRODUCTION
- Remove all white fringe on slot and button sprites
- Opaque reference sheet only — do not split into atlas layers
- Output as single flat PNG reference matching original sheet dimensions
```