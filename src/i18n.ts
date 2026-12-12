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
  animationLabel: string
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
  animationLabel: '动画',
  framesUnit: '帧',
  layersUnit: '图层',
  standaloneTitle: 'Lottie 预览（独立调试模式）',
  standaloneHint: '拖入 .json / .lottie / .lot 文件到此窗口即可预览',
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
  animationLabel: '動畫',
  framesUnit: '幀',
  layersUnit: '圖層',
  standaloneTitle: 'Lottie 預覽（獨立除錯模式）',
  standaloneHint: '拖入 .json / .lottie / .lot 檔案到此視窗即可預覽',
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
  animationLabel: 'Animation',
  framesUnit: 'frames',
  layersUnit: 'layers',
  standaloneTitle: 'Lottie Preview (Standalone Mode)',
  standaloneHint: 'Drop a .json, .lottie, or .lot file here to preview',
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
