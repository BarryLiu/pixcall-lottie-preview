<div align="center">
  <img src="./icons/icon.png" alt="Pixcall Lottie Preview" width="84" height="84" />
  <h1>Pixcall Lottie Preview</h1>
  <p>Pixcall 素材管理工具的 Lottie（<code>.json</code> / <code>.lottie</code> / <code>.lot</code>）动效预览、封面生成与动态 GIF 导出插件</p>

  <p>
    <a href="https://github.com/BarryLiu/pixcall-lottie-preview/stargazers">
      <img src="https://img.shields.io/github/stars/BarryLiu/pixcall-lottie-preview?style=flat-square&color=00b894" alt="GitHub Stars" />
    </a>
    <a href="https://github.com/BarryLiu/pixcall-lottie-preview/network/members">
      <img src="https://img.shields.io/github/forks/BarryLiu/pixcall-lottie-preview?style=flat-square&color=0984e3" alt="GitHub Forks" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/github/license/BarryLiu/pixcall-lottie-preview?style=flat-square&color=6c5ce7" alt="License" />
    </a>
    <img src="https://img.shields.io/badge/Pixcall-%E2%89%A5%200.9.7-10d4a8?style=flat-square" alt="Pixcall >= 0.9.7" />
    <img src="https://img.shields.io/badge/TypeScript-Vite-3178c6?style=flat-square" alt="TypeScript + Vite" />
  </p>
</div>

---

## 效果预览

### 详情页动效播放与控制

![详情页动效播放演示](./docs/images/viewer-demo.gif)

### 详情页「JSON 原文」分栏查看

![详情页 JSON 原文分栏](./docs/images/viewer-json-drawer.png)

### 右侧检查器实时动效 & 批量封面/GIF 工具

<table>
  <tr>
    <td align="center" width="38%">
      <img src="./docs/images/inspector-preview.png" alt="右侧检查器动效预览" width="240" /><br />
      <sub>单击选中即可在右侧「Lottie 动效预览」动态循环 / 切静态图</sub>
    </td>
    <td align="center" width="62%">
      <img src="./docs/images/batch-tool.png" alt="Lottie 封面与 GIF 动图工具" width="480" /><br />
      <sub>右键「Lottie 封面与 GIF 动图工具」批量生成封面或导出动态 GIF</sub>
    </td>
  </tr>
</table>

---

## 核心特性

- **多格式离线解析**：原生支持标准 Lottie `.json` / `.lot` 以及 dotLottie `.lottie`（自动解压 v1/v2 归档、内联内嵌图片资源、支持多动画下拉切换），100% 本地离线运行。
- **详情页完整预览**：播放/暂停、时间轴拖拽、逐帧步进、0.25x–2x 倍速、循环/往返/单次模式、透明网格/浅色/深色/纯黑背景切换、滚轮缩放与画布拖拽、分辨率/帧率/时长/图层数展示。
- **JSON 原文分栏查看**：详情页右上角一键滑出「JSON 原文」抽屉，支持格式化 / 原始文本切换、一键复制、大文件防卡顿按需展开，无需切回文本编辑器。
- **右侧检查器即时播放**：列表里单击选中任意 Lottie，右侧「文件信息」下方直接循环播放，支持「动态 / 静态」持久化开关、背景切换与一键导出 GIF。
- **自动与批量列表封面**：
  - 首次打开预览或右侧检查器选中时自动截取代表帧回写 Pixcall 列表封面（自动避开透明空白帧）；
  - 详情页可随时点击「设为封面」将当前帧覆盖为缩略图；
  - 右键「Lottie 封面与 GIF 动图工具」支持一键批量生成选中项或全库所有 Lottie 的列表封面。
- **高阶功能：导出动态 GIF**：纯前端编码透明/纯色循环 GIF（可自定义帧率 15/20/30fps 与尺寸），导出时弹出系统原生文件夹选择框并**默认定位到源文件同级目录**，支持自选保存目录或新建子文件夹；导入 Pixcall 资料库目录后即可借助原生能力在网格中循环播放。
- **智能兼容普通 JSON**：非 Lottie 结构的 `.json` 文件（如 `package.json`、`manifest.json`）在详情页自动回退为格式化 JSON 展示，在检查器自动折叠提示，在批量处理时自动跳过。
- **原生宿主体验**：自动跟随 Pixcall 深色/浅色主题与简体中文 / 繁体中文 / English 界面语言，支持右键呼出宿主默认菜单。

---

## 安装说明

### 环境要求

- **Pixcall**：`0.9.7` 及以上版本
- **Node.js**：`22+`（建议 `24.11+`）

### 方式一：构建并加载生产包（推荐，无需常驻开发服务器）

```bash
git clone git@github.com:BarryLiu/pixcall-lottie-preview.git
cd pixcall-lottie-preview
npm install
npm run build
```

1. 打开 Pixcall 客户端 -> 顶部菜单 `Pixcall` -> **`偏好设置`**（快捷键 `⌘ ,`）-> **`插件`**；
2. 滚动到页面底部找到 **「加载插件文件夹」**，选择（或直接拖入）本项目构建生成的 **`dist/`** 目录；
3. 重启 Pixcall 即可生效。

> **关于 `.json` 与官方「文本编辑器」的冲突说明**：由于官方「文本编辑器」也绑定了 `.json`，首次双击打开 `.json` 文件时可在弹窗中选择 **「Lottie 预览」** 并设为默认，或在 `偏好设置 > 插件` 中按需停用「文本编辑器」。

### 方式二：本地开发调试模式

```bash
npm install
npm run dev
```

保持本地开发服务运行（默认监听 `http://127.0.0.1:5173`），在 Pixcall `偏好设置 > 插件` 中通过「加载插件文件夹」选择本项目**根目录**（包含 `manifest.dev.json`）即可实时调试。

---

## 使用说明

### 1. 详情页预览与快捷键

双击或按空格打开任意 `.json` / `.lottie` / `.lot` 文件：

| 快捷键 / 操作 | 功能说明 |
| --- | --- |
| `Space` | 播放 / 暂停 |
| `Shift + ←` | 上一帧 |
| `Shift + →` | 下一帧 |
| 滚轮 / 拖拽画布 | 缩放 / 平移预览画布 |
| 右上角「JSON 原文」 | 打开/收起右侧 JSON 源码分栏（支持格式化、原始文本、复制） |
| 右上角「设为封面」 | 将当前暂停/播放的画面帧设为 Pixcall 列表封面 |
| 右上角「导出 GIF」 | 弹出文件夹选择框（默认定位到同级目录）并导出循环动态 GIF |

### 2. 右侧检查器即时预览

在 Pixcall 文件列表中**单击选中**任意 Lottie 文件，右侧「文件信息」下方会自动加载 **「Lottie 动效预览」**：
- 点击顶部 **「动态 / 静态」** 可随时切换循环播放或固定静态帧（偏好会自动记住）；
- 点击画布区域可临时暂停/继续；
- 点击右上角 **「GIF」** 可快速选择目录导出当前动效的 GIF。

### 3. 批量生成封面与批量导出 GIF（高阶）

在 Pixcall 列表中选中文件（或按 `⌘A` 全选）-> 右键选择 **「Lottie 封面与 GIF 动图工具」**：
- **「生成静态封面」标签页**：可选择截取帧位置（开头 10% / 中间 45% / 靠后 75%）与背景（透明 / 浅色 / 深色），一键生成选中项或扫描全库全部 Lottie 的静态封面。
- **「导出动态 GIF（高阶）」标签页**：可设置帧率、最大尺寸与背景，点击「批量导出选中项 GIF」后会弹出文件夹选择器（默认填充首个文件的同级目录），确认目录后自动批量导出。

---

## 开发与测试

```bash
# 运行单元测试（Lottie 解析、普通 JSON 回退、dotLottie v1/v2 内嵌图解析）
npm test

# TypeScript 类型检查
npm run typecheck

# 生产构建（输出到 dist/）
npm run build
```

### 项目结构

```text
pixcall-lottie-preview/
├── docs/images/          # README 展示截图与演示 GIF
├── icons/                # 插件图标与右键菜单 1x/2x 明暗图标
├── l10n/                 # 多语言文案 (zh-CN / zh-TW / en)
├── src/
│   ├── main.ts           # 详情页预览器 + JSON 原文抽屉
│   ├── inspector.ts      # 右侧检查器实时动效预览
│   ├── batch.ts          # 批量封面与高阶 GIF 导出窗口
│   ├── lottieParser.ts   # .json / .lot / .lottie (v1 & v2) 解析器
│   ├── thumbnail.ts      # 离屏 Canvas + SVG 兜底封面渲染器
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
