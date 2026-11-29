# 知我 V4 桌面交付

参考基准为用户给出的 `zhiwo-ui-v4-fixed.html`。产品基线为 `3ac803d` 的桌面规划和客户端文档。HTML 的示意数字、授权状态和模拟操作没有接入生产界面。正式桌面客户端加载编译后的 React renderer，使用现有 Electron preload 和 app-api。

## 功能、接口、界面和测试

| 功能 | 真实后端 | 界面 | 验证 |
| --- | --- | --- | --- |
| 新对话、历史、流式与停止 | `listAppChats` / `getAppChat` / 流式 IPC / 模型请求 AbortSignal | 首页输入框、侧边最近对话，按 Ctrl/⌘ + N 开新对话 | Electron 覆盖离线写入和新对话。流式使用本机合成 SSE |
| 记忆引用、写入、撤销、假设、无痕 | `compileSessionOrPack` / `recall` / `createMemory` / `forgetMemory` / `actGovernance` | 真实记录回执入口、版本详情抽屉与行内卡片，无痕不会读取或写入记忆 | 离线写入、无痕、引用权限与取消行为有回归覆盖 |
| 工作集草案、六类治理、冲突与重复、索引巡检 | `getGovernance` / `actGovernance` / `previewBatchForget` / `runBatchForget` | 待办与维护保留已有真实操作与键盘审核 | app-api 临时库覆盖，界面有 Electron 截图 |
| 队列失败、读取回执、活动与安全审计 | `getObservability` / `retryFailedCaptures` / `remediateReceipt` / `exportObservabilityLogs` | 运行与审计 | app-api 临时库覆盖。逐条过滤原因依赖现有回执字段，未新增历史回填 |
| 日期、空间、画像、场合、实体、风格、技能、日记、置顶 | `queryMemories` / `getPortrait` / `saveDoc` / 实体与风格接口 / `pinMemory` | 记忆的画像、时间流、日记与过滤器，Ctrl/⌘ + K 可跳转真实记录 | 搜索实际读取临时库，app-api 覆盖历史、编辑、实体、技能 |
| 详情、来源、修订、主题时间线与恢复 | `getMemoryDetail` / `updateMemory` / `undoMemory` / `forgetMemory` | 保留详情抽屉、原话和版本操作；现有时间线是详情中的关联记录 | app-api 覆盖版本和恢复 |
| 七类 Agent、分通道接入、断开、Diff、权限矩阵、上下文 | `getAgentsOverview` / `previewAgentConnect` / `applyAgentConnect` / `disconnectAgent` / `updateAgentPolicy` / `previewAgentContext` | 连接页的本机工具列表与详情。首页引导先进入连接页查预览 | app-api 临时目录覆盖通道和权限；未改写实机的第三方客户端配置 |
| Connector、隧道、OAuth、专属 Token、同步 | 现有 `getConnectorOverview` / `configureTunnel` / `resolveConnectorAuth` / `runVaultSync` | 保留连接与同步流程；新 Token 由主进程直接写入系统剪贴板 | 真实远端、隧道与 OAuth 实机未验 |
| 导入、回填、监视、来源隔离、预算与导出 | 现有 Chat / Markdown / 文档导入、回填、监视、归纳、来源与导出接口 | 数据来源支持拖入或选择文件，必须完成当前文件的预览再确认导入；对话快捷入口打开该分段 | app-api 覆盖导入、监视和来源隐私；便携 EXE 验证以真实文件填充预览 |
| 模型、资料库、桌面行为、主题、字体 | `getSettings` / `saveModelSettings` / `testModelConnection` / `switchVaultRoot`；外观保存在 Chromium 本地偏好 | 全页设置、四分段、首次创建或选择资料库 | Electron 创建、模型隔离、主题、离线字体与窗口缩放 |

## 视觉与许可

- 浅深色变量、线性导航轮廓以及窗口尺寸规则来自用户确认的设计参考。仓库当前与可见 Git 历史未找到正式品牌图标，因此采用纯文字 zhiwo 知我。
- Inter、Lora、JetBrains Mono 只打包常用 Latin 可变字重。Noto Sans SC、Noto Serif SC 打包 Fontsource 的 Unicode 范围子集，按字符加载，以便处理任意记忆中的中文字符。字体均使用本地 WOFF2，并附 SIL Open Font License 1.1 正文和版权声明，构建输出在 `dist/renderer/licenses`。
- Open Claude UI 的 MIT 仓库用于了解 IME、输入与滚动行为；本文实现未引入该项目代码、品牌或素材。[Open Claude UI](https://github.com/Caho1/open-claude-ui)

## 验证边界

- Windows、Electron 45.5.0、系统缩放 150%。端到端运行了实际便携 EXE，覆盖 1106 和 766 CSS px 两个窗口宽度、浅深色、首次建库与个人资料、离线写入和修改、全局搜索、无痕、合成流式取消、五页导航及真实导入预览。
- 类型检查、构建通过，架构和 app-api 定向测试 51 项通过。全量 Windows 回归测得 555 通过、13 失败、1 跳过；同版本上游基线为 552 通过、13 失败、1 跳过，两次失败用例名称完全相同。
- 150% 缩放、766 CSS px 窗口的一秒空闲帧采样中位 5.6 ms、P95 5.7 ms。该采样不代表复杂动画、长列表或持续流式场景的性能。

- Windows 有真实 Electron 和便携目录验证。macOS 与 Linux 本机、安装包签名没有实测。
- 第三方 Agent 接入、实时云同步和公网 OAuth 未在真实账号上端到端运行。资料库和连接用例使用本机临时目录与合成数据。
- 本次以已有工程能力为基础。逐客户端公网向导仍待完善；相应真实操作目前可从记忆或连接页面完成。60 FPS 是目标，未作跨硬件承诺。
