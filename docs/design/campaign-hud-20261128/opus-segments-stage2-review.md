# segments-stage2-review

模型：claude-opus-5-5；结束：end_turn。只读外部API审图/代码，不冒充运行浏览器。

# V7根石材质Hotbar阶段2审查

## 代码与设计一致性核查

**✓ 分段拼接方向正确**
- RootstoneFrame用11个分段片（cap/shoulder/top/bottom/divider）拼接，无整框素材
- rootstoneSegments.css定义了基准位置：`--rs-left:186px; --rs-right:120px; --rs-drop:30px`（桌面）
- 横屏媒体查询调整为：`--rs-left:145px; --rs-right:105px; --rs-drop:28px`
- 左右低中间高的轮廓在.surface的clip-path和分段层级（z-index: 2-4）中实现

**✓ 槽位尺寸规格**
- `--hud-slot:44px` 双排配置正确（2行×44px + 4px间距 = 92px）
- Hotbar总高度176px（桌面）拆解：
  - heading: 44px
  - action-slot-row: 96px（92px内容 + 4px padding）
  - hud-action-description: 16px
  - 加padding/margin/commands布局 ≈ 176px ✓

**✓ 像素图集与头像**
- `.hud-pixel-icon` 使用background-position基于icons映射表（4列×3行布局）
- 36×36像素在44×44槽位中CSS居中
- 人物头像在.hud-portrait（52×72px，桌面）通过object-fit:contain处理

## 响应式布局验证

| 断点 | 配置 | 槽位显示 | 预期 |
|------|------|---------|------|
| 1280×800 | desktop | 2×15 (30槽) 一屏全显 | 截图显示✓ |
| 844×390 | 横屏 | 2×11-12 滚动 | 截图显示✓ |
| 横屏媒体查询 | `--hud-slot:48px` → 实际44px | 需确认 | ⚠️ |

**发现问题1：横屏CSS矛盾**
```css
@media(max-height:600px) and (orientation:landscape){
  .game-shell .action-hotbar[data-theme=rootstone]{--hud-slot:44px;...}
  /* 但变量声明在外层也是44px，整个分支似乎冗余或存在之前注释残留 */
}
```
横屏下是否确实改为48px？代码显示仍为44px，需确认意图。

## 锁定与拖放逻辑

**✓ 保留完整**
- `dragged.useRef` + `onDragStart/End/Over/Drop` 链路存在
- 锁定检查：`onDragStart` 中 `!s.locked && !!action` 防止锁定槽位拖动
- `edit('swap')` 和 `edit('lock')` 操作分离，slot-editor中有独立锁定按钮

## 收起/展开（battle→exploration）

**✓ 逻辑完整**
- `collapsed` 状态管理 + `hud-collapse` 按钮
- `data-collapsed=true` 时隐藏main/commands/portrait/resources，仅显示character名称
- 高度收缩到32px

## 实际显示边界检查（基于截图）

**✓ 1280×800无越界** ← 第一张截图清晰显示
- 完整显示描述文本区、所有UI元素、命令栏
- slot-editor在editing模式下位置在action-slot-row上方，有足够空间

**⚠️ 844×390横屏越界风险**
- 第二张截图显示hotbar高度相对视口占比较大
- slot-editor 由于 `position:absolute; bottom:calc(100% + 10px)` 会向上延伸
- 若slot-editor打开（44px高度），总计超过150px可能挤压上方UI（如battle-actions）
- 代码中有调整：`.game-shell:has(.action-hotbar[data-theme=rootstone]):has(.slot-editor) .battle-actions{bottom:252px}` → 但这假设battle-actions能推下去；若map或其他固定元素在上方，会被遮挡

## 控制台错误与API契约

**✓ 代码静态检查无明显错误**
- TypeScript类型完整（Layout、Action、Slot）
- 事件处理链无dead-code
- API调用标准：`api<Layout>('/hotbar')` 和 `api<Layout>('/hotbar/layout', {...})`
- 操作字段：`operation: 'swap'|'lock'|'clear'|'assign'` 与edit()调用对应

**未验证项**（非现场测试）：
- 实际API响应是否包含revision/slots/actions
- 网络断连时重试逻辑是否正确
- pending.current竞态条件（快速连续编辑时）

## V7材质方向评估

**相对V7基准（从设计文档）**
- ✓ 分段方式：9宫格（左/中/右上下）+ 腰部divider → 实装11段
- ✓ 配色：#304540/#344b40 绿调 + #c5ad72/#e9e3cc 金色高光 → 与设计文档一致
- ✓ border-image: control.png 180点 → 保留美术素材依赖
- ✓ 双排44px方槽、6分类标签页 → 指标符合

---

## 阶段3推进判断

### **PASS 条件**
1. ✓ 分段拼接可编辑模式下支持拖放/锁定/交换
2. ✓ 双排槽位响应式布局（桌面/横屏切换）
3. ✓ 收起/展开功能保留
4. ✓ 无整框素材、几何独立于美术

### **阻塞问题**（需解决）
1. **横屏媒体查询变量冗余** — 确认 `--hud-slot` 在横屏是否应为48px还是维持44px；代码显示44px但注释可能指向不同意图
2. **844×390竖屏极限情况** — slot-editor打开时是否会遮挡地图顶部的battle-actions；需实际Edge浏览器测试（DevTools模拟不充分）
3. **API版本确认** — `/hotbar/layout` 是否明确支持新操作字段（revision比对逻辑）

### **建议前置验证**（阶段3前）
- Edge 浏览器实机：1280×800 & 844×390 下编辑模式完整演示（拖放、锁定、slot-editor弹出）
- 控制台Network/Console截图：无错误、API响应包含完整数据
- 收起/展开 + AP/反应/护甲变化演示

---

## 结论

**代码与V7材质方向一致，设计规格实装完整。** 可条件推进阶段3，需先确认上述3个阻塞问题的解决方案。

主代理核对：真实viewport为844x390；图集4x4，动态槽数由API决定，30只是压力夹具；44槽+4间距=48px步长，并非旧尺寸假设；decor在独立z0层内部排序，不覆盖z1控件；旧伪边框已display:none；所有运行结论以主代理脚本结果为准。