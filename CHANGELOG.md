# Changelog

All notable changes to this project are documented here.

## Unreleased

## 0.4.0 — 2026-11-29

- **基座换新**：MCP 内核改用 `@yhuan416/mcp-kit`（工具注册、结果信封、HTTP 服务、
  `/info`、环境与文件下载约定），删除仓库内的 `src/sdk`（约 840 行）。
- **MCP SDK v2**：从 `@modelcontextprotocol/sdk` v1 迁到 `@modelcontextprotocol/server`
  + `@modelcontextprotocol/node` v2（经 mcp-kit 使用）；测试客户端改用
  `@modelcontextprotocol/client`。
- **要求 Node 22+**：`engines` 提升到 `>=22`；`better-sqlite3` 升到 12.11（修复 Node 24 下
  原生模块析构断言导致的进程崩溃；该版本 Node 22/24 都有预编译二进制，Docker 构建不需要
  现场编译；13.x 没有对应预编译包，在 `node:22-trixie-slim` 里会退化成 node-gyp 源码编译，
  首次构建从约 2 分钟变成约 27 分钟）；CI 矩阵改为 22/24。
- `/info` 页面改由 mcp-kit 渲染：段落标题固定为英文（Deployment / Storage / Limits /
  Endpoints / Integration），不再带 JSON 切换链接；`?format=json`、Accept 协商和 JSON
  字段不变。协商规则略变粗：`Accept` 里出现 `text/html` 就返回页面。
  `serial-hub-server` 的 `/info` 复用同一个渲染器。
- 新增 `npm run conformance`：用 mcp-kit 的 `checkToolDefinitions` 检查 20 个工具的
  命名、描述、schema 与四个 annotation，当前 0 error / 0 warning。
- **`Host` / `Origin` 校验扩展到所有路由**（此前只作用于 `/mcp`）：`/health`、`/info`、
  `/dumps`、`/api`、网页界面都会按允许列表检查。loopback 默认仍放行 `127.0.0.1` / `localhost`；
  反向代理或自定义主机名需要设置 `SERIAL_HUB_MCP_HTTP_ALLOWED_HOSTS` / `_ORIGINS`。
- 修复 `/api/write`、`/api/dump` 参数校验失败时返回 500 的问题（mcp-kit 抛
  `ToolCallError(INVALID_ARGUMENT)`，之前只识别 `ZodError`），现在仍是 400。
- 工具集合、名称、参数 schema、annotations 与路由（`/mcp`、`/health`、`/info`、
  `/dumps/<id>`、`/api/*`、网页终端）保持不变，但迁移带来几处可见差异：
  `inputSchema` 的 `$schema` 指向 2020-12（MCP SDK v2）；`service_info` 的描述文本改为
  mcp-kit 的英文默认值；工具错误的 envelope 增加 `error.code`（如 `INTERNAL` /
  `INVALID_ARGUMENT`）与 `details`；`/api/*`、`/dumps` 的 401 响应体改为
  `{ok:false,error:{code,message}}`（状态码不变）。
- 启动日志新增一行实际监听地址（含随机端口）。

## 0.3.4 — 2026-11-24

- `/info` 升级为**服务自描述页**：同一路径两种表示（默认 JSON；`?format=html` 或浏览器
  `Accept: text/html` 返回可读页面），固定五段骨架——部署 / 存储 / 限制 / 端点 / 接入步骤，
  外加变更摘要。页面免鉴权、不含 token，与 MCP 的 `service_info` 工具同源。
- `serial-hub-server` 在 7000 端口按首字节嗅探 HTTP（`GET` / `HEAD`），同端口提供
  `/info`、`/health`；其余连接仍走二进制 SH 帧。启动日志增加自描述地址。
- 新增 `SERIAL_HUB_MCP_PUBLIC_URL` / `SERIAL_HUB_SERVER_PUBLIC_URL`：显式指定 `/info`
  上显示的访问地址；未设置时用请求 `Host` 头，避免容器部署显示容器 ID。
- 新增 `docs/info-page.md`：五段骨架、内容协商约定、接入自检清单和可复用的构建/渲染骨架。
- 新增 `npm run changelog`：从上一个 tag 的 Conventional Commits 生成分组草稿（只读 git、
  输出 Markdown），发布时人工改写成用户可见条目；commit 规范同步写进 CONTRIBUTING。
- README 中英文新增 `/info` 页面截图（深色，部署段），`docs/info-page.md` 同步引用。
- 文档同步：deployment、configuration、x86-hub-server、troubleshooting、README 中英文。

## 0.3.3 — 2026-11-23

- 重构 README：中英文保持同一结构，徽章置顶，快速开始前置；安装说明改为源码 + `npm link`
  （npm 尚未发布），补充 Security 和 Mermaid 架构图。
- 拆分文档：新增 getting-started、tools、configuration、deployment、storage、troubleshooting、
  development 和 docs 索引；删除已过期的 hub-architecture；新增 SECURITY 与 GitHub issue/PR 模板。
- README 增加 Web UI 截图；新增 `docs/assets/social-preview.png`（1280×640）用于 GitHub social preview。
- 新增 `SERIAL_HUB_MCP_HTTP_TOKEN_FILE` / `SERIAL_HUB_SERVER_TOKEN_FILE`：secret 可以直接从文件读取，
  适合 Docker/Kubernetes secret；直接环境变量优先，文件缺失或为空会拒绝启动。
- loopback HTTP 默认校验 `Host` / `Origin`（DNS rebinding 防护）；可用
  `SERIAL_HUB_MCP_HTTP_ALLOWED_HOSTS` / `SERIAL_HUB_MCP_HTTP_ALLOWED_ORIGINS` 覆盖。
- 文档补充 Secrets 表、文件式 secret 挂载、403 Host/Origin 和 token 文件排障。

## 0.3.2 — 2026-11-23

- HTTP 模式绑定非回环地址且未设置 `SERIAL_HUB_MCP_HTTP_TOKEN` 时改为拒绝启动；确需匿名访问要显式
  加 `--allow-anonymous` 或 `SERIAL_HUB_MCP_HTTP_ALLOW_ANONYMOUS=1`。
- 补齐 README / README.zh 的环境变量表：remotes、v1 缓存/游标、`open_list`、HTTP UI 与匿名开关，
  以及 x86 hub-server 的 `SERIAL_HUB_SERVER_*`；修正 `HTTP_TOKEN` 的说明。
- 修复 Node 18 CI：`src/sdk/http.js` 在缺少全局 WebCrypto 的上下文补齐 `globalThis.crypto`，
  MCP SDK 的 Streamable HTTP transport 在请求时依赖 `crypto.randomUUID()`。
- CI 失败时把第一个失败用例输出为 check-run annotation；v1 hub 测试显式连 `127.0.0.1`，
  避免 `localhost` 在 Node 18 上解析到 `::1`。

## 0.3.1 — 2026-11-23

- 升级 `zod` 到 4.6.7（`@modelcontextprotocol/sdk` 同时支持 zod 3/4），修复
  GHSA-mrhx-c7xc-m3w5 / CVE-2023-54404：超大数组校验可能耗尽内存。工具 schema 与返回结构不变。
- 为全部 19 个工具补充 MCP `annotations` 四个布尔 hint（`readOnlyHint` /
  `destructiveHint` / `idempotentHint` / `openWorldHint`），满足 OpenAI 目录等客户端要求；
  smoke 测试增加断言，防止回退。

## 0.3.0 — 2026-11-17

- host 侧本地日志新增 `HostLogStore`（默认 `SERIAL_HUB_MCP_STORE=v2`）：按行写二进制 segment（CRC/offset），SQLite(WAL) 只存 segment/block 索引；查询按 seq/时间裁剪 block，支持段轮转、7 天/字节保留、崩溃尾段恢复。远端 v1 会话的 host 缓存也已接入同一引擎（local/remote 分目录，避免 LogRouter 全量查询重复计数）；远端 hub-server 自己的 ring/capture 不变。
- Docker 基础镜像改用 Node 22 LTS：Node 24.19 + better-sqlite3 11.x 在退出时会触发原生断言/容器重启。
- `SERIAL_HUB_MCP_STORE=legacy` 保留旧 JSONL 实现；旧数据不会自动导入。

## 0.2.0 — 2026-11-17

- `--http` 自带网页调试界面：`GET /` 以 tab 形式实时展示本进程里已打开的各串口收发。新增 `终端 | 日志` 两个视图：终端用内置 xterm.js，按键即时发送（`/api/input` 绕过连接队列），支持 ANSI/光标/清屏/滚回和 Enter/退格映射；日志保留时间戳、历史、下载。`/api/connections`、`/api/terminal`、`/api/history`、`/api/dump`、`/api/write`、`/api/stream` 复用 MCP 工具语义并共用 Bearer token；`SERIAL_HUB_MCP_HTTP_UI=0` 关闭。
- 页面支持从服务端缓存加载更早数据和导出下载；实时 SSE 按 ~80ms 合并，921600 下事件数从 ~1600/s 降到 ~10/s。
- 修复 `CaptureCache.addBatch` 在高码率/无换行数据下的 CPU 放大：改为 `indexOf` 扫描、partial 限长、按批裁剪，避免事件循环被占满导致健康检查超时和容器重启。
- 健康检查改用 `bash /dev/tcp`，不再为每次检查冷启动 Node。
- `ConnectionManager.subscribe()` 给本地/远端连接加了旁路实时订阅，不影响日志、缓冲和游标。

## 0.1.9 — 2026-11-16

- 写明 `time_from` 不传会带回更早的缓存，以及 `receive(start=flush)` 只把读游标跳到当前最新字节、不清缓存。
- 工具面去掉传输调优参数和死字段。`open` 不再列出 `v1_*`；已存 profile 里的这些字段打开时仍生效。`open`、`get_status`、`profile_list`、`profile_save` 返回里的 token 打码。
- `dump_to_file` 改为导出已有 host 缓存。按 seq、时间或 offset，立刻返回，不移动 read 游标。接着看新数据用 `read` 或 `receive`。

## 0.1.8 — 2026-11-16

- 去掉 `cache_set`、`log_export`、`log_sync`、`event_query` 工具。查日志用 `log_query`，留档用 `dump_to_file`。改 hub 缓存走启动参数或 v1 `cache_set` 控制帧。
- x86 hub 对齐现行协议：已有会话时非 writer 不能 `config`；`cache_set` 下次新建 capture 生效并带 `note`；`claim_writer` 只认 `true`/`1`。
- `cache_set` 的说明写明 `applied=next`：当前 capture 保持旧缓冲，最后一个会话离开并过 60 秒 linger 后新建才用新值。不是重启。

## 0.1.7 — 2026-11-16

- MCP 侧日志、v1 捕获、dump 暂存和 remote-sync 默认保留 7 天，过期删除。`SERIAL_HUB_MCP_CACHE_TTL_DAYS=0` 关闭。要长期保存请把 dump 下载到本机。

## 0.1.6 — 2026-11-16

- `open` 成功后按 endpoint+port_id+波特率去重记入 `open_list`。可选 `name`；不传则保留上次名字。不存 token。
- 请求了 `claim_writer` 但远端未授予写权时，`open` 失败，不再静默变成只读。已有 writer 时先订阅抢占，再改串口参数。profile 可保存 `claim_writer`。
- 读到缺口时返回 `gap_from_offset` / `gap_to_offset`，`gap_bytes` 为跳过的字节数。`mode=gap` 时 `open.gaps` 带上请求游标到续传点的范围，下一次 `read` 也会报这个缺口。capture 过期重开时 `resume_lost` 留下旧游标。
- profiles 在容器里改写到 `/data/profiles`。`/config` 只读，`profile_save` 不再 EROFS。
- `dump_to_file` 的 `idle_timeout_ms` 默认改为 0，不再因 300ms 静默提前结束。显式传入且 >0 才按静默停。
- `open(transport=remote)` 报错改为要求 `endpoint + port_id`，并给出 `uart1` 示例。
- v1 默认租约 30s 改为 120s。hub-server 的 ping 会续租，长 dump 不再 `session not found`。
- `list_ports(endpoint=...)` 命中 remotes.json 时回配置名，不再标成 `custom`。
- `dump_to_file` / `log_export` 只把文件留在 hub 缓存，返回 `file_id` / `sha256` / `download_path`，不再返回容器绝对路径。`GET /dumps/<file_id>` 用与 `/mcp` 相同的 Bearer 下载到 agent 机器。
- 日志工具与现行契约对齐：`log_query` / `log_export` / `log_sync` 只动 host 缓存，不再向设备要历史。`event_query` 返回 `supported:false`。
- 契约去掉 HELLO `proto` 和 x86 `history:"ring"`。`open` 可传 `claim_writer` 抢写权。

## 0.1.5

- x86 hub 数据面改为 BATCH。ACK 后释放发送缓存；超出缓存先 GAP 再丢。
- host 拒收不带 BATCH 的数据帧。`history_query` 返回 `unsupported`。

## 0.1.4

- HELLO 不再携带或校验协议版本字段。hub 拒收非 `SH` 首帧。
- ESP32 固件同步去掉 HELLO 的 `proto`。

## 0.1.3

- **host v1 自动重连**：socket 断开后按指数退避（默认 500ms 起、上限 30s）自动重连，
  重新 HELLO/CONFIG/SUBSCRIBE，并从 `capture_id + offset` resume；capture 过期则自动新建。
- `status()` 增加 `reconnecting/reconnect_attempts/reconnects/last_reconnect_at`；
  `open({v1_reconnect:false})` 可禁用，`v1_reconnect_base_ms` 可调初始退避。
- 重连期间控制命令快速失败（code `reconnecting`），`read/receive` 继续等待缓存数据。

## 0.1.2

- **v1 HISTORY_QUERY**（服务端）：按 capture 分页查询历史条目（seq 游标、dir、
  limit/truncated），用于 host 缓存缺口回源。
- **host 历史回填**：`V1LogStore` 在本地缓存缺失（seq_from 早于缓存起点）时自动
  调用远端 HISTORY_QUERY 合并到本地缓存，再执行本地检索/导出。
- 连接继续支持 auto-resume 与 `v1-cache` 落盘；`HISTORY_EXPORT` 仍未实现
  （HISTORY_QUERY 分页足够覆盖当前场景）。

## 0.1.1

- **v1 remote protocol (draft) + host push mode**: session capture (open→linger),
  binary frames (`HELLO/CONTROL/DATA/ACK/EVENT/ERROR`), window/ACK flow control,
  `new/resume/gap` subscribe, single writer. Server MVP in `src/hub-server/v1.js`.
- **Host v1 connection** (`src/remote/v1_connection.js`): background DATA→`CaptureCache`,
  local `read/receive/dump_to_file/log_query/stats/export` (no RPC in hot path),
  `open({protocol:"v1"})`, ACK/lease timers, gap tracking, auto resume from
  `last_acked`, and on-disk cache (`v1-cache/<endpoint>/<capture>/entries-*.jsonl`).
- **Configured remotes**: `remotes.json` / env registry; `list_ports` aggregates local +
  all configured remotes in parallel; `open({remote})` resolves endpoint/token.
- **x86 hub Docker**: multi-stage image, compose for n100, Harbor publish
  (`harbor.example.com/ipcs/serial-hub-server`), `/run/udev` for device metadata.
- MCP usability: `include_hex` auto-trim, remote `list_ports(endpoint/remote)`, log-question
  timeouts reduced (remote LOG_STATS no longer on the filtered query path).

- Dual UART: UART1 (17/18, `uart1`) and UART2 (4/5, `uart2`); per-port
  ring/RAM/SD namespace, `port_id` routing and concurrent TCP sessions.
- Shared SD writer queue with per-port generation; `LOG_*`/`read`/`write` select
  a port per request. NTP time base is per port/segment.

- NTP/SNTP wall-clock timestamps: `HELLO/LOG_STATS.time` reports `epoch_ms/synced/source`;
  remote log entries carry epoch `ts` with `ts_source:"ntp"`; NTP sync seals the pre-sync
  segment and starts a segment with a persisted `epoch_base_ms`; `LOG_EXPORT`/host export
  expose the time base.

- No-loss pipeline groundwork: UART RX/TX no longer performs SD I/O; lines/TX writes are
  queued in a 3 MiB PSRAM queue and written raw+index by a dedicated task. Queue drops and
  UART overflow are counted and emitted as `sd.queue_drop`/`uart.overflow` events.
- SD logs flush unterminated RX lines every sync interval; retention now deletes complete
  segments (not individual raw/index files).
- `LOG_STATS` adds health counters (`rx_bytes`, `tx_bytes`, `uart_overflow_*`, `sd_queue`);
  `read/receive/dump/transact` surface `gap`/`gap_bytes`/ring bounds.
- New `log_sync` collector: incremental segment/dir export to host with persisted watermarks
  and resumable export pages. Remote stores auto-run it every 60 s by default.
- Device `LOG_ACK` + per-segment ack files: retention deletes only fully archived segments;
  forced unarchived deletion only below 256 MiB free (`sd.retention_unacked`).
- Active segment repair on resume: truncate invalid index tails and index orphan raw bytes
  (`sd.repair`) after crashes/power loss.

- Remote `log_query` fixes: `order:"desc"` now starts from the newest RAM window and returns
  a usable older-page cursor; `ram_earliest_seq` and `sd_earliest_seq` are reported
  separately; `contains`/`regex` page through the RAM window (bounded) instead of filtering
  only the first page.
- Queries/stats/clear without `connection_id` now aggregate local and all remote backends.
  Full clear requires `confirm:true`; remote `log_clear` accepts `segment`.
- SD segment persistence: resume the newest complete segment on boot/remount, scan/expose
  `segments[]`, export by `segment`, clear all or one segment, and rotate at
  `CONFIG_BRIDGE_SD_SEGMENT_MAX_MB`.
- Remote auth: NVS-generated per-device token (or Kconfig override), constant-time HELLO
  check, token included in the provisioning QR/log. v0 remains plaintext; use VPN/SSH.

## 0.1.0

Initial open-source release.

- **Two transports**: stdio (default) and stateless MCP Streamable HTTP (`--http`), with optional
  Bearer auth (`SERIAL_HUB_MCP_HTTP_TOKEN`) and unauthenticated `/health` + `/info`.
- 20 MCP tools: connection lifecycle, byte I/O (`read`/`write`/`transact`/`receive`/`dump_to_file`),
  control lines (`set_dtr_rts`/`send_break`), profiles, log retrieval, `log_export` and `event_query`.
- Byte-transparent data plane with absolute consume cursor, cross-chunk matching, bounded RX
  buffer and drop accounting.
- Per-connection durable logs: in-memory ring, JSONL partitions, retention eviction, query by
  seq/time/direction/content/order.
- Hub skeleton: per-`connection_id` serialization with cross-connection concurrency, log
  backend routing (`LogRouter`), and link abstraction (`src/links/`).
- Public remote-link contract (v0) for ESP32-style bridges: `open({transport:"remote", endpoint})`
  plus the HELLO/READ/TRANSACT/LOG_* RPC specification.
- **Host-side TCP remote link implemented**: NDJSON RPC, HELLO token auth, on-demand pull
  (`READ` long-poll), device-side `offset` cursors, `TRANSACT` barrier, control lines/BREAK,
  and `receive`/`dump_to_file` mapped onto the RPC. ESP32 firmware is not included yet.
- In-process v0 **fake bridge** (`test-utils/fake_bridge.js`) and end-to-end tests.
- **RemoteLogStore + log_export**: remote `log_query/log_stats/log_clear` proxy the device's
  authoritative RAM/SD log; `log_export` pages `LOG_EXPORT` (raw+index) into a host file,
  distinct from live `dump_to_file`.
- Device SD support: the companion `serial-hub-bridge` firmware writes `raw-rx/tx` +
  `idx-rx/tx` with fsync/retention and implements `LOG_EXPORT`.
- **event_query**: remote control-plane events (SD mount/remount/write errors, ring
  drops) via `EVENT_QUERY`; SD/ring faults no longer only exist as counters.
- Endpoint scheme registry (`registerRemoteScheme`); `tcp` implemented, `udp/kcp/mqtt/ws` planned.
- Data compression is reserved for v1 (negotiated, adaptive; see protocol doc).
- Zero private dependencies: built directly on `@modelcontextprotocol/sdk`, `serialport`, `zod`.