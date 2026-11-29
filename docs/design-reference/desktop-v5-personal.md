# 知我桌面视觉修订

视觉基准为用户提供的 `zhiwo-ui-v5-personal.html`。真实 Electron 使用隔离资料库生成对照，示例数据只来自测试脚本。

| 位置 | 修正 | 真正执行的操作 |
| --- | --- | --- |
| 品牌 | 原稿完整的 EB Garamond Italic 路径和 96 × 32 CSS，颜色继承主题 | 内联 SVG，无需加载额外字体，保留原生窗口图标 |
| 个人空间 | 底栏可点击、高亮、键盘焦点和当前空间标识 | 打开全部记忆、清空旧筛选、用 `queryMemories` 查询 personal |
| 数据来源 | 紧凑横向导入、已收录来源列表、按需抽屉 | 沿用导入预览门禁、后台导入、回填、监视、内化、隐私开关和静态导出 |
| 全局 | 同步侧栏留白、快捷键文字、对话边距、弹窗尺寸和轻量列表 | 继续使用既有 app-api、原生桥接、权限与治理流程 |

EB Garamond 字形源自 Georg Duffner，SIL OFL 1.1。附带原项目许可与版权声明。随客户端分发的是用户参考稿中的矢量字标，未引入 EB Garamond 字体包。 [EB Garamond COPYING](https://github.com/georgd/EB-Garamond/blob/master/COPYING)

在仓库根目录执行 `npm run typecheck` 和 `npm run build`。使用 `npm run test:visual -w @zhiwo/desktop -- <输出目录> <最新HTML> packaged <缩放倍率>` 对便携包执行回归，`ZHIWO_ELECTRON_EXE` 指向打包后的程序。截图矩阵用 Electron 的设备缩放参数覆盖 1、1.25 和 1.5，操作系统显示设置无需改动。每组为 760、1000 和 1440 CSS px 的浅色及深色配对截图。
