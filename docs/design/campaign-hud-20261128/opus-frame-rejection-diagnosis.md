# frame-rejection-diagnosis

模型 claude-opus-5-5；end_turn。外部API只审图/代码/提交的实测证据，实际浏览器由主代理运行；不是用户定稿。

## 视觉诊断（默认 NEEDS WORK）

### 逐点对比

**1. 顶部边框粗细不一**
目标：藤蔓/石块组成的均匀厚重边框，视觉厚度约 20–24px 等高。
现状：center top 段与 left/right top 段高度、tile 图案完全不同，中段明显更细，肉眼可见台阶断层。
**修正：** 三段 top 片必须使用同一张 `top.png`，`background-size` 高度统一为 24px（而非 center 用 200px 裁图、两侧用不同值）。left/right 段高度也改为 24px，`top` 位置对齐到同一像素基线。

**2. 肩部接头出现重影/方形切口**
目标：shoulder 像藤蔓自然包裹转角，与 top 段无缝融合。
现状：shoulder 片边缘与 top 片重叠出现硬矩形白边或色块；divider 顶部也露出方切口。
**修正：** shoulder 图片本身必须内含 alpha 通道，左右各向内 overlap top 段 8px（`left: calc(--rs-left - 44px)`），top 段 `z-index:2`，shoulder `z-index:4`，shoulder 完全压住 top 端头。两侧 top 段右/左端不能露出，需将宽度缩短至 shoulder 内边缘：`width: calc(--rs-left - 56px)`。

**3. 分隔线（divider）像细绳，缺乏石体量**
目标：竖向分隔为有石块底座的藤柱，宽约 16px，有明显立体感。
现状：13px 宽的 repeat-y 细条，放大后就是一根线，完全没有石块/根茎体积感。
**须重做 `divider.png`：** 原素材不可用。新素材最小 32×64px，包含石基与藤蔓截面，repeat-y tile 须首尾无缝。CSS 宽度改为 `width:32px`，左右定位相应调整 `±8px`。

**4. 顶部装饰穿过分类标签字**
目标：标签行（通用/武器/道具…）在框体内净空区域内，顶边框不介入。
现状：shoulder/top 片的 `top:-1px` 与 `top:5px` 导致装饰图形覆盖 tab 文字。
**修正：** tab 行容器加 `padding-top: 28px`（桌面）/ `22px`（横屏），或将 heading 整体下移，保证分类文字上方有 ≥20px 净空不被任何素材层遮盖。

**5. 整体高度超标**
现状：桌面 `height:176px`，横屏 `height:156px`，均超出限制。
**修正：** 桌面改为 `height:180px`（已达上限），横屏改为 `height:160px`，同步调整 `.action-hotbar-main` 高度和 `battle-actions` bottom 值。

**6. cap 左右不对称/体量不足**
目标：两端 cap 是完整石块+藤蔓角件，宽度视觉上与目标图下半部等比。
现状：56px 宽，目标图端角视觉宽度约为框高的 60%（≈105px）。
**须重做 `left-cap.png`：** 导出尺寸 112×180px，CSS `width:112px`，right cap `transform:scaleX(-1)` 保留。

---

### 下次视觉验收拒绝条件

1. top 三段之间有任何可见高度差或颜色断层
2. shoulder/cap 边缘出现矩形硬切，或与 top 段之间有空隙/白边
3. divider 视觉宽度 <24px 或无石块体积感（细绳状直接拒）
4. 分类 tab 文字被任何素材层遮挡，净空 <16px
5. 桌面总高 >180px 或横屏总高 >160px
6. 任何素材用 `background-size` 整框缩放而非 tile/独立 piece 拼接
7. 接头处出现重影（同色块叠两层）或透明漏洞

主代理纠偏：176/156没有超过180/160；当前轮廓为左右低中间高，不是左低右高；背景图并非frame整体缩放；分隔柱旧全局divider高度覆盖是实际代码问题，现rs-*命名和height:auto已修正。目测距离不等于测量，实际数据见实施记录。