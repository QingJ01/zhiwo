# @zhiwo/desktop

知我 Zhiwo 桌面客户端（Electron 43.8.13、React、Vite）。Electron 内置 Node 24.22.3，macOS 需要 Monterey 12 或更高版本。

## 目录结构

- `src/main/`：Electron 主进程——单实例、自定义协议 `zhiwo-app://`、严格沙箱窗口（`contextIsolation + sandbox`）、托盘常驻、IPC 桥接、本地 HTTP MCP 服务、`Tailscale / Cloudflare` 隧道托管、`.zhiwo/` 文件变更实时监听、内置 `cli` 包装与 `~/.local/bin/zhiwo` 安装器。
- `src/preload/index.cts`：`contextBridge` 白名单脚本（编译输出为 CJS `.cjs`）。
- `src/worker/job-worker.ts`：Electron `utilityProcess` 后台工作进程，承担批量导入、回填、抽取归纳、补建向量、全库重建索引与增量同步。
- `src/renderer/`：React + TypeScript 工作台界面（默认首页 `💬 对话`、`🧭 治理与观测`、`🧠 记忆`、`🔌 连接`、左下角心跳胶囊与 `⚙️ 设置`）。
- `electron-builder.yml`：桌面发行配置。CLI 和应用依赖随 ASAR 打包，Electron 的自动解包规则把 `sqlite-vec` 原生库放在磁盘上。

在仓库根目录运行 `npm run build` 后，可用 `npm exec --workspace @zhiwo/desktop -- electron-builder --dir --config electron-builder.yml` 生成当地平台的应用目录。用 `npm run pi-runtime:verify -- --asar /path/to/app.asar` 核对成品中的 Pi 运行层、许可证和模块树。
