# Deployment

三种常见形态：

1. **stdio**：MCP 客户端把 `serial-hub-mcp` 当子进程拉起。
2. **Streamable HTTP**：一个常驻进程，多个 agent 共用连接和日志。
3. **Docker / x86 hub**：MCP 中心 + 一台或多台 `serial-hub-server`。

## stdio

```bash
node src/server.js
# 或 npm link 后
serial-hub-mcp
```

客户端配置见 [getting-started.md](getting-started.md#4-接-mcp-客户端)。

stdio 模式没有 Web 页面，也没有 HTTP 端口，安全边界由客户端进程决定。

## Streamable HTTP

```bash
SERIAL_HUB_MCP_HTTP_TOKEN="$(openssl rand -hex 32)" \
  node src/server.js --http --host 0.0.0.0 --port 8787
```

端点：

| 路径               | 鉴权           | 用途                         |
| ------------------ | -------------- | ---------------------------- |
| `/mcp`             | Bearer         | MCP Streamable HTTP          |
| `/health`          | 免             | 健康检查                     |
| `/info`            | 免             | 自描述：部署/存储/限额/端点/接入；`?format=html` 可读页 |
| `/dumps/<file_id>` | Bearer         | 下载 `dump_to_file` 产物     |
| `/`                | 免（页面本身） | Web UI；`/api/*` 仍需 Bearer |

- 每个请求创建独立的 MCP server，但共享同一个连接管理器、日志路由和队列，所以连接跨请求保留。
- 绑定非回环地址但没设 token 会拒绝启动；确需匿名访问加 `--allow-anonymous` 或
  `SERIAL_HUB_MCP_HTTP_ALLOW_ANONYMOUS=1`。
- 反向代理需要支持 SSE/流式响应，并把 `Authorization` 原样转发；不要把 `/mcp` 做成缓冲式代理。
- 绑定 loopback 时默认只接受本机 `Host` / `Origin`（防 DNS rebinding）。该检查覆盖所有路由
  （含 `/health`、`/info`），所以反向代理转发时 `Host` 必须落在允许列表里。用主机名、反向代理或
  容器名访问时，设置 `SERIAL_HUB_MCP_HTTP_ALLOWED_HOSTS` / `_ORIGINS`，值要包含端口。
- 可以用 `SERIAL_HUB_MCP_HTTP_TOKEN_FILE` 挂载 token 文件，避免 token 出现在 `docker inspect`
  的环境变量里。
- 关闭网页界面：`SERIAL_HUB_MCP_HTTP_UI=0`。

### 部署后自描述：`GET /info`

服务起来后先看这一页，能省掉一半「这台机器跑的是哪个版本、数据放哪」的沟通：

```bash
curl -s http://127.0.0.1:8787/info            # JSON（脚本/巡检）
curl -s 'http://127.0.0.1:8787/info?format=html'  # 人看的页面
```

浏览器直接打开 `/info` 会自动给 HTML（`Accept` 协商），`curl` 默认拿 JSON。
页面包含部署（运行时、版本、访问地址、启动时间）、存储（目录与体积、保留上限）、
限额（请求体、工具数、远端数）、端点（路径 + 鉴权 + 用途）和可粘贴的接入步骤。
免鉴权，但**不含 token**。MCP 的 `service_info` 工具返回同一份数据。

容器里的「访问地址」优先取 `SERIAL_HUB_MCP_PUBLIC_URL`，其次取请求的 `Host` 头；
不要用容器 hostname（那是容器 ID）。字段约定和复用模板见 [info-page.md](info-page.md)。

```bash
-e SERIAL_HUB_MCP_PUBLIC_URL=https://serial-hub.example.com
```

## Docker：MCP 中心

镜像只做 MCP 中心，不挂串口；本机串口由旁边的 `serial-hub-server` 通过 TCP 暴露。

```bash
docker build -f docker/serial-hub-mcp.Dockerfile -t serial-hub-mcp:0.3.4 .

docker run -d --name serial-hub-mcp --restart unless-stopped \
  --add-host=host.docker.internal:host-gateway \
  -p 8788:8787 \
  -e SERIAL_HUB_MCP_HTTP_TOKEN="$(cat ~/.config/serial-hub-mcp/http.token)" \
  -v ~/.local/share/serial-hub-mcp:/data \
  -v ~/.config/serial-hub-mcp:/config:ro \
  serial-hub-mcp:0.3.4

# 更推荐：token 走文件，避免出现在 docker inspect 的环境变量里
docker run -d --name serial-hub-mcp --restart unless-stopped \
  --add-host=host.docker.internal:host-gateway \
  -p 8788:8787 \
  -e SERIAL_HUB_MCP_HTTP_TOKEN_FILE=/run/secrets/mcp_http_token \
  -v ~/.local/share/serial-hub-mcp:/data \
  -v ~/.config/serial-hub-mcp:/config:ro \
  -v ~/.config/serial-hub-mcp/http.token:/run/secrets/mcp_http_token:ro \
  serial-hub-mcp:0.3.4
```

镜像里已经设置：

- `SERIAL_HUB_MCP_HTTP=1`、`HTTP_HOST=0.0.0.0`、`HTTP_PORT=8787`
- `XDG_CONFIG_HOME=/config`、`XDG_CACHE_HOME=/data`
- `SERIAL_HUB_MCP_REMOTES_FILE=/config/remotes.json`
- v2 store、dumps、v1 缓存、profiles、opens 都在 `/data` 下
- 健康检查走 `bash /dev/tcp/127.0.0.1/8787`

数据目录建议：

| 宿主路径                        | 容器路径          | 内容                                |
| ------------------------------- | ----------------- | ----------------------------------- |
| `~/.config/serial-hub-mcp`      | `/config`（只读） | `remotes.json`、`http.token`        |
| `~/.local/share/serial-hub-mcp` | `/data`           | 日志、dump、store、v1 缓存、profile |

删除容器不会丢 `/data`；正在开着的串口会话会断，重开后从游标续上。

绑定宿主机目录时，确保容器内的 `node` 用户（uid 1000）可写，例如
`sudo chown -R 1000:1000 ~/.local/share/serial-hub-mcp`；否则用 Docker named volume。
容器以非 root 运行，宿主机 root 创建的目录默认不可写。

如果 MCP 容器要访问宿主机上的 hub，用
`--add-host=host.docker.internal:host-gateway`，`remotes.json` 里写
`tcp://host.docker.internal:7000`。跨机则写实际 IP。

## 用 compose 部署 MCP 中心（0.4.0 实测）

`docker/docker-compose.mcp.yml` 是现成的编排：MCP 中心 + 可选的同机 `serial-hub-server`
（`--profile local`）。下面这套流程在 2026-11-29 用 0.4.0 完整跑通过（x86_64 / Docker 29.8）。

### 1. 准备目录与配置

```bash
sudo mkdir -p /var/lib/serial-hub-mcp/{config,data}
sudo chown -R 1000:1000 /var/lib/serial-hub-mcp
sudo cp docker/serial-hub-mcp.env.example /var/lib/serial-hub-mcp/config/mcp.env
sudo cp docker/remotes.json.example     /var/lib/serial-hub-mcp/config/remotes.json
sudo chmod 600 /var/lib/serial-hub-mcp/config/mcp.env   # 改成真实 token
```

`/data` 是容器内 `node` 用户（uid 1000）要写的目录；权限不对会启动即失败。

### 2. 构建镜像

```bash
docker build -f docker/serial-hub-mcp.Dockerfile -t serial-hub-mcp:0.4.0 .
# 同机部署 hub-server 时再构建这个
docker build -f docker/serial-hub-server.Dockerfile -t serial-hub-server:0.4.0 .
```

实测：MCP 镜像 **约 11 秒**（依赖都命中预编译包）；hub-server 镜像 **约 7 分 30 秒**
（serialport 相关依赖要现场编译，不是 MCP 侧的问题）。

> 如果 MCP 镜像构建时看到 Dockerfile 里 `apt-get install python3 make g++` 那段被执行，
> 说明有依赖没命中原生预编译包，构建会从十几秒变成二十多分钟。0.4.0 把 `better-sqlite3`
> 固定在 12.11 就是为了避开这个（13.x 没有对应平台的预编译包）。

### 3. 启动

```bash
docker compose -f docker/docker-compose.mcp.yml up -d
docker compose -f docker/docker-compose.mcp.yml ps      # 等 STATUS 变成 healthy
```

只需要中心、不需要同机 hub 时不要加 `--profile local`。

### 4. 验收

```bash
curl -s localhost:8787/health
# {"ok":true,"service":"serial-hub-mcp","version":"0.4.0","transport":"http"}

curl -s localhost:8787/info | head -c 200
# {"contract":"info/1","service":"serial-hub-mcp","version":"0.4.0",...}

curl -s -o /dev/null -w '%{http_code}\n' 'localhost:8787/info?format=html'   # 200
```

不带 token 访问 `/mcp` 应该是 `401`；带 token 做一次 initialize / tools/list 冒烟：

```bash
TOKEN=$(sudo grep -oP '(?<=SERIAL_HUB_MCP_HTTP_TOKEN=).*' /var/lib/serial-hub-mcp/config/mcp.env)
curl -s -X POST localhost:8787/mcp \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

预期：20 个工具，`service_info` 在列表里，每个工具的四个 annotation 都是布尔。
再调一次 `tools/call` → `list_ports`，应返回 `isError:false`、信封 `ok:true`（带 `durationMs`）。

### 5. 重启与持久化

```bash
docker compose -f docker/docker-compose.mcp.yml restart
# 重启后 /health 仍 200；/data 下的 store/logs/dumps 保留
```

正在打开的串口会话会断（连接在进程内存里），日志和游标在 `/data`，重开后从游标续上。

### 6. 下线

```bash
docker compose -f docker/docker-compose.mcp.yml down
```

### 常见坑

- **Docker Hub 不可达时构建失败**：`registry-1.docker.io` 解析异常会报 `i/o timeout`。
  从可达的镜像站拉基础镜像再打本地 tag，然后用 `--pull=false` 构建：

  ```bash
  docker pull docker.m.daocloud.io/library/node:22-trixie-slim
  docker tag  docker.m.daocloud.io/library/node:22-trixie-slim node:22-trixie-slim
  docker build --pull=false -f docker/serial-hub-mcp.Dockerfile -t serial-hub-mcp:0.4.0 .
  ```

  hub-server 对应 `node:24-trixie-slim`。

- **非回环 + 无 token 拒绝启动**：镜像默认绑 `0.0.0.0`，必须给
  `SERIAL_HUB_MCP_HTTP_TOKEN`，或显式 `SERIAL_HUB_MCP_HTTP_ALLOW_ANONYMOUS=1`。
- **healthcheck 的 `Host`**：镜像里的健康检查请求带 `Host: localhost`。绑 `0.0.0.0` 时
  kit 不生成默认 Host 白名单，所以能过；如果改成绑 loopback 并启用了白名单，
  健康检查的 Host 也必须在白名单里。
- **没有 sudo 时**：把上面 `/var/lib/serial-hub-mcp` 换成任意可写目录（例如
  `/tmp/sh-deploy`），用 `sed` 替换 compose 里的路径即可，其余完全等价。

## Docker：x86 serial-hub-server

```bash
cp docker/serial-hub-server.env.example docker/serial-hub-server.env
# 写入 SERIAL_HUB_SERVER_TOKEN
docker compose -f docker/docker-compose.hub.yml up -d --build
```

要点：

- 绑定宿主机 `/dev`，只读挂 `/run/udev`，`SerialPort.list()` 才能拿到厂商/序列号。
- 用设备号放行，不要逐个 `--device`：
  - `c 166:* rmw` → ttyACM
  - `c 188:* rmw` → ttyUSB
  - 不要放行 `c 4:*`（控制台和 ttyS）
- `group_add: ["20"]` 对应 Debian 系 `dialout`。
- 每 2 秒扫描端口；新节点会出现，节点消失后从列表去掉。扫描只加不减的旧行为已修正。
- `--ports` 只暴露真实在用的串口，避免把 `ttyS*` 全部暴露。
- hub token 可以用 `SERIAL_HUB_SERVER_TOKEN_FILE` 挂载文件，或直接放进 `<data-dir>/token`；
  后者是默认生成位置（0600）。
- 7000 端口同时响应 HTTP：`http://<hub>:7000/info`（自描述，`?format=html` 可读页）和
  `/health`。连接首字节是 `GET` / `HEAD` 时按 HTTP 处理，其余仍走二进制 SH 帧。
  页面显示地址用 `SERIAL_HUB_SERVER_PUBLIC_URL` 覆盖（容器里不要用 hostname）。

n100 之类的现成 compose 见 [docker/docker-compose.n100.yml](../docker/docker-compose.n100.yml)。
完整参数见 [x86-hub-server.md](x86-hub-server.md)。

## systemd

`docs/deploy/` 提供单元和 env 样例：

```bash
sudo cp docs/deploy/serial-hub-server.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now serial-hub-server
sudo cat /var/lib/serial-hub-server/token
```

运行用户加入 `dialout`，数据目录和 token 文件权限按现场收紧。

## Harbor / 私有镜像

镜像可以推到自建 Harbor：

```bash
docker build -f docker/serial-hub-mcp.Dockerfile \
  -t harbor.example.com/ipcs/serial-hub-mcp:0.3.4 .
docker push harbor.example.com/ipcs/serial-hub-mcp:0.3.4
```

Harbor 是私有的，没有公开 pulls badge；README 里不要放会 404 的 npm/Docker 动态徽章。
`latest` 是否维护由发布流程决定，部署时建议固定版本 tag。

## 升级与回滚

MCP 的连接、capture、读游标都在进程内存里，替换容器会让当前会话断开；日志和游标在 `/data`
里，重开后可以续上（capture 过期则新建）。

```bash
# 升级
docker rm -f serial-hub-mcp
docker run -d ... harbor.example.com/ipcs/serial-hub-mcp:0.3.4

# 回滚：把镜像 tag 换回 0.3.1
```

升级前建议：

1. `GET /health`、`GET /info` 记录当前版本。
2. 确认没有正在跑的长任务（`receive` / 长 `dump`）。
3. 保留上一版镜像 tag，必要时直接回滚。
4. 升级后跑一次 `service_info` 和 `list_ports` 冒烟。

## 网络与安全

- 远端链路和 HTTP 都是明文；跨公网请走 VPN 或 SSH 隧道。
- 不要把 7000（hub）和 8787（MCP）直接暴露到公网。
- hub 的 token 在 `<data-dir>/token`（0600）或 `SERIAL_HUB_SERVER_TOKEN_FILE`；MCP 的 token 在
  `mcp.env` / 容器环境 / `SERIAL_HUB_MCP_HTTP_TOKEN_FILE` 里。
- `remotes.json` 推荐 `token_env`，不要提交到 git。
- 用文件挂载 secret 时，文件权限至少 `0600`；缺失或为空时进程会拒绝启动。
