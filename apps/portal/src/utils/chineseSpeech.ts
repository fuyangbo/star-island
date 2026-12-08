export interface SpeechSynthesisLike {
  speak(utterance: SpeechSynthesisUtterance): void;
  cancel(): void;
  getVoices?: () => SpeechSynthesisVoice[];
}

export interface UtteranceCtorLike {
  new (text: string): SpeechSynthesisUtterance;
}

export interface ChineseSpeechOptions {
  rate?: number;
  onParagraphChange?: (index: number) => void;
  onEnd?: () => void;
  onError?: () => void;
}

export interface ChineseSpeaker {
  isSupported(): boolean;
  speakParagraphs(paragraphs: readonly string[], options?: ChineseSpeechOptions): boolean;
  stop(): void;
  /** 解除 `pagehide` 监听；组件卸载时调用，避免监听器泄漏 */
  dispose(): void;
}

/** 仅用于 `pagehide` 监听的最小 window 形状，便于测试注入 */
export interface PageLifecycleTargetLike {
  addEventListener(type: 'pagehide', listener: () => void): void;
  removeEventListener(type: 'pagehide', listener: () => void): void;
}

/**
 * Pick the best available Simplified Chinese voice (zh-CN > zh-Hans > any zh).
 */
export function pickChineseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const exactCn = voices.find((v) => /^zh[-_]cn$/i.test(v.lang));
  if (exactCn) return exactCn;
  const hans = voices.find((v) => /^zh[-_]hans/i.test(v.lang));
  if (hans) return hans;
  const anyZh = voices.find((v) => /^zh/i.test(v.lang));
  return anyZh ?? null;
}

/**
 * Create a safe browser Web Speech API speaker for Chinese reading passages.
 * Uses a monotonic run token so cancelled utterances never trigger stale callbacks.
 *
 * - 每个朗读步骤都会懒调用 `getVoices()` 重新挑选 zh-CN 音色：Safari 首次调用常返回空数组，
 *   空数组不缓存，后续段落会再次尝试，避免永远退回系统默认（英文）音色。
 * - 监听 `pagehide` 自动 `cancel()`，防止切页 / 进入后台后残留中英混音，并通知界面复位。
 */
export function createChineseSpeaker(
  synthProvider: () => SpeechSynthesisLike | null = () =>
    typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null,
  utteranceProvider: () => UtteranceCtorLike | null = () =>
    typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'
      ? window.SpeechSynthesisUtterance
      : null,
  lifecycleProvider: () => PageLifecycleTargetLike | null = () =>
    typeof window !== 'undefined' && typeof window.addEventListener === 'function'
      ? window
      : null
): ChineseSpeaker {
  let runToken = 0;
  let activeOptions: ChineseSpeechOptions | null = null;
  let running = false;
  let lifecycleTarget: PageLifecycleTargetLike | null = null;

  const handlePageHide = () => {
    if (!running) return;
    const options = activeOptions;
    stop();
    options?.onEnd?.();
  };

  function ensureLifecycleListener(): void {
    if (lifecycleTarget) return;
    const target = lifecycleProvider();
    if (!target) return;
    target.addEventListener('pagehide', handlePageHide);
    lifecycleTarget = target;
  }

  function dispose(): void {
    stop();
    lifecycleTarget?.removeEventListener('pagehide', handlePageHide);
    lifecycleTarget = null;
  }

  function isSupported(): boolean {
    return Boolean(synthProvider() && utteranceProvider());
  }

  function stop(): void {
    runToken += 1;
    running = false;
    activeOptions = null;
    try {
      synthProvider()?.cancel();
    } catch {
      // 忽略浏览器朗读引擎取消异常
    }
  }

  function speakParagraphs(
    paragraphs: readonly string[],
    options: ChineseSpeechOptions = {}
  ): boolean {
    const synth = synthProvider();
    const Utterance = utteranceProvider();
    if (!synth || !Utterance) return false;

    const cleaned = paragraphs.map((p) => p.trim());
    const validIndices = cleaned
      .map((text, idx) => ({ text, idx }))
      .filter((item) => item.text.length > 0);
    if (validIndices.length === 0) return false;

    stop();
    ensureLifecycleListener();
    const currentRun = runToken;
    running = true;
    activeOptions = options;
    const rate =
      typeof options.rate === 'number' && Number.isFinite(options.rate)
        ? Math.min(1.4, Math.max(0.5, options.rate))
        : 0.96;

    // 懒获取：每一步都重新读取可用音色（Safari 首次返回 []，之后才就绪）
    const resolveVoice = (): SpeechSynthesisVoice | null => {
      try {
        const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
        return pickChineseVoice(voices);
      } catch {
        return null;
      }
    };

    const speakStep = (step: number) => {
      if (currentRun !== runToken) return;
      const entry = validIndices[step];
      if (!entry) {
        running = false;
        activeOptions = null;
        options.onEnd?.();
        return;
      }

      const utterance = new Utterance(entry.text);
      utterance.lang = 'zh-CN';
      utterance.rate = rate;
      const zhVoice = resolveVoice();
      if (zhVoice) {
        utterance.voice = zhVoice;
      }

      options.onParagraphChange?.(entry.idx);

      utterance.onend = () => {
        if (currentRun !== runToken) return;
        speakStep(step + 1);
      };
      utterance.onerror = () => {
        if (currentRun !== runToken) return;
        running = false;
        activeOptions = null;
        options.onError?.();
      };

      try {
        synth.speak(utterance);
      } catch {
        if (currentRun === runToken) {
          running = false;
          activeOptions = null;
          options.onError?.();
        }
      }
    };

    speakStep(0);
    return true;
  }

  return {
    isSupported,
    speakParagraphs,
    stop,
    dispose
  };
}
