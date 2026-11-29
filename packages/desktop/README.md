# @zhiwo/desktop

知我 Zhiwo 桌面客户端（Electron ≥ 35 + React + Vite）。

## 目录结构

- `src/main/`：Electron 主进程——单实例、自定义协议 `zhiwo-app://`、严格沙箱窗口（`contextIsolation + sandbox`）、托盘常驻、IPC 桥接、本地 HTTP MCP 服务、`Tailscale / Cloudflare` 隧道托管、`.zhiwo/` 文件变更实时监听、内置 `cli` 包装与 `~/.local/bin/zhiwo` 安装器。
- `src/preload/index.cts`：`contextBridge` 白名单脚本（编译输出为 CJS `.cjs`）。
- `src/worker/job-worker.ts`：Electron `utilityProcess` 后台工作进程，承担批量导入、回填、抽取归纳、补建向量、全库重建索引与增量同步。
- `src/renderer/`：React + TypeScript 工作台。对话为首页，后台状态集中在治理与观测；记忆、连接和设置分别有独立页面。
- `electron-builder.yml`：macOS 打包配置（含 `packages/cli/dist`、`packages/dsh-plugin/dist`、`sqlite-vec` 的 `asarUnpack` 清单）。

## 运行

在仓库根目录执行 `npm ci`、`npm run build`，然后运行 `npx electron packages/desktop`。
Windows 便携目录可通过 `npm run pack:windows -w @zhiwo/desktop -- <新目录>` 生成。保留整个目录并双击其中的 `Zhiwo.exe`。
首次启动可选择已有资料库或创建新库。

## 验证

安装 Playwright Chromium 后，可用 `npm run test:visual -w @zhiwo/desktop -- <截图目录> <本地参考HTML>` 运行隔离资料库的 Electron 测试并生成对照截图。参考 HTML 参数可省略。
如需验证解包后的 Windows 发行物，设置 `ZHIWO_ELECTRON_EXE` 为该 EXE 的绝对路径，并在参考文件参数后追加 `packaged`。
详见 [V4 界面与接口追踪矩阵](../../docs/design-reference/desktop-v4-delivery.md)。
