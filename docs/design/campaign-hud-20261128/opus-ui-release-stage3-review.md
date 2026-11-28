# 前端发布第三阶段独立审查

模型：claude-opus-5-5。审查材料为静态发布脚本、最终StatusPanel及发布记录；代理未执行SSH或测试。结论：可以推送，CI全绿后部署。

材料已审完。以下是具体意见。

---

## 发布脚本

**整体结构合理**，锁文件防并发、幂等前置检查、tar安全验证、原子替换index.html、后端健康检查与PID守护均到位。以下是具体问题。

### 需确认的点

**1. `flock` 返回值未捕获**

```bash
flock -n 9
```

`-n` 表示非阻塞：若锁已被占用，`flock` 返回非零但 `set -e` 只在管道末尾生效于独立命令。这里是独立命令，`set -e` 会触发退出，行为正确。但退出时会执行 `rollback` trap，因为 trap 此时已绑定（实际上 trap 在此行之后才绑定，所以没问题）。确认无误，可接受。

**2. 前置断言不会产生有意义的错误信息**

```bash
[ ! -e "$release" ] && [ ! -e "$backup" ]
[ -s "$release/index.html" ] && [ -d "$release/assets" ]
```

这两行如果失败，`set -e` 会终止脚本，但终端只会看到 "exit code 1"，没有说明哪个条件失败。**不阻塞发布**，但出问题时排查会较慢。建议改为：

```bash
[ ! -e "$release" ] || { echo "ERROR: release dir already exists: $release"; exit 1; }
```

**3. `cp -a "$backup/frontend/."` 的 rollback 路径**

rollback 函数执行 `cp -a "$backup/frontend/." /opt/qingyu/frontend/`，这会将备份覆盖回去，包括 assets 子目录。由于发布流程先执行 `cp -a "$release/assets/." /opt/qingyu/frontend/assets/` 再替换 index.html，若 index 替换成功但健康检查失败，rollback 会恢复旧 index 和旧 assets，这是正确的。**但需注意**：新哈希 assets 文件已写入 assets 目录，rollback 只覆盖同名文件，不删除新增的哈希文件。按照"旧哈希资源保留"的设计原则，这是预期行为，不是问题。

**4. `install -m 644` 写入临时文件后 `mv -f` 原子替换**

在同一文件系统上 `mv` 是原子的，这是正确做法。确认 `/opt/qingyu/frontend/` 和临时文件在同一挂载点即可（通常都是，无特殊分区不会出问题）。

**5. `chmod -R a+rX "$release"` 的权限范围**

`a+rX` 对所有用户开放读取，包括 other。如果服务器上有其他用户，这会让他们读到前端文件。若前端本身是公开静态资源（通常如此），这没问题；若有任何非公开文件混入 release 包（如配置模板），则有风险。**确认 release 包内容全为公开静态资源即可。**

---

## StatusPanel 修复

代码整体没有问题，逐项说明：

**读取错误提示** `{error&&<p role="status">{error}</p>}`：显示在 `!ammoOnly` 分支之外，所以弹药选择报错也能显示。`role="status"` 是 ARIA live region，屏幕阅读器会通知，合理。error 内容来自 `(e as Error).message`，不经 HTML 注入（JSX 自动转义），安全。

**保存禁用** `disabled={!data||saving}`：`!data` 在初始加载和请求失败后均为 null 时禁用选择器，防止在数据未就绪时操作，逻辑正确。`aria-busy={saving}` 补充了辅助功能语义。

**compact+inBattle 短路** `if(compact&&inBattle)return;`：在 compact 战斗模式下跳过 API 请求，改用 `battleStatuses` prop，这与 effects 计算逻辑一致，不会产生状态不同步。

**effects 计算**：`compact&&inBattle` 时使用 `battleStatuses??[]` 和 `false`（不传 paused），与之前逻辑一致，没有引入新分支。

**无问题。**

---

## 能否推送/部署

**可以进入推送流程。** 当前材料显示的问题均不阻塞发布。

### 剩余风险（按优先级）

| 风险 | 等级 | 说明 |
|------|------|------|
| 健康检查后 PID 变化误报 | 低 | 若 systemd 在健康检查窗口内因无关原因重启进程，脚本会触发 rollback，但这属于防御性误判，不会破坏数据 |
| Rollback 后新 assets 残留 | 低 | 如上分析，新增哈希文件不会被删除，旧客户端不会引用这些文件，不影响功能 |
| `release`/`backup` 目录已存在时报错信息缺失 | 极低 | 仅影响排查速度 |
| 真机性能未覆盖 | 低 | 文档已如实标注，属已知未覆盖范围 |
| 伤害链用例未完整覆盖 | 低 | 同上，与本次前端静态发布范围无关 |

GitHub CI 全绿后按既定流程部署即可。

主代理采用其建议，将AND链前置断言改为独立断言并输出错误，避免set-e在AND列表前段失败时继续的细节风险。公开包只含frontend/dist公开资源；不打包环境文件、凭据、.local或后端。
