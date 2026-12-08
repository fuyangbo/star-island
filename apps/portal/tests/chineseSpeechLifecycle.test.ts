import { describe, expect, it, vi } from 'vitest';
import {
  createChineseSpeaker,
  type PageLifecycleTargetLike,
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

function createFakePage() {
  const handlers = new Map<string, Set<() => void>>();
  const target: PageLifecycleTargetLike = {
    addEventListener: vi.fn((type, listener) => {
      const set = handlers.get(type) ?? new Set();
      set.add(listener);
      handlers.set(type, set);
    }),
    removeEventListener: vi.fn((type, listener) => {
      handlers.get(type)?.delete(listener);
    })
  };
  return {
    target,
    fire: (type: string) => handlers.get(type)?.forEach((fn) => fn()),
    count: (type: string) => handlers.get(type)?.size ?? 0
  };
}

describe('chineseSpeech：pagehide 清理与懒选音色', () => {
  it('pagehide 时自动 cancel() 并通知界面复位，之后旧回调不再触发', () => {
    const queue: FakeUtterance[] = [];
    const cancel = vi.fn();
    const synth: SpeechSynthesisLike = {
      speak: vi.fn((u) => queue.push(u as unknown as FakeUtterance)),
      cancel
    };
    const page = createFakePage();
    const speaker = createChineseSpeaker(
      () => synth,
      () => FakeUtterance as unknown as UtteranceCtorLike,
      () => page.target
    );

    const onEnd = vi.fn();
    expect(speaker.speakParagraphs(['床前明月光', '疑是地上霜'], { onEnd })).toBe(true);
    expect(page.count('pagehide')).toBe(1);
    cancel.mockClear();

    page.fire('pagehide');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);

    // 被取消的朗读即使浏览器补发 onend 也不会继续下一段
    queue[0]?.onend?.();
    expect(queue).toHaveLength(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('没有进行中的朗读时 pagehide 不会多余调用 cancel；dispose 会移除监听', () => {
    const cancel = vi.fn();
    const synth: SpeechSynthesisLike = { speak: vi.fn(), cancel };
    const page = createFakePage();
    const speaker = createChineseSpeaker(
      () => synth,
      () => FakeUtterance as unknown as UtteranceCtorLike,
      () => page.target
    );

    speaker.speakParagraphs(['甲'], {});
    cancel.mockClear();
    speaker.stop();
    cancel.mockClear();
    page.fire('pagehide');
    expect(cancel).not.toHaveBeenCalled();

    speaker.dispose();
    expect(page.count('pagehide')).toBe(0);
    expect(() => speaker.dispose()).not.toThrow();
  });

  it('每个步骤懒调用 getVoices：Safari 首次返回空数组时后续段落能选到 zh-CN 音色', () => {
    const queue: FakeUtterance[] = [];
    const zh = { lang: 'zh-CN', name: 'Tingting' } as SpeechSynthesisVoice;
    const getVoices = vi
      .fn<() => SpeechSynthesisVoice[]>()
      .mockReturnValueOnce([])
      .mockReturnValue([{ lang: 'en-US', name: 'Samantha' } as SpeechSynthesisVoice, zh]);
    const synth: SpeechSynthesisLike = {
      speak: vi.fn((u) => queue.push(u as unknown as FakeUtterance)),
      cancel: vi.fn(),
      getVoices
    };
    const speaker = createChineseSpeaker(
      () => synth,
      () => FakeUtterance as unknown as UtteranceCtorLike,
      () => null
    );

    speaker.speakParagraphs(['第一段', '第二段']);
    expect(getVoices).toHaveBeenCalledTimes(1);
    expect(queue[0]?.voice).toBeNull();
    expect(queue[0]?.lang).toBe('zh-CN');

    queue[0]?.onend?.();
    expect(getVoices).toHaveBeenCalledTimes(2);
    expect(queue[1]?.voice).toBe(zh);
  });

  it('getVoices 抛错时安全降级，仍然使用 zh-CN 语言朗读', () => {
    const queue: FakeUtterance[] = [];
    const synth: SpeechSynthesisLike = {
      speak: vi.fn((u) => queue.push(u as unknown as FakeUtterance)),
      cancel: vi.fn(),
      getVoices: () => {
        throw new Error('boom');
      }
    };
    const speaker = createChineseSpeaker(
      () => synth,
      () => FakeUtterance as unknown as UtteranceCtorLike,
      () => null
    );
    expect(speaker.speakParagraphs(['一句话'])).toBe(true);
    expect(queue[0]?.lang).toBe('zh-CN');
    expect(queue[0]?.voice).toBeNull();
  });
});
