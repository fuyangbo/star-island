import type {
  CurriculumLevel,
  CurriculumNumericField,
  CurriculumWrongHint
} from '../types/game';

export interface CurriculumEvaluation {
  ok: boolean;
  /** 需要标红/提醒修正的字段 id 列表 */
  wrongFieldIds: string[];
  /** 是否方案选项选错（strategy-pick） */
  strategyWrong?: boolean;
  /** 面向孩子的友好反馈或精准错因诊断 */
  feedback: string;
}

const DEFAULT_TOLERANCE = 1e-6;

/**
 * 将实体键盘按键或全角符号归一为数字小键盘字符（仅允许 0-9 与小数点）。
 */
export function normalizeCurriculumKeyInput(key: string): string | null {
  if (!key || key.length !== 1) return null;
  if (key >= '0' && key <= '9') return key;
  if (key >= '０' && key <= '９') {
    return String.fromCharCode(key.charCodeAt(0) - 0xfee0);
  }
  if (key === '.' || key === '．' || key === '。') return '.';
  return null;
}

/**
 * 清洗粘贴到数学数值输入槽的文本（兼容全角数字、中文小数点与千位分隔符，保留至多 1 个小数点）。
 */
export function sanitizeCurriculumPaste(raw: string, maxLength = 14): string {
  if (typeof raw !== 'string') return '';
  let out = '';
  let hasDot = false;
  for (const ch of raw.trim()) {
    const normalized = normalizeCurriculumKeyInput(ch);
    if (!normalized) continue;
    if (normalized === '.') {
      if (hasDot) continue;
      hasDot = true;
      if (out === '') {
        if (out.length + 2 > maxLength) break;
        out = '0.';
        continue;
      }
    }
    if (out.length >= maxLength) break;
    out += normalized;
  }
  return out;
}

/**
 * 解析孩子输入的数字（兼容全角数字、中文小数点、千位逗号与首尾空格）。
 */
export function parseCurriculumNumber(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[．。]/g, '.')
    .replace(/[－—]/g, '-')
    .replace(/[,，\s]/g, '');
  if (!normalized || !/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function numbersMatch(actual: number, expected: number, tolerance = DEFAULT_TOLERANCE): boolean {
  return Math.abs(actual - expected) <= Math.max(tolerance, DEFAULT_TOLERANCE);
}

function findNumericWrongHint(
  actual: number,
  hints?: CurriculumWrongHint[],
  tolerance = DEFAULT_TOLERANCE
): string | null {
  if (!hints || hints.length === 0) return null;
  for (const hint of hints) {
    if (typeof hint.match === 'number' && numbersMatch(actual, hint.match, tolerance)) {
      return hint.message;
    }
  }
  return null;
}

/**
 * 校验单个或多个数值输入槽位（支持同一 `commuteGroup` 内加法/乘法交换律等价）。
 */
function evaluateNumericFields(
  fields: CurriculumNumericField[],
  inputs: Record<string, string>
): CurriculumEvaluation {
  const parsedMap = new Map<string, number>();
  const emptyIds: string[] = [];
  const invalidIds: string[] = [];

  for (const field of fields) {
    const raw = (inputs[field.id] ?? '').trim();
    if (!raw) {
      emptyIds.push(field.id);
      continue;
    }
    const num = parseCurriculumNumber(raw);
    if (num === null) {
      invalidIds.push(field.id);
      continue;
    }
    parsedMap.set(field.id, num);
  }

  if (emptyIds.length > 0) {
    return {
      ok: false,
      wrongFieldIds: emptyIds,
      feedback: fields.length > 1 ? '还有空位没填完哦，先算出每一步再提交吧！' : '先输入你算出的数字再检查吧！'
    };
  }

  if (invalidIds.length > 0) {
    return {
      ok: false,
      wrongFieldIds: invalidIds,
      feedback: '这里只需要填数字（可以是小数），检查一下是不是多输了符号哦。'
    };
  }

  // 按 commuteGroup 校验（支持如 99 + 1 与 1 + 99 等价）
  const wrongFieldIds: string[] = [];
  let diagnosticMessage: string | null = null;

  const grouped = new Map<string, CurriculumNumericField[]>();
  const standalone: CurriculumNumericField[] = [];
  for (const field of fields) {
    if (field.commuteGroup) {
      const list = grouped.get(field.commuteGroup) ?? [];
      list.push(field);
      grouped.set(field.commuteGroup, list);
    } else {
      standalone.push(field);
    }
  }

  for (const field of standalone) {
    const actual = parsedMap.get(field.id)!;
    if (!numbersMatch(actual, field.answer, field.tolerance)) {
      wrongFieldIds.push(field.id);
      if (!diagnosticMessage) {
        diagnosticMessage = findNumericWrongHint(actual, field.wrongHints, field.tolerance);
      }
    }
  }

  for (const groupFields of grouped.values()) {
    const remainingExpected = groupFields.map((f) => ({
      answer: f.answer,
      tolerance: f.tolerance ?? DEFAULT_TOLERANCE,
      matched: false
    }));
    const unmatchedFields: CurriculumNumericField[] = [];

    for (const field of groupFields) {
      const actual = parsedMap.get(field.id)!;
      const found = remainingExpected.find(
        (exp) => !exp.matched && numbersMatch(actual, exp.answer, exp.tolerance)
      );
      if (found) {
        found.matched = true;
      } else {
        unmatchedFields.push(field);
      }
    }

    if (unmatchedFields.length > 0) {
      for (const f of unmatchedFields) {
        wrongFieldIds.push(f.id);
        if (!diagnosticMessage) {
          diagnosticMessage = findNumericWrongHint(
            parsedMap.get(f.id)!,
            f.wrongHints,
            f.tolerance
          );
        }
      }
    }
  }

  if (wrongFieldIds.length === 0) {
    return {
      ok: true,
      wrongFieldIds: [],
      feedback: '太棒了！算得既准确又有条理！'
    };
  }

  return {
    ok: false,
    wrongFieldIds,
    feedback:
      diagnosticMessage ??
      (fields.length > 1
        ? '高亮标出的步骤数字再核对一下，也可以点「思路提示」找找灵感！'
        : '差一点点！再动笔核对一下算式，卡壳可以点「思路提示」哦。')
  };
}

export interface CurriculumSubmission {
  inputs?: Record<string, string>;
  selectedOptionIds?: string[];
  selectedStrategyId?: string;
}

export function evaluateCurriculumLevel(
  level: CurriculumLevel,
  submission: CurriculumSubmission
): CurriculumEvaluation {
  const inputs = submission.inputs ?? {};

  if (level.mode === 'number-input') {
    if (!level.field) {
      return { ok: false, wrongFieldIds: [], feedback: '题目配置异常' };
    }
    return evaluateNumericFields([level.field], inputs);
  }

  if (level.mode === 'multi-step' || level.mode === 'formula-fill') {
    const fields = level.fields ?? [];
    if (fields.length === 0) {
      return { ok: false, wrongFieldIds: [], feedback: '题目配置异常' };
    }
    return evaluateNumericFields(fields, inputs);
  }

  if (level.mode === 'multi-select') {
    const selected = [...new Set(submission.selectedOptionIds ?? [])];
    const expected = [...new Set(level.correctOptionIds ?? [])];
    if (selected.length === 0) {
      return {
        ok: false,
        wrongFieldIds: [],
        feedback: '先勾选你认为正确的全部选项再检查哦！'
      };
    }
    const expectedSet = new Set(expected);
    const selectedSet = new Set(selected);
    const hasWrong = selected.some((id) => !expectedSet.has(id));
    const missingCount = expected.filter((id) => !selectedSet.has(id)).length;

    if (!hasWrong && missingCount === 0) {
      return {
        ok: true,
        wrongFieldIds: [],
        feedback: '全部判断准确，一个陷阱都没踩！'
      };
    }

    if (!hasWrong && missingCount > 0) {
      return {
        ok: false,
        wrongFieldIds: [],
        feedback: `已选的都对，不过还漏掉了 ${missingCount} 个符合条件的选项，再仔细查一遍！`
      };
    }

    // 检查是否有针对单个误选项的精准诊断
    const wrongId = selected.find((id) => !expectedSet.has(id));
    const matchedHint = wrongId
      ? level.strategyWrongHints?.find((h) => h.match === wrongId)?.message
      : undefined;

    return {
      ok: false,
      wrongFieldIds: [],
      feedback:
        matchedHint ??
        '里面混进了不符合条件的选项，拿关键性质再逐条验算一下吧！'
    };
  }

  if (level.mode === 'strategy-pick') {
    const picked = (submission.selectedStrategyId ?? '').trim();
    if (!picked) {
      return {
        ok: false,
        wrongFieldIds: [],
        feedback: '先选出更优的方案，再填入算出的结果！'
      };
    }
    const strategyCorrect = picked === level.correctStrategyId;
    if (!strategyCorrect) {
      const matchedHint = level.strategyWrongHints?.find((h) => h.match === picked)?.message;
      return {
        ok: false,
        wrongFieldIds: [],
        strategyWrong: true,
        feedback:
          matchedHint ?? '再算一算另一个方案的总价或效率，看看是不是更划算哦！'
      };
    }
    if (!level.strategyField) {
      return { ok: true, wrongFieldIds: [], feedback: '方案判断准确！' };
    }
    const numResult = evaluateNumericFields([level.strategyField], inputs);
    if (!numResult.ok) {
      return {
        ...numResult,
        feedback: `方案选对啦！${numResult.feedback}`
      };
    }
    return {
      ok: true,
      wrongFieldIds: [],
      feedback: '方案选得准，数也算得稳，完美通关！'
    };
  }

  return { ok: false, wrongFieldIds: [], feedback: '暂不支持的题型' };
}

/**
 * 判断某关在提交时需要的输入框列表（供 UI 键盘定位与测试统一使用）。
 */
export function getCurriculumInputFields(level: CurriculumLevel): CurriculumNumericField[] {
  if (level.mode === 'number-input' && level.field) return [level.field];
  if ((level.mode === 'multi-step' || level.mode === 'formula-fill') && level.fields) {
    return level.fields;
  }
  if (level.mode === 'strategy-pick' && level.strategyField) return [level.strategyField];
  return [];
}
