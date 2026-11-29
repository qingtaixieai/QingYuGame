# 横屏逐格遗留物列表布局意见

实际Claude Opus5.5/Kiro，收到三级场景真实横屏截图、BattleView挂载及场景CSS，仅方案审查非执行记录。

# 方案审查

你的思路基本合理，但有几个细节需要调整：

## 核心问题

1. **计算偏移有歧义**：`top-height+58px` 这个表述不清。建议明确为：
   - Buff底部边界：50 + 44 = 94px
   - loot 应该起始于 94 + 12 = **106px**（横屏建议 100-104px 预留顶部呼吸空间）

2. **横屏高度约束被低估**：
   - 总高度：600px（max-height:600px landscape）
   - Buff占用：50-94px
   - loot 列表：~106px 起始
   - 顺序条：通常 76-130px
   - 底部操作栏（battle-action-dock）：bottom 38px = 距底部 38px
   - **可用高度：106 ~ (600-38-60) ≈ 106~502px，实际留给 loot 的是 ~300px**

3. **可点击性风险**：
   - 当前 `max-height:28%` 在 600px 下 = 168px，足够显示 3-4 个 44px 按钮 ✓
   - 但滚动时最后一个按钮可能贴住根石框（bottom bar）
   - 需要 `padding-bottom: 68px`（给 action-dock 预留）

## 修正建议

```css
@media(max-height:600px) and (orientation:landscape) {
  .battle-cell-loot {
    top: 100px;              /* Buff 下方 6px 距离 */
    max-height: calc(100% - 180px);  /* 底部给根石框 + 操作栏 */
    max-width: 230px;        /* 给 x318 顺序条留出 88px */
    padding-bottom: 10px;    /* 内部滚动时不贴框 */
    gap: 4px;                /* 或保持 5px，视觉密度 */
  }

  .battle-cell-loot button {
    min-height: 44px;        /* 确保可点击，不依赖 font-size */
    padding: 6px 8px;
    font-size: 11px;
  }
}
```

## 遮挡校验

| 元素 | 横屏位置 | 是否冲突 | 备注 |
|------|--------|--------|------|
| Buff 浮窗 | y50-94 | ✓ 不改 | - |
| 顺序条中心 | x318, y~80 | ✓ 不碰 | loot max-width:230 从 x54 起始只到 x284 |
| loot 列表 | y100-?? | ⚠️ **需配置** | max-height 要动态计算 |
| battle-action-dock | bottom:38 | ✓ 预留 | padding-bottom:10px + 滚动保证间距 |

## 多人同格交互

代码中 `.filter(x=>x.battleQ===selected.q&&x.battleR===selected.r)` 已保证按格过滤 ✓
但要确认：**切换 selected 格子时列表是否重新滚动到顶部**？建议保留滚动位置或重置到顶。

## 局部效果图提示词

```
横屏 (1024×600)：
- 左上 Buff 条 (y50-94)
- Buff 下 Buff 下6px: 浅色背景透明边框的竖列按钮组
- 按钮最小高44px，文字11px灰色
- 列表宽230，x坐标 54-284，右侧 x318 是中心顺序条
- 按钮间距4-5px，内部滚动条细灰色
- 底部留 68px（给操作栏 + 根石框）
- 按钮材质保持现有：#f5f3e3 底板 + #365243 文字
```

## 最后确认

**这个方案可行**，但需要：
1. ✓ 明确 loot 起始位置（建议 100px 而非公式）
2. ✓ 用 `calc()` 或固定值定义 max-height，不用百分比
3. ⚠️ 测试内部滚动时最后一个按钮距根石框的距离（建议≥10px）
4. ⚠️ 验证 240px 宽度是否实际不超过 x318