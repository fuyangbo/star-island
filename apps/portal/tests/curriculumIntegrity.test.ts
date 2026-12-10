import { describe, expect, it } from 'vitest';
import {
  CURRICULUM_CATALOG,
  CURRICULUM_LEVEL_COUNT,
  CURRICULUM_UNITS,
  getCurriculumCatalogForGrade,
  getCurriculumCatalogForUnit
} from '../src/data/curriculumCatalog';
import { CURRICULUM_LEVELS, findCurriculumLevel } from '../src/data/curriculumLevels';
import { TOTAL_LEVEL_COUNT } from '../src/data/levelsCatalog';
import {
  evaluateCurriculumLevel,
  getCurriculumInputFields
} from '../src/engine/curriculumEngine';

describe('人教版数学教材同步题库完整性与自动验算', () => {
  it('目录与完整题库 100% 数量与元数据一致，且在后端 300 关上限安全容量内', () => {
    expect(CURRICULUM_UNITS.length).toBe(29);
    expect(CURRICULUM_CATALOG.length).toBe(87);
    expect(CURRICULUM_LEVELS.length).toBe(CURRICULUM_LEVEL_COUNT);
    expect(TOTAL_LEVEL_COUNT + CURRICULUM_LEVEL_COUNT).toBeLessThanOrEqual(300);

    // 四年级上下册 17 单元 51 关；五/六年级各 6 单元 18 关
    expect(getCurriculumCatalogForGrade(4).length).toBe(51);
    expect(getCurriculumCatalogForGrade(5).length).toBe(18);
    expect(getCurriculumCatalogForGrade(6).length).toBe(18);

    const seenIds = new Set<string>();
    for (let i = 0; i < CURRICULUM_CATALOG.length; i++) {
      const cat = CURRICULUM_CATALOG[i]!;
      const lv = CURRICULUM_LEVELS[i]!;
      expect(seenIds.has(cat.id)).toBe(false);
      seenIds.add(cat.id);
      expect(cat.id.length).toBeLessThanOrEqual(64);

      expect(lv.id).toBe(cat.id);
      expect(lv.unitId).toBe(cat.unitId);
      expect(lv.grade).toBe(cat.grade);
      expect(lv.semester).toBe(cat.semester);
      expect(lv.unitCode).toBe(cat.unitCode);
      expect(lv.unitTitle).toBe(cat.unitTitle);
      expect(lv.tier).toBe(cat.tier);
      expect(lv.title).toBe(cat.title);
      expect(lv.stars).toBe(cat.stars);
      expect(findCurriculumLevel(cat.id)?.id).toBe(cat.id);
    }
  });

  it('每个单元精确包含基础/变式/压轴三阶关卡', () => {
    for (const unit of CURRICULUM_UNITS) {
      const entries = getCurriculumCatalogForUnit(unit.unitId);
      expect(entries.map((e) => e.tier)).toEqual(['base', 'variant', 'challenge']);
    }
  });

  it('每一关均具备两级按需锦囊、家长卡、完整题型配置，且标准答案 100% 通过判题引擎', () => {
    for (const level of CURRICULUM_LEVELS) {
      expect(level.story.trim().length).toBeGreaterThan(5);
      expect(level.question.trim().length).toBeGreaterThan(3);
      expect(level.hints.length).toBe(2);
      expect(level.hints[0].trim().length).toBeGreaterThan(3);
      expect(level.hints[1].trim().length).toBeGreaterThan(3);
      expect(level.explanation.trim().length).toBeGreaterThan(5);
      expect(level.parentGuide.concept.trim().length).toBeGreaterThan(3);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(1);
      expect(level.stars).toBeGreaterThanOrEqual(1);
      expect(level.stars).toBeLessThanOrEqual(10);

      // 构造标准答案提交并验证判题通过
      const fields = getCurriculumInputFields(level);
      const inputs: Record<string, string> = {};
      for (const f of fields) {
        expect(Number.isFinite(f.answer), `${level.id}.${f.id} answer finite`).toBe(true);
        inputs[f.id] = String(f.answer);
      }

      if (level.mode === 'number-input') {
        expect(level.field, `${level.id} field`).toBeDefined();
        const res = evaluateCurriculumLevel(level, { inputs });
        expect(res.ok, `${level.id} pass`).toBe(true);
        const bad = evaluateCurriculumLevel(level, {
          inputs: { [level.field!.id]: String(level.field!.answer + 99999) }
        });
        expect(bad.ok, `${level.id} reject wrong`).toBe(false);
      } else if (level.mode === 'multi-step' || level.mode === 'formula-fill') {
        expect(fields.length, `${level.id} fields >= 2`).toBeGreaterThanOrEqual(2);
        const res = evaluateCurriculumLevel(level, { inputs });
        expect(res.ok, `${level.id} pass`).toBe(true);
        const firstField = fields[0]!;
        const bad = evaluateCurriculumLevel(level, {
          inputs: { ...inputs, [firstField.id]: String(firstField.answer + 99999) }
        });
        expect(bad.ok, `${level.id} reject wrong`).toBe(false);
        if (level.visual?.kind === 'equation') {
          for (const f of fields) {
            expect(
              level.visual.template.includes(`{${f.id}}`),
              `${level.id} equation template contains {${f.id}}`
            ).toBe(true);
          }
        }
      } else if (level.mode === 'multi-select') {
        expect(level.options?.length ?? 0, `${level.id} options >= 4`).toBeGreaterThanOrEqual(4);
        expect(
          level.correctOptionIds?.length ?? 0,
          `${level.id} correctOptionIds >= 2`
        ).toBeGreaterThanOrEqual(2);
        const optionIdSet = new Set((level.options ?? []).map((o) => o.id));
        for (const cid of level.correctOptionIds ?? []) {
          expect(optionIdSet.has(cid), `${level.id} valid option ${cid}`).toBe(true);
        }
        const res = evaluateCurriculumLevel(level, {
          selectedOptionIds: level.correctOptionIds
        });
        expect(res.ok, `${level.id} pass`).toBe(true);
        const partial = evaluateCurriculumLevel(level, {
          selectedOptionIds: [level.correctOptionIds![0]!]
        });
        expect(partial.ok, `${level.id} reject partial`).toBe(false);
      } else if (level.mode === 'strategy-pick') {
        expect(level.options?.length ?? 0, `${level.id} strategy options >= 2`).toBeGreaterThanOrEqual(2);
        expect(level.correctStrategyId, `${level.id} correctStrategyId`).toBeTruthy();
        expect(level.strategyField, `${level.id} strategyField`).toBeDefined();
        const optionIdSet = new Set((level.options ?? []).map((o) => o.id));
        expect(optionIdSet.has(level.correctStrategyId!), `${level.id} strategy exists`).toBe(true);
        const res = evaluateCurriculumLevel(level, {
          selectedStrategyId: level.correctStrategyId,
          inputs
        });
        expect(res.ok, `${level.id} pass`).toBe(true);
        const wrongStrategy = (level.options ?? []).find((o) => o.id !== level.correctStrategyId);
        expect(wrongStrategy).toBeDefined();
        const bad = evaluateCurriculumLevel(level, {
          selectedStrategyId: wrongStrategy!.id,
          inputs
        });
        expect(bad.ok, `${level.id} reject wrong strategy`).toBe(false);
      }
    }
  });
});
