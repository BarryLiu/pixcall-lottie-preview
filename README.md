# Pixcall Lottie Preview

Lottie（`.json` / `.lottie` / `.lot`）动效文件预览插件，适用于 Pixcall `0.9.7+`。

## 功能特性

- **多格式支持**：支持标准 Lottie `.json` / `.lot` 以及 dotLottie `.lottie`（v1 / v2 压缩包、内嵌图片、多动画切换）
- **完整播放控制**：播放/暂停（`Space`）、上一帧/下一帧（`Shift+←` / `Shift+→`）、时间轴拖拽、倍速切换（0.25x–2x）、循环/往返/单次模式
- **画布与检视**：支持透明网格/浅色/深色/纯黑背景切换、滚轮缩放、拖拽平移、适应窗口/100% 切换，显示分辨率、帧率、时长与图层数
- **一键设为封面**：调用 Pixcall SDK `customizeThumb` 将当前渲染帧写入条目缩略图
- **智能兼容普通 JSON**：非 Lottie 结构的 `.json` 文件会自动回退为格式化 JSON 预览并提示，不会报错
- **原生体验**：自动跟随 Pixcall 深色/浅色主题与语言（中文/繁体/英文），支持右键调用宿主默认菜单

## 安装与使用

### 方式一：加载构建产物（推荐，无需常驻开发服务器）

```bash
npm install
npm run build
```

打开 Pixcall 客户端 -> `偏好设置` -> `插件` -> 底部点击 **「加载插件文件夹」**（或直接拖入），选择本项目构建后的 `dist/` 目录即可。

### 方式二：本地开发调试

```bash
npm install
npm run dev
```

保持开发服务器运行（`http://127.0.0.1:5173`），在 Pixcall `偏好设置 > 插件` 中加载本项目根目录（包含 `manifest.dev.json`）。

## 测试

```bash
npm test
```
