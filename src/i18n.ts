export interface UiStrings {
  loading: string
  loadError: string
  notLottieTitle: string
  notLottieDesc: string
  play: string
  pause: string
  prevFrame: string
  nextFrame: string
  loopModeLoop: string
  loopModeBounce: string
  loopModeOnce: string
  speed: string
  background: string
  bgChecker: string
  bgLight: string
  bgDark: string
  bgBlack: string
  zoomFit: string
  zoomReset: string
  setThumb: string
  settingThumb: string
  thumbSaved: string
  thumbFailed: string
  exportGif: string
  exportingGif: string
  gifSavedToLib: string
  gifDownloaded: string
  gifFailed: string
  viewJson: string
  jsonTitle: string
  jsonPretty: string
  jsonRaw: string
  copyJson: string
  jsonCopied: string
  copyFailed: string
  showFullJson: string
  close: string
  animationLabel: string
  artboardLabel: string
  trackLabel: string
  rivePanel: string
  rivePanelTitle: string
  riveInputsTitle: string
  riveNoInputs: string
  riveTriggerBtn: string
  riveReset: string
  riveStateMachineTag: string
  riveAnimationTag: string
  framesUnit: string
  layersUnit: string
  standaloneTitle: string
  standaloneHint: string
  pickFile: string
}

const ZH_CN: UiStrings = {
  loading: '正在加载 Lottie 动效…',
  loadError: '无法加载该文件',
  notLottieTitle: '该 JSON 文件不是 Lottie 动效',
  notLottieDesc: '未检测到有效的 Lottie 动效结构（v / fr / ip / op / layers）。如需编辑文本内容，可切换到「文本编辑器」查看。',
  play: '播放 (Space)',
  pause: '暂停 (Space)',
  prevFrame: '上一帧 (Shift+←)',
  nextFrame: '下一帧 (Shift+→)',
  loopModeLoop: '循环播放',
  loopModeBounce: '往返播放',
  loopModeOnce: '单次播放',
  speed: '倍速',
  background: '背景',
  bgChecker: '透明网格',
  bgLight: '浅色',
  bgDark: '深色',
  bgBlack: '纯黑',
  zoomFit: '适应窗口',
  zoomReset: '原始尺寸 (100%)',
  setThumb: '设为封面',
  settingThumb: '保存中…',
  thumbSaved: '已更新封面',
  thumbFailed: '更新封面失败',
  exportGif: '导出 GIF',
  exportingGif: '导出中…',
  gifSavedToLib: '已导出动态 GIF 到所选文件夹',
  gifDownloaded: '已下载动态 GIF',
  gifFailed: '导出 GIF 失败',
  viewJson: 'JSON 原文',
  jsonTitle: 'JSON 原文',
  jsonPretty: '格式化',
  jsonRaw: '原始文本',
  copyJson: '复制',
  jsonCopied: '已复制 JSON 原文',
  copyFailed: '复制失败',
  showFullJson: '显示完整内容',
  close: '关闭',
  animationLabel: '动画',
  artboardLabel: '画板',
  trackLabel: '状态机 / 动画',
  rivePanel: '状态机交互',
  rivePanelTitle: 'Rive 结构与交互',
  riveInputsTitle: '状态机输入控制',
  riveNoInputs: '当前轨道没有可调的状态机输入参数（如切换到状态机轨道可在此调试，也可直接在画布上悬停/点击交互）',
  riveTriggerBtn: '触发',
  riveReset: '重置',
  riveStateMachineTag: '状态机',
  riveAnimationTag: '动画',
  framesUnit: '帧',
  layersUnit: '图层',
  standaloneTitle: 'Lottie & Rive 预览（独立调试模式）',
  standaloneHint: '拖入 .json / .lottie / .lot / .riv 文件到此窗口即可预览',
  pickFile: '选择文件',
}

const ZH_TW: UiStrings = {
  loading: '正在載入 Lottie 動效…',
  loadError: '無法載入該檔案',
  notLottieTitle: '該 JSON 檔案不是 Lottie 動效',
  notLottieDesc: '未偵測到有效的 Lottie 動效結構（v / fr / ip / op / layers）。如需編輯文字內容，可切換至「文字編輯器」檢視。',
  play: '播放 (Space)',
  pause: '暫停 (Space)',
  prevFrame: '上一幀 (Shift+←)',
  nextFrame: '下一幀 (Shift+→)',
  loopModeLoop: '循環播放',
  loopModeBounce: '往返播放',
  loopModeOnce: '單次播放',
  speed: '倍速',
  background: '背景',
  bgChecker: '透明網格',
  bgLight: '淺色',
  bgDark: '深色',
  bgBlack: '純黑',
  zoomFit: '適應視窗',
  zoomReset: '原始尺寸 (100%)',
  setThumb: '設為封面',
  settingThumb: '儲存中…',
  thumbSaved: '已更新封面',
  thumbFailed: '更新封面失敗',
  exportGif: '匯出 GIF',
  exportingGif: '匯出中…',
  gifSavedToLib: '已匯出動態 GIF 至所選資料夾',
  gifDownloaded: '已下載動態 GIF',
  gifFailed: '匯出 GIF 失敗',
  viewJson: 'JSON 原文',
  jsonTitle: 'JSON 原文',
  jsonPretty: '格式化',
  jsonRaw: '原始文字',
  copyJson: '複製',
  jsonCopied: '已複製 JSON 原文',
  copyFailed: '複製失敗',
  showFullJson: '顯示完整內容',
  close: '關閉',
  animationLabel: '動畫',
  artboardLabel: '畫板',
  trackLabel: '狀態機 / 動畫',
  rivePanel: '狀態機互動',
  rivePanelTitle: 'Rive 結構與互動',
  riveInputsTitle: '狀態機輸入控制',
  riveNoInputs: '目前軌道沒有可調的狀態機輸入參數（切換到狀態機軌道可在此除錯，也可直接在畫布上懸停/點擊互動）',
  riveTriggerBtn: '觸發',
  riveReset: '重設',
  riveStateMachineTag: '狀態機',
  riveAnimationTag: '動畫',
  framesUnit: '幀',
  layersUnit: '圖層',
  standaloneTitle: 'Lottie & Rive 預覽（獨立除錯模式）',
  standaloneHint: '拖入 .json / .lottie / .lot / .riv 檔案到此視窗即可預覽',
  pickFile: '選擇檔案',
}

const EN: UiStrings = {
  loading: 'Loading Lottie animation…',
  loadError: 'Unable to load file',
  notLottieTitle: 'Not a Lottie JSON file',
  notLottieDesc: 'Valid Lottie animation fields (v / fr / ip / op / layers) were not found. Switch to Text Editor to view or edit raw JSON.',
  play: 'Play (Space)',
  pause: 'Pause (Space)',
  prevFrame: 'Previous Frame (Shift+←)',
  nextFrame: 'Next Frame (Shift+→)',
  loopModeLoop: 'Loop',
  loopModeBounce: 'Bounce',
  loopModeOnce: 'Play Once',
  speed: 'Speed',
  background: 'Background',
  bgChecker: 'Checkerboard',
  bgLight: 'Light',
  bgDark: 'Dark',
  bgBlack: 'Black',
  zoomFit: 'Fit',
  zoomReset: 'Actual Size (100%)',
  setThumb: 'Set Thumbnail',
  settingThumb: 'Saving…',
  thumbSaved: 'Thumbnail Updated',
  thumbFailed: 'Thumbnail Update Failed',
  exportGif: 'Export GIF',
  exportingGif: 'Exporting…',
  gifSavedToLib: 'Saved animated GIF to chosen folder',
  gifDownloaded: 'Downloaded animated GIF',
  gifFailed: 'GIF export failed',
  viewJson: 'JSON Source',
  jsonTitle: 'JSON Source',
  jsonPretty: 'Pretty',
  jsonRaw: 'Raw',
  copyJson: 'Copy',
  jsonCopied: 'Copied JSON to clipboard',
  copyFailed: 'Copy failed',
  showFullJson: 'Show Full Content',
  close: 'Close',
  animationLabel: 'Animation',
  artboardLabel: 'Artboard',
  trackLabel: 'State Machine / Animation',
  rivePanel: 'State Machine',
  rivePanelTitle: 'Rive Inspector & Inputs',
  riveInputsTitle: 'State Machine Inputs',
  riveNoInputs: 'No state machine inputs on this track. Switch to a State Machine track or interact directly on the canvas.',
  riveTriggerBtn: 'Fire',
  riveReset: 'Reset',
  riveStateMachineTag: 'SM',
  riveAnimationTag: 'Anim',
  framesUnit: 'frames',
  layersUnit: 'layers',
  standaloneTitle: 'Lottie & Rive Preview (Standalone Mode)',
  standaloneHint: 'Drop a .json, .lottie, .lot, or .riv file here to preview',
  pickFile: 'Open File',
}

export function getStrings(locale?: string): UiStrings {
  const normalized = (locale ?? 'en').toLowerCase()
  if (normalized === 'zh-tw' || normalized === 'zh-hk' || normalized === 'zh-hant') {
    return ZH_TW
  }
  if (normalized.startsWith('zh')) {
    return ZH_CN
  }
  return EN
}
