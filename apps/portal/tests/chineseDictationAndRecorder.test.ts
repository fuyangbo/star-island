import { beforeEach, describe, expect, it } from 'vitest';
import { CHINESE_STORY_CATALOG } from '../src/data/chineseCatalog';
import {
  CHINESE_DICTATION_WORDS,
  getDictationWordsForStory
} from '../src/data/chineseDictationWords';
import { CHINESE_STORIES } from '../src/data/chineseReading';
import {
  applyPortalCloudState,
  createDefaultState,
  exportStateJson,
  importStateJson,
  normalizeDictationWrongWords,
  setChineseDictationWrongWords,
  toggleChineseDictationWrongWord,
  toPortalCloudState
} from '../src/store/progressStore';
import {
  __resetMemoryRecordingStoreForTests,
  deleteLessonRecording,
  listLessonRecordingMeta,
  listStoryRecordings,
  loadLessonRecording,
  MAX_LESSON_RECORDINGS,
  saveLessonRecording
} from '../src/utils/chineseRecorderDb';

describe('chineseDictationWords 24-story coverage & spoiler-free hints', () => {
  it('covers 100% of all 24 stories with 5-6 curated words and non-spoiler hints', () => {
    expect(CHINESE_STORIES).toHaveLength(24);
    expect(CHINESE_STORY_CATALOG).toHaveLength(24);
    expect(Object.keys(CHINESE_DICTATION_WORDS)).toHaveLength(24);

    for (const story of CHINESE_STORIES) {
      const list = getDictationWordsForStory(story);
      expect(list.length, `${story.id} should have 5-6 words`).toBeGreaterThanOrEqual(5);
      expect(list.length, `${story.id} should have 5-6 words`).toBeLessThanOrEqual(6);

      const seenWords = new Set<string>();
      for (const item of list) {
        expect(item.word.trim().length).toBeGreaterThan(0);
        expect(item.word.length).toBeLessThanOrEqual(24);
        expect(item.pinyin.trim().length).toBeGreaterThan(0);
        expect(item.hint.trim().length).toBeGreaterThanOrEqual(6);
        // 严禁在语境提示中直接剧透完整词语字形
        expect(item.hint, `${story.id}:${item.word} hint must not spoil word`).not.toContain(
          item.word
        );
        expect(seenWords.has(item.word)).toBe(false);
        seenWords.add(item.word);
      }
    }
  });

  it('falls back to rubyGloss when a story id is not in the curated dictation table', () => {
    const fallback = getDictationWordsForStory({
      id: 'custom-extra-poem',
      rubyGloss: { 涟漪: 'lián yī', 旖旎: 'yǐ nǐ' }
    });
    expect(fallback).toHaveLength(2);
    expect(fallback[0]?.word).toBe('涟漪');
    expect(fallback[0]?.pinyin).toBe('lián yī');
    expect(fallback[0]?.hint).not.toContain('涟漪');
  });
});

describe('chinese dictationWrongWords store logic', () => {
  it('toggles, sets, normalizes, caps, and roundtrips dictationWrongWords safely', () => {
    const s0 = createDefaultState();
    const s1 = toggleChineseDictationWrongWord(s0, 'walking-tree', ' 绿荫 ', true);
    const s2 = toggleChineseDictationWrongWord(s1, 'walking-tree', '嫩叶', true);
    expect(s2.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['绿荫', '嫩叶']
    });

    // 幂等重复加入不产生重复词
    expect(toggleChineseDictationWrongWord(s2, 'walking-tree', '绿荫', true)).toBe(s2);

    // 标记会写后移出易错词；全部移出后删除字段
    const s3 = toggleChineseDictationWrongWord(s2, 'walking-tree', '绿荫', false);
    expect(s3.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['嫩叶']
    });
    const s4 = toggleChineseDictationWrongWord(s3, 'walking-tree', '嫩叶', false);
    expect(s4.chinese.dictationWrongWords).toBeUndefined();

    // 批量设置 + 超长词截断 24 字符 + 去重 + 20 词上限
    const longWord = '一二三四五六七八九十一二三四五六七八九十一二三四五六';
    const manyWords = Array.from({ length: 25 }, (_, i) => `词${i + 1}`);
    const s5 = setChineseDictationWrongWords(s0, 'g4-pep-tide', [
      longWord,
      longWord,
      ...manyWords
    ]);
    expect(s5.chinese.dictationWrongWords?.['g4-pep-tide']).toHaveLength(20);
    expect(s5.chinese.dictationWrongWords?.['g4-pep-tide']?.[0]).toHaveLength(24);

    // 规范化过滤危险键与 40 课上限
    const rawHuge: Record<string, string[]> = {
      constructor: ['bad'],
      prototype: ['bad']
    };
    for (let i = 1; i <= 45; i += 1) {
      rawHuge[`story-${i}`] = ['词'];
    }
    const normalized = normalizeDictationWrongWords(rawHuge);
    expect(normalized).toBeDefined();
    expect(Object.keys(normalized ?? {})).toHaveLength(40);
    expect(Object.hasOwn(normalized ?? {}, 'constructor')).toBe(false);

    // 云端与备份 JSON 往返保真
    const cloud = toPortalCloudState(s2);
    expect(cloud.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['绿荫', '嫩叶']
    });
    const fromCloud = applyPortalCloudState(createDefaultState(), cloud, '小羊驼');
    expect(fromCloud.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['绿荫', '嫩叶']
    });

    const imported = importStateJson(exportStateJson(s2));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.chinese.dictationWrongWords).toEqual({
        'walking-tree': ['绿荫', '嫩叶']
      });
    }
  });
});

describe('chineseRecorderDb memory fallback & LRU eviction', () => {
  beforeEach(() => {
    __resetMemoryRecordingStoreForTests();
  });

  it('saves, loads, isolates by childScope, overwrites, and deletes recordings without indexedDB', async () => {
    const blobA = new Blob(['audio-child-a'], { type: 'audio/webm' });
    const blobB = new Blob(['audio-child-b'], { type: 'audio/webm' });

    const savedA = await saveLessonRecording('child-a', 'walking-tree', blobA, 12, 'audio/webm', 1000);
    await saveLessonRecording('child-b', 'walking-tree', blobB, 18, 'audio/webm', 2000);

    expect(savedA.key).toBe('child-a:walking-tree');
    expect(savedA.durationSec).toBe(12);

    // 切孩子互不串音
    const loadedA = await loadLessonRecording('child-a', 'walking-tree');
    const loadedB = await loadLessonRecording('child-b', 'walking-tree');
    expect(loadedA?.durationSec).toBe(12);
    expect(loadedB?.durationSec).toBe(18);
    expect(await loadedA?.blob.text()).toBe('audio-child-a');
    expect(await loadedB?.blob.text()).toBe('audio-child-b');

    // 重录覆盖
    const blobA2 = new Blob(['audio-child-a-v2'], { type: 'audio/webm' });
    await saveLessonRecording('child-a', 'walking-tree', blobA2, 25, 'audio/webm', 3000);
    const reloadedA = await loadLessonRecording('child-a', 'walking-tree');
    expect(reloadedA?.durationSec).toBe(25);
    expect(await reloadedA?.blob.text()).toBe('audio-child-a-v2');

    // listLessonRecordingMeta 按 childScope 过滤
    const metaA = await listLessonRecordingMeta('child-a');
    expect(metaA).toHaveLength(1);
    expect(metaA[0]?.storyId).toBe('walking-tree');

    // listStoryRecordings 按 childScope 严格隔离并返回完整 Blob 与倒序排列
    await saveLessonRecording(
      'child-a',
      'g4-pep-tide',
      new Blob(['audio-tide'], { type: 'audio/webm' }),
      14,
      'audio/webm',
      4500
    );
    const recordingsA = await listStoryRecordings('child-a');
    expect(recordingsA).toHaveLength(2);
    expect(recordingsA.map((r) => r.storyId)).toEqual(['g4-pep-tide', 'walking-tree']);
    expect(await recordingsA[0]?.blob.text()).toBe('audio-tide');
    expect(recordingsA.every((r) => r.childScope === 'child-a')).toBe(true);

    const recordingsB = await listStoryRecordings('child-b');
    expect(recordingsB).toHaveLength(1);
    expect(recordingsB[0]?.storyId).toBe('walking-tree');

    // 删除后只清理该孩子的记录
    await deleteLessonRecording('child-a', 'walking-tree');
    expect(await loadLessonRecording('child-a', 'walking-tree')).toBeNull();
    expect(await loadLessonRecording('child-b', 'walking-tree')).not.toBeNull();
    expect((await listStoryRecordings('child-a')).map((r) => r.storyId)).toEqual(['g4-pep-tide']);
  });

  it('evicts the oldest recordings when exceeding 30 entries', async () => {
    for (let i = 1; i <= MAX_LESSON_RECORDINGS + 5; i += 1) {
      await saveLessonRecording(
        'local',
        `story-${i}`,
        new Blob([`rec-${i}`], { type: 'audio/webm' }),
        10,
        'audio/webm',
        1000 + i * 10
      );
    }

    const allMeta = await listLessonRecordingMeta('local');
    expect(allMeta).toHaveLength(MAX_LESSON_RECORDINGS);
    // 最旧的 5 条（story-1 ~ story-5）应被自动清理，最新的 story-35 保留
    expect(await loadLessonRecording('local', 'story-1')).toBeNull();
    expect(await loadLessonRecording('local', 'story-5')).toBeNull();
    expect(await loadLessonRecording('local', 'story-6')).not.toBeNull();
    expect(await loadLessonRecording('local', 'story-35')).not.toBeNull();
  });
});
