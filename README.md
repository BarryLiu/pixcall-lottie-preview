<div align="center">
  <img src="./icons/icon.png" alt="Pixcall Lottie & Rive Preview" width="84" height="84" />
  <h1>Pixcall Lottie &amp; Rive Preview</h1>
  <p>Pixcall 素材管理工具的 <strong>Lottie</strong>（<code>.json</code> / <code>.lottie</code> / <code>.lot</code>）与 <strong>Rive</strong>（<code>.riv</code>）全离线动效预览、状态机交互、右侧检查器播放、列表封面生成与动态 GIF 导出插件</p>

  <p>
    <a href="https://github.com/BarryLiu/pixcall-lottie-rive-preview/releases">
      <img src="https://img.shields.io/github/v/release/BarryLiu/pixcall-lottie-rive-preview?style=flat-square&color=00b894&label=Release" alt="Latest Release" />
    </a>
    <a href="https://github.com/BarryLiu/pixcall-lottie-rive-preview/stargazers">
      <img src="https://img.shields.io/github/stars/BarryLiu/pixcall-lottie-rive-preview?style=flat-square&color=f59e0b" alt="GitHub Stars" />
    </a>
    <a href="https://github.com/BarryLiu/pixcall-lottie-rive-preview/network/members">
      <img src="https://img.shields.io/github/forks/BarryLiu/pixcall-lottie-rive-preview?style=flat-square&color=0984e3" alt="GitHub Forks" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/BarryLiu/pixcall-lottie-rive-preview?style=flat-square&color=6c5ce7" alt="License" />
    </a>
    <img src="https://img.shields.io/badge/Pixcall-%E2%89%A5%200.9.7-10d4a8?style=flat-square" alt="Pixcall >= 0.9.7" />
  </p>
</div>

---

## 支持的资源格式一览

| 格式 | 扩展名 | 详情页预览 | 右侧检查器动效 | 自动 / 批量列表封面 | 高阶导出动态 GIF | 专属侧栏面板 |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| **Lottie JSON** | `.json` / `.lot` | 支持 | 支持 | 支持 | 支持 | JSON 原文分栏（格式化 / 原始文本 / 复制） |
| **dotLottie** | `.lottie`（v1 & v2） | 支持 | 支持 | 支持 | 支持 | 多动画切换 + 内嵌图片内联 + JSON 原文 |
| **Rive 动效** | `.riv` | 支持 | 支持 | 支持 | 支持 | 画板/轨道切换 + 状态机实时交互（Trigger / Boolean / Number） |

> **100% 本地离线运行**：内置 `lottie-web`、`fflate` 与 Rive 官方 WASM 运行时（`@rive-app/canvas`），且 Rive WASM **按需动态加载**——打开 Lottie 时零 WASM 加载开销，无需连接任何外部 CDN。

---

## 效果预览

> 下方红框标注区域均为本插件在 Pixcall 中的实际呈现效果。

### 1. 主界面列表封面 + 右侧检查器实时动效

![主界面与右侧检查器效果](./docs/images/overview-inspector.png)

### 2. Rive（`.riv`）详情页预览与状态机实时交互

![Rive 详情页与状态机交互](./docs/images/rive-viewer.png)

### 3. Lottie 详情页动效播放演示（GIF）

![详情页动效播放演示](./docs/images/viewer-demo.gif)

### 4. Lottie 详情页「JSON 原文」分栏查看与一键复制

![详情页 JSON 原文分栏](./docs/images/viewer-json-drawer.png)

### 5. 右键「Lottie / Rive 封面与 GIF 动图工具」（批量补全封面 + 高阶动态 GIF 导出）

![批量封面与动态 GIF 导出工具](./docs/images/batch-tool.png)

---

## 核心特性

- **Lottie + Rive 双引擎全离线支持**：
  - Lottie：支持 `.json`、`.lot` 与 dotLottie `.lottie`（自动解压 v1/v2 归档、内联内嵌图片、支持多动画下拉切换）；
  - Rive：支持 `.riv` 二进制格式，自动识别 Artboard（画板）、Animation（时间轴动画）与 State Machine（状态机），支持画布直接悬停/点击交互以及侧栏实时调试 `Trigger` / `Boolean` / `Number` 输入项。
- **详情页完整控制**：播放/暂停（`Space`）、Lottie 逐帧步进（`Shift+←/→`）、时间轴拖拽、0.25x–2x 倍速、循环/往返/单次模式、Rive 重置与轨道切换、透明网格/浅色/深色/纯黑背景切换、滚轮缩放与画布拖拽。
- **右侧抽屉按格式适配**：
  - 打开 **Lottie** 时：右上角一键滑出 **「JSON 原文」** 抽屉，支持格式化 / 原始文本切换、一键复制、大文件按需展开；
  - 打开 **Rive** 时：右上角提供 **「状态机交互」** 抽屉（检测到输入项时自动展开），可交互调试状态机参数并一键切换轨道。
- **右侧检查器即时播放**：列表里单击选中任意 Lottie 或 Rive，右侧「文件信息」下方直接循环播放，支持 **「动态 / 静态」** 持久化开关、背景切换与快捷导出 GIF。
- **高速自动与批量列表封面**：
  - 首次打开预览或右侧检查器选中时自动截取清晰画面回写 Pixcall 列表封面（自动避开透明空白帧）；
  - 详情页可随时点击 **「设为封面」** 将当前画面覆盖为列表缩略图；
  - 右键 **「Lottie / Rive 封面与 GIF 动图工具」** 支持批量更新选中项或全库所有 Lottie / Rive 封面，默认勾选 **「跳过已有封面（仅补全缺失）」**，数百上千个文件可快速断点续跑、不卡顿。
- **高阶功能：导出动态 GIF**：纯前端编码透明/纯色循环 GIF（可选 15/20/30fps 与 240/360/480px），导出时弹出系统原生文件夹选择框并**默认定位到源文件同级目录**，支持自选保存目录或新建子文件夹；导入 Pixcall 资料库目录后即可借助原生能力在网格中循环播放。
- **智能兼容普通 JSON**：非 Lottie 结构的 `.json` 文件（如 `package.json`、`manifest.json`）在详情页自动回退为格式化 JSON 展示，在检查器自动折叠提示，在批量处理时自动跳过。
- **原生宿主体验**：自动跟随 Pixcall 深色/浅色主题与简体中文 / 繁体中文 / English 界面语言，支持右键呼出宿主默认菜单。

---

## 安装说明

> 要求 **Pixcall `0.9.7` 及以上版本**。

### 方式一：下载插件压缩包安装（推荐，无需 Node.js 环境）

1. 前往本仓库 [Releases 页面](https://github.com/BarryLiu/pixcall-lottie-rive-preview/releases)，下载最新版本的 **`pixcall-lottie-rive-preview-vX.X.X.zip`**；
2. 将压缩包解压到一个固定目录（例如 `~/PixcallPlugins/pixcall-lottie-rive-preview`，解压后的目录内应直接包含 `manifest.json`、`index.html`、`inspector.html`、`batch.html` 等文件，**请勿移动或删除该目录**）；
3. 打开 Pixcall 客户端 -> 顶部菜单 `Pixcall` -> **`偏好设置`**（快捷键 `⌘ ,`）-> **`插件`**；
4. 滚动到插件页底部，在 **「加载插件文件夹」** 区域选择（或直接拖入）第 2 步解压出来的插件文件夹；
5. 重启 Pixcall，确认插件列表中 **「Lottie & Rive 预览」** 已启用即可使用。

> **关于 `.json` 与官方「文本编辑器」的提示**：`.riv` 与 `.lottie` 装好即可直接默认打开；由于官方「文本编辑器」也绑定了 `.json`，首次双击打开 `.json` 文件时可在弹窗中选择 **「Lottie & Rive 预览」** 并设为默认，或在 `偏好设置 > 插件` 中按需关闭「文本编辑器」。

### 方式二：从源码自行构建安装

适合希望修改代码或自行打包的用户（需要 Node.js `22+`，建议 `24.11+`）：

```bash
git clone git@github.com:BarryLiu/pixcall-lottie-rive-preview.git
cd pixcall-lottie-rive-preview
npm install
npm run build
```

构建完成后，按方式一的步骤在 Pixcall `偏好设置 > 插件` 的「加载插件文件夹」中选择生成的 **`dist/`** 目录并重启 Pixcall。如需打成可分发的插件压缩包，可执行：

```bash
npm run package:zip
# 产物输出至 release/pixcall-lottie-rive-preview-vX.X.X.zip
```

### 方式三：本地开发调试模式

```bash
npm install
npm run dev
```

保持开发服务运行（默认监听 `http://127.0.0.1:5173`），在 Pixcall `偏好设置 > 插件` 中通过「加载插件文件夹」选择本项目**根目录**（包含 `manifest.dev.json`）即可热更新调试。

---

## 使用说明

### 1. 详情页预览与快捷键

双击或按空格打开任意 `.json` / `.lottie` / `.lot` / `.riv` 文件：

| 快捷键 / 操作 | 适用格式 | 功能说明 |
| --- | --- | --- |
| `Space` | Lottie / Rive | 播放 / 暂停 |
| `Shift + ←` / `Shift + →` | Lottie | 上一帧 / 下一帧 |
| 滚轮 / 拖拽画布 | Lottie / Rive | 缩放 / 平移（Rive 画布支持直接鼠标交互） |
| 右上角「JSON 原文」 | Lottie | 打开/收起右侧 JSON 源码分栏（格式化 / 原始文本 / 复制） |
| 右上角「状态机交互」 | Rive | 打开/收起 Rive 画板、轨道切换与状态机输入控制面板 |
| 右上角「设为封面」 | Lottie / Rive | 将当前画面帧设为 Pixcall 列表封面 |
| 右上角「导出 GIF」 | Lottie / Rive | 打开文件夹选择框（默认填充同级目录），自选路径导出动态 GIF |

### 2. 右侧检查器即时预览

在 Pixcall 列表中**单击选中**任意 Lottie 或 Rive 文件，右侧「文件信息」下方会自动加载 **「Lottie / Rive 动效预览」**：
- 点击顶部 **「动态 / 静态」** 可随时切换循环播放或静态暂停（偏好会自动记住）；
- 点击画布区域可临时暂停/继续；
- 点击右上角 **「GIF」** 可直接选择目录导出当前动效的动态 GIF；
- 首次选中尚未生成封面的文件时，自动补全其列表静态封面。

### 3. 批量生成封面与批量导出 GIF（高阶）

在 Pixcall 列表中选中文件（或任意选中一项后扫描全库）-> 右键选择 **「Lottie / Rive 封面与 GIF 动图工具」**：
- **「生成静态封面」标签页**：
  - 默认勾选 **「跳过已有封面（仅补全缺失）」**，支持随时点击 **「停止」**，几百上千个 Lottie / Rive 也能高效完成；
  - 可选 Lottie 截取帧位置与背景（透明 / 浅色 / 深色），一键生成选中项或扫描全库。
- **「导出动态 GIF（高阶）」标签页**：
  - 可设置帧率（15/20/30fps）、最大尺寸（240/360/480px）与背景；
  - 点击「批量导出选中项 GIF」后会弹出系统文件夹选择器（默认填充首个文件的同级目录），由你决定保存位置。

---

## 开发与测试

```bash
# 运行单元测试（Lottie 解析、普通 JSON 回退、dotLottie v1/v2、Rive 二进制头识别）
npm test

# TypeScript 类型检查
npm run typecheck

# 生产构建（输出到 dist/）
npm run build

# 打包发布用插件压缩包（输出到 release/）
npm run package:zip
```

### 项目结构

```text
pixcall-lottie-rive-preview/
├── docs/images/          # README 全景标注截图与演示 GIF
├── icons/                # 插件图标与右键菜单 1x/2x 明暗图标
├── l10n/                 # 多语言文案 (zh-CN / zh-TW / en)
├── src/
│   ├── main.ts           # 详情页预览器（Lottie + JSON 原文 / Rive + 状态机交互）
│   ├── inspector.ts      # 右侧检查器实时动效预览（Lottie + Rive）
│   ├── batch.ts          # 批量封面补全与高阶 GIF 导出窗口
│   ├── lottieParser.ts   # .json / .lot / .lottie (v1 & v2) 解析与 .riv 检测
│   ├── riveRuntime.ts    # 按需加载的离线 Rive 运行时、封面渲染与 GIF 导出
│   ├── thumbnail.ts      # Lottie 离屏 Canvas + SVG 兜底封面渲染器
│   ├── gifExporter.ts    # 纯前端 GIF 编码与导出目录选择封装
│   └── i18n.ts           # 界面多语言
├── tests/                # Node 内置单元测试
├── index.html            # 详情页入口
├── inspector.html        # 检查器入口
├── batch.html            # 批量工具窗口入口
├── manifest.json         # 生产插件清单
├── manifest.dev.json     # 开发插件清单
├── vite.config.mjs       # 多入口构建与资源复制配置
└── LICENSE               # MIT License
```

---

## License

本项目基于 [MIT License](./LICENSE) 开源。
