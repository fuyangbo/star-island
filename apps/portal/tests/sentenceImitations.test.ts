import { describe, expect, it } from 'vitest';
import {
  MAX_SENTENCE_IMITATION_COUNT,
  MAX_SENTENCE_IMITATION_LENGTH,
  applyPortalCloudState,
  createDefaultState,
  exportStateJson,
  importStateJson,
  normalizeSentenceImitations,
  removeSentenceImitation,
  saveSentenceImitation,
  toPortalCloudState
} from '../src/store/progressStore';

describe('金句微仿写作品集（sentenceImitations）', () => {
  it('保存、覆盖与清空；清空最后一条后不保留空字段', () => {
    const s0 = createDefaultState();
    expect(s0.chinese.sentenceImitations).toBeUndefined();

    const s1 = saveSentenceImitation(s0, '春天的校园', '  夏风轻轻拂过池塘，荷叶像绿伞。 ');
    expect(s1.chinese.sentenceImitations).toEqual({
      春天的校园: '夏风轻轻拂过池塘，荷叶像绿伞。'
    });
    expect(s0.chinese.sentenceImitations).toBeUndefined();

    const s2 = saveSentenceImitation(s1, '爱笑的奶奶', '妈妈笑起来，眼睛弯成月牙。');
    expect(Object.keys(s2.chinese.sentenceImitations ?? {})).toHaveLength(2);

    const s3 = saveSentenceImitation(s2, '春天的校园', '新的一句');
    expect(s3.chinese.sentenceImitations?.春天的校园).toBe('新的一句');

    // 空白内容等同于删除
    const s4 = saveSentenceImitation(s3, '春天的校园', '   ');
    expect(s4.chinese.sentenceImitations).toEqual({ 爱笑的奶奶: '妈妈笑起来，眼睛弯成月牙。' });

    const s5 = removeSentenceImitation(s4, '爱笑的奶奶');
    expect('sentenceImitations' in s5.chinese).toBe(false);
    // 删除不存在的键保持同一引用
    expect(removeSentenceImitation(s5, '不存在')).toBe(s5);
  });

  it('限制单条长度与条数，并拒绝危险键', () => {
    const long = '字'.repeat(MAX_SENTENCE_IMITATION_LENGTH + 50);
    const saved = saveSentenceImitation(createDefaultState(), '雨中奔跑', long);
    expect(saved.chinese.sentenceImitations?.雨中奔跑).toHaveLength(MAX_SENTENCE_IMITATION_LENGTH);

    expect(saveSentenceImitation(createDefaultState(), '__proto__', 'x').chinese.sentenceImitations).toBeUndefined();
    expect(saveSentenceImitation(createDefaultState(), '  ', 'x').chinese.sentenceImitations).toBeUndefined();

    const many = Object.fromEntries(
      Array.from({ length: MAX_SENTENCE_IMITATION_COUNT + 20 }, (_, i) => [`标题${i}`, `句子${i}`])
    );
    expect(Object.keys(normalizeSentenceImitations(many) ?? {})).toHaveLength(MAX_SENTENCE_IMITATION_COUNT);
    expect(normalizeSentenceImitations([])).toBeUndefined();
    expect(normalizeSentenceImitations({ a: 1, b: '  ' })).toBeUndefined();
  });

  it('本地持久化（导出 / 导入）与云端同步（toPortalCloudState / applyPortalCloudState）均兼容', () => {
    const withWork = saveSentenceImitation(createDefaultState(), '傍晚的晚霞', '清晨起雾，远山像水墨画。');

    const roundTrip = importStateJson(exportStateJson(withWork));
    expect(roundTrip.ok).toBe(true);
    if (roundTrip.ok) {
      expect(roundTrip.state.chinese.sentenceImitations).toEqual({
        傍晚的晚霞: '清晨起雾，远山像水墨画。'
      });
    }

    const cloud = toPortalCloudState(withWork);
    expect(cloud.chinese.sentenceImitations).toEqual({ 傍晚的晚霞: '清晨起雾，远山像水墨画。' });

    const restored = applyPortalCloudState(createDefaultState(), cloud);
    expect(restored.chinese.sentenceImitations).toEqual({ 傍晚的晚霞: '清晨起雾，远山像水墨画。' });
  });

  it('没有仿写时云端载荷不带该字段，旧云端数据缺字段时也能正常应用', () => {
    const cloud = toPortalCloudState(createDefaultState());
    expect('sentenceImitations' in cloud.chinese).toBe(false);

    const restored = applyPortalCloudState(
      saveSentenceImitation(createDefaultState(), '雨中奔跑', '旧的本地内容'),
      cloud
    );
    expect(restored.chinese.sentenceImitations).toBeUndefined();
  });

  it('导入旧备份（没有该字段）不报错，坏数据被安全丢弃', () => {
    const legacy = importStateJson(JSON.stringify({ ...createDefaultState() }));
    expect(legacy.ok).toBe(true);
    if (legacy.ok) expect(legacy.state.chinese.sentenceImitations).toBeUndefined();

    const dirty = importStateJson(
      JSON.stringify({
        ...createDefaultState(),
        chinese: {
          completedStoryIds: [],
          storyNotes: {},
          favoriteSentences: [],
          readingDates: [],
          sentenceImitations: { 好句: '保留', 空句: '   ', 数字: 5, __proto__: 'x' }
        }
      })
    );
    expect(dirty.ok).toBe(true);
    if (dirty.ok) expect(dirty.state.chinese.sentenceImitations).toEqual({ 好句: '保留' });
  });
});
