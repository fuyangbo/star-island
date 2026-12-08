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
 */
export function createChineseSpeaker(
  synthProvider: () => SpeechSynthesisLike | null = () =>
    typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null,
  utteranceProvider: () => UtteranceCtorLike | null = () =>
    typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'
      ? window.SpeechSynthesisUtterance
      : null
): ChineseSpeaker {
  let runToken = 0;

  function isSupported(): boolean {
    return Boolean(synthProvider() && utteranceProvider());
  }

  function stop(): void {
    runToken += 1;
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
    const currentRun = runToken;
    const rate =
      typeof options.rate === 'number' && Number.isFinite(options.rate)
        ? Math.min(1.4, Math.max(0.5, options.rate))
        : 0.96;

    const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    const zhVoice = pickChineseVoice(voices);

    const speakStep = (step: number) => {
      if (currentRun !== runToken) return;
      const entry = validIndices[step];
      if (!entry) {
        options.onEnd?.();
        return;
      }

      const utterance = new Utterance(entry.text);
      utterance.lang = 'zh-CN';
      utterance.rate = rate;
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
        options.onError?.();
      };

      try {
        synth.speak(utterance);
      } catch {
        if (currentRun === runToken) {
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
    stop
  };
}
