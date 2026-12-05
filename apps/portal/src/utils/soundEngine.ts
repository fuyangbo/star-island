/**
 * 轻量零体积 Web Audio 柔和音效合成器（无需外部音频文件，兼容 iPad Safari 手势激活）。
 */
let audioCtx: AudioContext | null = null;
let globalSoundEnabled = true;

export function setSoundEnabled(enabled: boolean): void {
  globalSoundEnabled = enabled;
}

function getContext(): AudioContext | null {
  if (!globalSoundEnabled || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  durationSec: number,
  delaySec: number = 0,
  volume: number = 0.08,
  type: OscillatorType = 'sine'
): void {
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // 忽略受限浏览器环境下的音频异常
  }
}

/** 轻快木琴点击音 */
export function playTapSound(): void {
  playTone(523.25, 0.09, 0, 0.06, 'triangle');
}

/** 温柔提示音（不是刺耳错误蜂鸣） */
export function playSoftNudgeSound(): void {
  playTone(392.0, 0.12, 0, 0.055, 'sine');
  playTone(349.23, 0.14, 0.09, 0.05, 'sine');
}

/** 魔法变身 / 配对融合闪光音 */
export function playMagicSound(): void {
  playTone(587.33, 0.12, 0, 0.07, 'triangle');
  playTone(783.99, 0.16, 0.07, 0.075, 'triangle');
}

/** 通关庆祝和弦琶音 */
export function playCelebrationSound(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.24, idx * 0.085, 0.085, 'triangle');
  });
}
