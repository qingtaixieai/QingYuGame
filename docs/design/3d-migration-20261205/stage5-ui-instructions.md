# 阶段5 Opus5.5方案（只读建议，非完成记录）

# 阶段5 UI/美术方案：3D图鉴与头像统一预览

## 一、核心方案总结

旧系统：Pixi导出PNG缩略，每种类别单独调用`drawXxx()`。新系统：在ModelLibrary基础上新增**Previewer渲染器**，共享同一WebGL上下文和资产族。图鉴卡、角色头像、装备对比、物品详情均用3D模型实时预览。按可见性+优先级入队128张LRU缓存，桌面与横屏均无新增网络或资源泄漏。

---

## 二、模型预览架构

### 2.1 新增`render3d/previews/Previewer.ts`

```
功能分层：
├─ ModelPreviewRenderer  // 控制单一WebGL2上下文，尺寸固定84×76或144×128
│  ├─ setupScene()       // 一次初始化，正交灯光、简约背景
│  ├─ renderModel()      // 更新目标模型并draw，返回Promise<Blob>
│  └─ dispose()          // 销毁上下文
├─ PreviewCache         // LRU队列与缓存策略
│  ├─ cacheKey()        // 生成[kind:variant:装备状态:资产版本]键
│  ├─ get()             // 返回DataURL或Promise
│  ├─ evict()           // 超128张时移除最老未用项
│  └─ onVersionChange() // 资产更新时清对应族群
└─ CardArtLoader        // React Hooks适配
   ├─ usePreviewImage() // 返回{src, loading, failed, variant}
   └─ useCachedArt()    // 聚合Pixi(item/recipe)或3D(其余)
```

### 2.2 ModelLibrary扩展与共享

在`ActorModel.ts`现有逻辑基础，导出weapon/terrain/terrain-local的无依赖构造函数：

```typescript
// ModelLibrary.createPreview(kind, color, detail)
// 返回Group，不带shadow和camera，可快速dispose
// 材质使用同materialCache，几何复用geometryCache
```

Previewer直接调用：
- 角色：`ActorModel.actorModel()` + 装备`.weapon`属性
- 建筑/工作台/床/货箱：ModelLibrary已有create()
- 武器：`ActorModel.weaponModel()`
- 地形：`ModelLibrary.create(terrainId)`

---

## 三、缓存键与失效策略

### 3.1 缓存键规范

```typescript
function previewCacheKey(
  kind: 'actor' | 'equipment' | 'terrain' | 'component' | 'monster',
  id: string,
  variant?: {
    color?: string;      // 角色衣着，来自character.color
    weapon?: string;     // 装备的武器code
    offhand?: string;    // 副手盾
    body?: string;       // 护甲
    state?: 'alive' | 'down' | 'soul';  // 仅角色
    species?: string;    // 怪物种类
  },
  assetVersion: string   // MD5(ModelLibrary几何+颜色调板)或时间戳
): string {
  const v = variant
    ? `${variant.color}/${variant.weapon}/${variant.offhand}/${variant.body}/${variant.state}/${variant.species}`
    : '';
  return `${kind}:${id}:${v}:${assetVersion}`;
}
```

### 3.2 资源失效触发

| 事件 | 失效范围 | 时机 |
|---|---|---|
| 装备变更 | 该角色所有头像卡 | `onEquip` Callback后 |
| 物品数量变化 | 该物品卡 | inventory更新时 |
| 资产版本变更 | 全部缓存 | `assetVersion` prop变化 |
| 场景加载 | 该场景terrain卡 | sceneId切换 |

前端不主动清缓存；交由LRU和版本字段自动过期。

---

## 四、单Renderer队列与LRU

### 4.1 队列优先级

```typescript
class PreviewQueue {
  private queue: QueueItem[] = [];  // 最多128
  private rendering: QueueItem | null = null;
  private rafId: number | null = null;

  priority(item: QueueItem): number {
    // 1. 当前屏幕可见（距viewport顶部<300px）→ 0-50
    // 2. 侧栏/收起栏目 → 50-100
    // 3. 滑出屏幕或隐藏tab → 100-128
    // 同priority按enqueueTime FIFO
    return item.isVisible ? 0 : item.inViewport ? 50 : 100;
  }

  async flush() {
    this.queue.sort((a, b) => this.priority(a) - this.priority(b));
    if (this.queue.length > 128) this.queue = this.queue.slice(0, 128);

    if (!this.rendering && this.queue.length) {
      this.rendering = this.queue.shift()!;
      await this.rendering.render(); // Promise<Blob>
      this.cache.set(this.rendering.key, this.rendering.blob);
      this.rendering = null;
      this.rafId = requestAnimationFrame(() => this.flush());
    }
  }
}
```

### 4.2 LRU淘汰

超128张时，按最后访问（get/render）时间戳删除最旧项。记录被evict的key打debug日志，不影响UI渲染（已有blob或Pixi fallback）。

---

## 五、UI组件更新

### 5.1 CodexCardArt改造

```typescript
export function CodexCardArt({
  id, kind, picture, failed, variant, assetVersion
}: {
  id: string; kind: string; picture?: string; failed: boolean;
  variant?: { color?: string; weapon?: string; ... };
  assetVersion?: string;
}) {
  if (kind === 'items' || kind === 'recipes')
    return <ItemIcon code={id}/>;  // 保留Lucide或emoji

  // 3D preview
  const { src, loading } = useCachedArt(kind, id, variant, assetVersion);

  if (src) return <img src={src} alt="" draggable={false}/>;
  if (loading) return <span className="codex-art-status">载入中…</span>;
  return <span className="codex-art-status">{failed ? '主图暂不可用' : '…'}</span>;
}
```

### 5.2 角色头像与装备卡

在CharacterPanel中，`<ItemIcon code={id}/>` 替换为3D预览：

```typescript
// 武器/护甲/盾/头部的卡片框，使用CodexCardArt + 装备详情
<CodexCardArt
  kind="equipment"
  id={item.code}
  variant={{ color: character.color, weapon: item.code, ... }}
  assetVersion={props.assetVersion}
/>
```

### 5.3 图鉴页面

现有CodexPage组件逐条传入assetVersion和character state，不改布局。

---

## 六、按钮UI规范实现

### 6.1 透明底板 + 文字独立

```css
.codex-card-button {
  /* 无字透明底板 */
  background: transparent;
  border: 1.5px solid #526b60;
  border-radius: 2px;

  /* 九宫格padding：左右8px 上下4px */
  padding: 4px 8px;

  /* 状态集合：default / hover / active / disabled */
  &:not(:disabled):hover {
    background: rgba(82, 107, 96, 0.08);  /* 深绿透明 */
  }

  &:not(:disabled):active {
    background: rgba(82, 107, 96, 0.14);
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.2);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.codex-card-button > img,
.codex-card-button > svg {
  /* 图标和文字独立 */
  display: inline-block;
  vertical-align: middle;
  margin-right: 4px;
}

.codex-card-button > span {
  /* 文字层 */
  font: 12px/1.4 'SimSun', system-ui;
  color: #263b37;
  letter-spacing: 0;
}
```

### 6.2 去白边与四状态

- 点击时播放`sound/click.wav` (40ms音效)
- 三状态贴图：default / hover(亮8%) / pressed(亮14%)，所有按钮共享
- `<img draggable={false} />`禁止拖拽

---

## 七、移动端尺寸（844×390 横屏）

### 7.1 布局缩放

图鉴卡片从84×76（桌面）改为 **56×52**（横屏）；text字号11px→9px；按钮padding 4px→3px / 8px→5px。

```typescript
const isLandscape = window.innerWidth > window.innerHeight;
const cardSize = isLandscape ? 56 : 84;
const previewHeight = isLandscape ? 52 : 76;
```

### 7.2 侧栏收起

横屏时主侧栏默认收起（触发toggle），保留右上交互卡和底栏；用户手动展开时图鉴卡改为32×28紧密排列，不溢出。

### 7.3 长列表虚拟化

图鉴列表超过20项时用React.lazy+Intersection Observer按需加载，优先级自动降至100（后台）。

---

## 八、缓存与资源失效细节

| 配置项 | 推荐值 | 说明 |
|---|---|---|
| 单帧渲染 | 1个卡片 | 20ms内完成Blob导出，不阻塞主线程 |
| 总缓存张数 | 128 | 桌面完整图鉴分类不超过200项；横屏精简至80项 |
| Blob大小 | ~8–12KB/张 | PNG 85×77@2x压缩；总不超3MB常驻 |
| 画布分辨率 | 85×77 / 56×52 | 对应卡片尺寸×2倍（内部4K采样→2×downscale） |
| 资产版本键 | 时间戳 | `new Date().toISOString().slice(0,10)` 更新ModelLibrary几何或颜色调板时递增 |
| 侧栏tab切换 | 本地清优先级 | 切到其他tab的图鉴卡优先级→100，回来时→0 |

---

## 九、效果图提示词

**目标**：一张截图展示头像卡（角色3D模型+名字+生命）、装备对比卡（同一3D武器从不同角度）、物品卡（3D模型预览）、图鉴页面底栏按钮的UI完整状态。

**Prompt（约180词）**：

> 青屿游戏图鉴UI界面，热带海岛风格。左侧竖栏展示一张"角色头像卡"：44×44px 3D微缩人物模型（绘画风、圆润、奶油肤色、棕色头发、穿浅绿布衣），右侧标签框显示"冒险者 · 生命120/120"，文字米白色，卡片底板深绿透明边框无填充。
>
> 中央是装备对比面板：上排3个相同尺寸的"装备卡"，每张显示一件3D武器（斧头、剑、弓），底部标注名字、护甲值或伤害数。按钮无背景色，悬停时微微发亮，按下有按压感。
>
> 下方"道具栏"：5×4网格，每格显示物品的3D小模型（面包、药水、石头、木材、硬币），物品名称和数量显示在下角，小号文字。
>
> 底部按钮组：左数第1个"武器"按钮、第2个"道具"按钮为激活态（深绿底、白字），其余为默认态（无填充、暗绿字）。所有按钮44px触控尺寸。
>
> 右下角全屏/收起按钮，米白色图标。背景为柔和日光下的海岛沙滩与蓝绿屋顶建筑群虚化。整体色调：米白(#f5f1e8) 深绿(#526b60) 暖木(#a08155) 浅青(#7ecacb)，不使用鲜艳对比；文字清晰可读，间距留白。

---

## 十、实现检查清单

- [ ] `Previewer.ts` + `PreviewCache.ts` 完成初始化，单RAF循环无内存泄漏
- [ ] 缓存键生成一致性测试（装备变更、资产版本变化时正确失效）
- [ ] CodexCardArt、CharacterPanel、图鉴页面分别接收`assetVersion` prop 并透传
- [ ] 按钮四状态贴图导入（transparent底板 + hover/pressed各10%）；点击音效加载
- [ ] 移动端 844×390 卡片尺寸、font、padding 自适应；列表虚拟化验证
- [ ] 125%缩放与4K屏幕下Blob导出清晰度无糊化
- [ ] 图鉴页切tab时优先级更新，回归无闪烁
- [ ] 断网/资源失败时Fallback至Pixi或灰色占位，不crash
- [ ] 128张LRU超限后自动evict最旧，桌面/横屏分别计数
- [ ] 场景切换销毁旧预览queue，新场景独立队列无混乱

---

**此方案遵循阶段4完成后即启动，在原CodexCardArt和CharacterPanel框架内扩展，不改变六分类布局和功能入口。效果图确认后交用户批准才开工。**
