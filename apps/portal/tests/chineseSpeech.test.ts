import { describe, expect, it, vi } from 'vitest';
import {
  createChineseSpeaker,
  pickChineseVoice,
  type SpeechSynthesisLike,
  type UtteranceCtorLike
} from '../src/utils/chineseSpeech';

class FakeUtterance {
  text: string;
  lang = '';
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

describe('chineseSpeech utility', () => {
  it('picks zh-CN voice ahead of generic zh voices', () => {
    const voices = [
      { lang: 'en-US', name: 'Samantha' },
      { lang: 'zh-TW', name: 'Meijia' },
      { lang: 'zh-CN', name: 'Tingting' }
    ] as SpeechSynthesisVoice[];
    expect(pickChineseVoice(voices)?.name).toBe('Tingting');
  });

  it('reports unsupported safely when speechSynthesis is missing', () => {
    const speaker = createChineseSpeaker(
      () => null,
      () => null
    );
    expect(speaker.isSupported()).toBe(false);
    expect(speaker.speakParagraphs(['床前明月光'])).toBe(false);
    expect(() => speaker.stop()).not.toThrow();
  });

  it('speaks paragraphs sequentially and cancels cleanly without firing stale callbacks', () => {
    const queue: FakeUtterance[] = [];
    const cancel = vi.fn();
    const synth: SpeechSynthesisLike = {
      speak: vi.fn((u) => queue.push(u as unknown as FakeUtterance)),
      cancel,
      getVoices: () => [{ lang: 'zh-CN', name: 'Tingting' }] as SpeechSynthesisVoice[]
    };
    const speaker = createChineseSpeaker(
      () => synth,
      () => FakeUtterance as unknown as UtteranceCtorLike
    );

    const visited: number[] = [];
    const onEnd = vi.fn();
    expect(speaker.isSupported()).toBe(true);
    expect(
      speaker.speakParagraphs(['第一句', '第二句'], {
        rate: 0.8,
        onParagraphChange: (idx) => visited.push(idx),
        onEnd
      })
    ).toBe(true);

    expect(queue).toHaveLength(1);
    expect(queue[0]?.text).toBe('第一句');
    expect(queue[0]?.lang).toBe('zh-CN');
    expect(queue[0]?.rate).toBe(0.8);
    expect(visited).toEqual([0]);

    // 模拟第一段播完 -> 进入第二段
    queue[0]?.onend?.();
    expect(queue).toHaveLength(2);
    expect(queue[1]?.text).toBe('第二句');
    expect(visited).toEqual([0, 1]);

    // 中途停止 -> 触发 cancel 且旧 onend 不再触发 onEnd
    speaker.stop();
    expect(cancel).toHaveBeenCalledTimes(2);
    queue[1]?.onend?.();
    expect(onEnd).not.toHaveBeenCalled();

    // 正常播完两段 -> 触发 onEnd
    queue.length = 0;
    speaker.speakParagraphs(['甲', '乙'], { onEnd });
    queue[0]?.onend?.();
    queue[1]?.onend?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
