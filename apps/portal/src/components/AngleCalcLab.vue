<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import '../styles/math-v16.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  ANGLE_CALC_CATEGORIES,
  ANGLE_CALC_LEVELS,
  computeClockHandsAngle,
  computeProtractorReading,
  evaluateAngleCalcAnswer,
  evaluateOrderSteps,
  shiftDecimalByPower,
  type AngleCalcAnswerCheck,
  type AngleCalcCategory,
  type AngleCalcLevel,
  type AngleCalcStep1Option,
  type OrderChunkItem
} from '../data/angleCalcLevels';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    completedIds: string[];
    soundEnabled?: boolean;
    activeChildName?: string;
  }>(),
  {
    completedIds: () => [],
    soundEnabled: true,
    activeChildName: '小羊驼'
  }
);

const emit = defineEmits<{
  complete: [payload: { levelId: string; stars: number; firstTry: boolean }];
  mistake: [payload: { levelId: string; title: string; unitLabel: string; errorTag: string }];
  exit: [];
}>();

type CategoryFilter = 'all' | AngleCalcCategory;
type ProtractorRingFocus = 'both' | 'inner' | 'outer';

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 通用单关状态
const showAssist = ref<boolean>(false);
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<AngleCalcAnswerCheck | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const hasMistakeInLevel = ref<boolean>(false);
const emittedMistakeKeys = ref<Set<string>>(new Set());

// 专项一 A（透明量角器）交互状态
const protractorCentered = ref<boolean>(false);
const protractorTilt = ref<number>(0);
const ringHighlight = ref<ProtractorRingFocus>('both');

// 专项一 B（钟面夹角）交互状态
const clockHour = ref<number>(3);
const clockMinute = ref<number>(0);

// 专项二（四则括号手术台）交互状态
const surgeryStepIdx = ref<number>(0);
const surgeryCompletedCount = ref<number>(0);
const wrongChunkId = ref<string | null>(null);
const surgeryFeedback = ref<string>('');

// 专项三（小数点数位滑轨）交互状态
const currentShiftPower = ref<number>(0);
const lastShiftDelta = ref<number>(0);
const shiftHistory = ref<string[]>([]);
const decimalRailNotice = ref<string>('');

function sfxTap() {
  if (props.soundEnabled) playTapSound();
}

function sfxMagic() {
  if (props.soundEnabled) playMagicSound();
}

function sfxNudge() {
  if (props.soundEnabled) playSoftNudgeSound();
}

function sfxCelebrate() {
  if (props.soundEnabled) playCelebrationSound();
}

watch(
  () => [props.completedIds, props.activeChildName] as const,
  ([, nextChild], [, prevChild]) => {
    localCompletedSet.value = new Set();
    if (prevChild !== undefined && nextChild !== prevChild) {
      activeLevelId.value = null;
      selectedCategory.value = 'all';
      resetLocalLevelState();
    }
  }
);

const completedIdSet = computed(() => {
  const merged = new Set<string>(props.completedIds ?? []);
  for (const id of localCompletedSet.value) {
    merged.add(id);
  }
  return merged;
});

const completedCount = computed(() =>
  ANGLE_CALC_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<AngleCalcLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...ANGLE_CALC_LEVELS];
  }
  return ANGLE_CALC_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<AngleCalcLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return ANGLE_CALC_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<AngleCalcLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...ANGLE_CALC_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = ANGLE_CALC_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < ANGLE_CALC_LEVELS.length) {
    return ANGLE_CALC_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return ANGLE_CALC_LEVELS.length;
  return ANGLE_CALC_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: AngleCalcCategory): string {
  switch (cat) {
    case 'angle':
      return 'is-sky';
    case 'order':
      return 'is-amber';
    case 'decimal-shift':
      return 'is-mint';
  }
}

function resetLocalLevelState() {
  showAssist.value = false;
  selectedOptionId.value = null;
  step1Verified.value = false;
  step1Feedback.value = '';
  answerInput.value = '';
  answerCheck.value = null;
  showHint.value = false;
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();

  protractorCentered.value = false;
  protractorTilt.value = 0;
  ringHighlight.value = 'both';

  clockHour.value = 3;
  clockMinute.value = 0;

  surgeryStepIdx.value = 0;
  surgeryCompletedCount.value = 0;
  wrongChunkId.value = null;
  surgeryFeedback.value = '';

  currentShiftPower.value = 0;
  lastShiftDelta.value = 0;
  shiftHistory.value = [];
  decimalRailNotice.value = '';

  const v = activeLevel.value?.visual;
  if (!v) return;
  if (v.kind === 'protractor') {
    protractorTilt.value = v.initialProtractorTilt;
  } else if (v.kind === 'clock-angle') {
    clockHour.value = v.initialHour;
    clockMinute.value = v.initialMinute;
  }
}

function openLevel(lvl: AngleCalcLevel) {
  sfxTap();
  activeLevelId.value = lvl.id;
  resetLocalLevelState();
}

function backToMap() {
  sfxTap();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  sfxTap();
  resetLocalLevelState();
}

function toggleAssist() {
  showAssist.value = !showAssist.value;
  if (showAssist.value) {
    sfxMagic();
  } else {
    sfxTap();
  }
}

function recordMistakeOnce(
  lvl: AngleCalcLevel,
  stepKey: 'step1' | 'step2',
  errorTag: string
) {
  hasMistakeInLevel.value = true;
  const dedupKey = `${lvl.id}:${stepKey}`;
  if (emittedMistakeKeys.value.has(dedupKey)) return;
  const nextSet = new Set(emittedMistakeKeys.value);
  nextSet.add(dedupKey);
  emittedMistakeKeys.value = nextSet;
  emit('mistake', {
    levelId: lvl.id,
    title: lvl.title,
    unitLabel: lvl.unitLabel,
    errorTag
  });
}

function chooseStep1Option(opt: AngleCalcStep1Option) {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  selectedOptionId.value = opt.id;
  step1Feedback.value = opt.feedback;

  if (opt.isCorrect) {
    step1Verified.value = true;
    sfxMagic();
  } else {
    sfxNudge();
    recordMistakeOnce(lvl, 'step1', lvl.step1ErrorTag);
  }
}

function handleAnswerUpdate(val: string) {
  answerInput.value = val;
  if (answerCheck.value && !answerCheck.value.ok) {
    answerCheck.value = null;
  }
}

function submitAnswer() {
  const lvl = activeLevel.value;
  if (!lvl || !step1Verified.value || solved.value) return;

  const check = evaluateAngleCalcAnswer(lvl, answerInput.value);
  answerCheck.value = check;

  if (!check.ok) {
    sfxNudge();
    if (!check.empty && !check.invalid) {
      recordMistakeOnce(lvl, 'step2', lvl.step2ErrorTag);
    }
    return;
  }

  solved.value = true;
  showAssist.value = true;
  if (lvl.visual.kind === 'protractor') {
    protractorCentered.value = true;
    protractorTilt.value = 0;
    ringHighlight.value = lvl.visual.zeroSide === 'right' ? 'inner' : 'outer';
  } else if (lvl.visual.kind === 'clock-angle') {
    clockHour.value = lvl.visual.targetHour;
    clockMinute.value = lvl.visual.targetMinute;
  } else if (lvl.visual.kind === 'order-surgery') {
    surgeryCompletedCount.value = lvl.visual.steps.length;
  } else if (lvl.visual.kind === 'decimal-shift') {
    currentShiftPower.value = lvl.visual.power10;
  }
  sfxCelebrate();

  const nextDone = new Set(localCompletedSet.value);
  nextDone.add(lvl.id);
  localCompletedSet.value = nextDone;

  emit('complete', {
    levelId: lvl.id,
    stars: lvl.stars,
    firstTry: !hasMistakeInLevel.value
  });
}

function optionLetter(idx: number): string {
  return ['A', 'B', 'C'][idx] ?? String(idx + 1);
}

// ==================== 教具 1A：透明半圆量角器几何计算 ====================
const PRO_CX = 280;
const PRO_CY = 258;
const PRO_R_OUT = 192;
const PRO_R_IN = 104;
const PRO_R_RAY = 212;

interface ProtractorTick {
  deg: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isMajor: boolean;
  isMid: boolean;
}

interface ProtractorLabel {
  deg: number;
  innerText: string;
  outerText: string;
  ix: number;
  iy: number;
  ox: number;
  oy: number;
}

function polarToSvg(cx: number, cy: number, radius: number, mathDeg: number) {
  const rad = (mathDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy - radius * Math.sin(rad)
  };
}

// 静态预生成 0..180° 标准量角器刻度与内外圈数字（仅计算一次，性能极佳）
const PROTRACTOR_TICKS: readonly ProtractorTick[] = Array.from({ length: 181 }, (_, deg) => {
  const isMajor = deg % 10 === 0;
  const isMid = !isMajor && deg % 5 === 0;
  const innerR = isMajor ? PRO_R_OUT - 18 : isMid ? PRO_R_OUT - 12 : PRO_R_OUT - 7;
  const p1 = polarToSvg(PRO_CX, PRO_CY, PRO_R_OUT, deg);
  const p2 = polarToSvg(PRO_CX, PRO_CY, innerR, deg);
  return { deg, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, isMajor, isMid };
});

const PROTRACTOR_LABELS: readonly ProtractorLabel[] = Array.from({ length: 19 }, (_, idx) => {
  const deg = idx * 10; // 标准数学逆时针角度：右侧 0° → 左侧 180°
  const innerPos = polarToSvg(PRO_CX, PRO_CY, 130, deg);
  const outerPos = polarToSvg(PRO_CX, PRO_CY, 160, deg);
  return {
    deg,
    innerText: String(deg),
    outerText: String(180 - deg),
    ix: innerPos.x,
    iy: innerPos.y,
    ox: outerPos.x,
    oy: outerPos.y
  };
});

const protractorStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'protractor') return null;

  const truth = computeProtractorReading(v.rayAngleDeg, v.zeroSide);
  const zeroRayDeg = v.zeroSide === 'right' ? 0 : 180;
  const zeroEnd = polarToSvg(PRO_CX, PRO_CY, PRO_R_RAY, zeroRayDeg);
  const termEnd = polarToSvg(PRO_CX, PRO_CY, PRO_R_RAY, v.rayAngleDeg);

  // 角的开口扇形路径（半径 70）
  const arcR = 70;
  const pStart = polarToSvg(PRO_CX, PRO_CY, arcR, zeroRayDeg);
  const pEnd = polarToSvg(PRO_CX, PRO_CY, arcR, v.rayAngleDeg);
  // SVG 坐标 y 向下：从右侧 0° 逆时针到 rayAngleDeg 用 sweep=0；从左侧 180° 顺时针到 rayAngleDeg 用 sweep=1
  const sweepFlag = v.zeroSide === 'right' ? 0 : 1;
  const sectorPath = `M ${PRO_CX} ${PRO_CY} L ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${arcR} ${arcR} 0 0 ${sweepFlag} ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)} Z`;

  // 角平分线位置，用于摆放 ?° 或通关后的准确度数标注
  const midDeg = (zeroRayDeg + v.rayAngleDeg) / 2;
  const badgePos = polarToSvg(PRO_CX, PRO_CY, 46, midDeg);

  // 辅助方向引导弧（半径 92）
  const guideR = 92;
  const gStart = polarToSvg(PRO_CX, PRO_CY, guideR, zeroRayDeg);
  const gEnd = polarToSvg(PRO_CX, PRO_CY, guideR, v.rayAngleDeg);
  const guideArcPath = `M ${gStart.x.toFixed(1)} ${gStart.y.toFixed(1)} A ${guideR} ${guideR} 0 0 ${sweepFlag} ${gEnd.x.toFixed(1)} ${gEnd.y.toFixed(1)}`;

  // 量角器位移 + 旋转 transform
  const dx = protractorCentered.value ? 0 : v.initialCenterOffset.dx;
  const dy = protractorCentered.value ? 0 : v.initialCenterOffset.dy;
  const transform = `translate(${dx}, ${dy}) rotate(${protractorTilt.value}, ${PRO_CX}, ${PRO_CY})`;

  const isAligned = protractorCentered.value && protractorTilt.value === 0;

  return {
    v,
    truth,
    zeroEnd,
    termEnd,
    sectorPath,
    badgePos,
    guideArcPath,
    transform,
    isAligned
  };
});

function alignProtractorCenter() {
  sfxMagic();
  protractorCentered.value = true;
}

function rotateProtractor(delta: number) {
  sfxTap();
  protractorTilt.value = Math.max(-45, Math.min(45, protractorTilt.value + delta));
}

function snapProtractorZero() {
  sfxMagic();
  protractorCentered.value = true;
  protractorTilt.value = 0;
}

function setRingFocus(focus: ProtractorRingFocus) {
  sfxTap();
  ringHighlight.value = focus;
}

// ==================== 教具 1B：12 刻度钟面夹角 ====================
const CLOCK_CX = 160;
const CLOCK_CY = 160;
const CLOCK_R = 132;

function clockPolar(radius: number, clockwiseDegFrom12: number) {
  const rad = ((clockwiseDegFrom12 - 90) * Math.PI) / 180;
  return {
    x: CLOCK_CX + radius * Math.cos(rad),
    y: CLOCK_CY + radius * Math.sin(rad)
  };
}

const CLOCK_NUMBERS = Array.from({ length: 12 }, (_, idx) => {
  const num = idx === 0 ? 12 : idx;
  const deg = idx * 30;
  const pos = clockPolar(104, deg);
  const tickOut = clockPolar(CLOCK_R - 4, deg);
  const tickIn = clockPolar(CLOCK_R - 14, deg);
  return { num, deg, x: pos.x, y: pos.y, x1: tickOut.x, y1: tickOut.y, x2: tickIn.x, y2: tickIn.y };
});

const CLOCK_MIN_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const deg = idx * 6;
  const isHour = idx % 5 === 0;
  const p1 = clockPolar(CLOCK_R - 4, deg);
  const p2 = clockPolar(CLOCK_R - (isHour ? 14 : 9), deg);
  return { idx, isHour, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
});

function buildClockSectorPath(startDeg: number, endDeg: number, radius: number): string {
  const p1 = clockPolar(radius, startDeg);
  const p2 = clockPolar(radius, endDeg);
  let sweep = (endDeg - startDeg + 360) % 360;
  if (sweep === 0) return '';
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${CLOCK_CX} ${CLOCK_CY} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${radius} ${radius} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z`;
}

const clockStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'clock-angle') return null;

  const hNorm = ((clockHour.value % 12) + 12) % 12;
  const hourDeg = hNorm * 30 + clockMinute.value * 0.5;
  const minuteDeg = clockMinute.value * 6;
  const currentAngle = computeClockHandsAngle(clockHour.value, clockMinute.value);

  // 计算较小夹角的起止顺时针角度（从 startDeg 顺时针到 endDeg，跨度 <= 180°）
  const cwDiff = (minuteDeg - hourDeg + 360) % 360;
  let arcStart: number;
  let arcEnd: number;
  let span: number;
  if (cwDiff <= 180) {
    arcStart = hourDeg;
    arcEnd = minuteDeg;
    span = cwDiff;
  } else {
    arcStart = minuteDeg;
    arcEnd = hourDeg;
    span = 360 - cwDiff;
  }

  const wedgePath = span > 0 ? buildClockSectorPath(arcStart, arcEnd, 82) : '';
  const midDeg = (arcStart + span / 2) % 360;
  const badgePos = clockPolar(52, midDeg);

  // 每大格 30° 扇形辅助切片（仅标 "30°" 或 "15°"，绝不泄露最终总度数！）
  const slices: Array<{
    key: string;
    path: string;
    lx: number;
    ly: number;
    label: string;
    isHalf: boolean;
  }> = [];

  if (showAssist.value && span > 0) {
    let cursor = arcStart;
    let remaining = span;
    let guard = 0;
    while (remaining > 0.01 && guard < 12) {
      guard += 1;
      const nextGrid = (Math.floor(cursor / 30) + 1) * 30;
      const stepToGrid = nextGrid - cursor;
      const step = Math.min(remaining, stepToGrid > 0.01 ? stepToGrid : 30);
      const end = (cursor + step) % 360;
      const mid = (cursor + step / 2) % 360;
      const labelPos = clockPolar(66, mid);
      const isHalf = Math.abs(step - 15) < 0.5;
      const isFull = Math.abs(step - 30) < 0.5;
      slices.push({
        key: `sl-${guard}`,
        path: buildClockSectorPath(cursor, end, 86),
        lx: labelPos.x,
        ly: labelPos.y,
        label: isFull ? '30°' : isHalf ? '半格15°' : '',
        isHalf
      });
      cursor = (cursor + step) % 360;
      remaining -= step;
    }
  }

  const displayHour = clockHour.value === 0 ? 12 : clockHour.value;
  const displayMin = String(clockMinute.value).padStart(2, '0');
  const isAtTarget =
    ((clockHour.value % 12) === (v.targetHour % 12)) && clockMinute.value === v.targetMinute;

  const handDesc =
    clockMinute.value === 0
      ? `分针指着 12，时针正指数字 ${displayHour}`
      : clockMinute.value === 30
        ? `分针指着 6，时针走到 ${displayHour} 和 ${displayHour === 12 ? 1 : displayHour + 1} 的正中间！`
        : `分针指着 ${clockMinute.value} 分位置，时针已离开数字 ${displayHour}`;

  return {
    v,
    hourDeg,
    minuteDeg,
    currentAngle,
    wedgePath,
    badgePos,
    slices,
    formattedTime: `${displayHour}:${displayMin}`,
    isAtTarget,
    handDesc
  };
});

function adjustClockHour(delta: number) {
  sfxTap();
  const next = ((clockHour.value - 1 + delta) % 12 + 12) % 12 + 1;
  clockHour.value = next;
}

function adjustClockMinute(delta: number) {
  sfxTap();
  let totalMin = clockHour.value * 60 + clockMinute.value + delta;
  totalMin = ((totalMin % (12 * 60)) + 12 * 60) % (12 * 60);
  const h = Math.floor(totalMin / 60);
  clockHour.value = h === 0 ? 12 : h;
  clockMinute.value = totalMin % 60;
}

function snapClockToTarget() {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'clock-angle') return;
  sfxMagic();
  clockHour.value = v.targetHour;
  clockMinute.value = v.targetMinute;
}

// ==================== 教具 2：四则混合运算「括号手术台」 ====================
const orderStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'order-surgery') return null;

  const evalRes = evaluateOrderSteps(v.steps);
  const allStepsLocated = surgeryCompletedCount.value >= v.steps.length;
  const currentStep = v.steps[Math.min(surgeryStepIdx.value, v.steps.length - 1)] ?? v.steps[0]!;

  return {
    v,
    evalRes,
    allStepsLocated,
    currentStep
  };
});

function clickOrderChunk(chunk: OrderChunkItem) {
  const stage = orderStage.value;
  if (!stage || stage.allStepsLocated) return;

  surgeryFeedback.value = chunk.nudgeText;
  if (chunk.isTarget) {
    wrongChunkId.value = null;
    sfxMagic();
    const nextDone = surgeryStepIdx.value + 1;
    surgeryCompletedCount.value = Math.max(surgeryCompletedCount.value, nextDone);
    if (nextDone < stage.v.steps.length) {
      surgeryStepIdx.value = nextDone;
    }
  } else {
    wrongChunkId.value = chunk.id;
    sfxNudge();
  }
}

function resetOrderSurgery() {
  sfxTap();
  surgeryStepIdx.value = 0;
  surgeryCompletedCount.value = 0;
  wrongChunkId.value = null;
  surgeryFeedback.value = '';
}

// ==================== 教具 3：小数点左右搬家数位滑轨 ====================
interface RailColumnSlot {
  id: string;
  label: string;
  placePower: number; // 3=千位, 2=百位, 1=十位, 0=个位, -1=十分位, -2=百分位, -3=千分位
  isFraction: boolean;
  digit: string;
  kind: 'normal' | 'pad-zero' | 'trim-zero' | 'empty';
}

const RAIL_COLUMNS: readonly { id: string; label: string; placePower: number; isFraction: boolean }[] = [
  { id: 'p3', label: '千位', placePower: 3, isFraction: false },
  { id: 'p2', label: '百位', placePower: 2, isFraction: false },
  { id: 'p1', label: '十位', placePower: 1, isFraction: false },
  { id: 'p0', label: '个位', placePower: 0, isFraction: false },
  { id: 'p-1', label: '十分位', placePower: -1, isFraction: true },
  { id: 'p-2', label: '百分位', placePower: -2, isFraction: true },
  { id: 'p-3', label: '千分位', placePower: -3, isFraction: true }
] as const;

const decimalStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'decimal-shift') return null;

  const shiftedText = shiftDecimalByPower(v.baseNum, currentShiftPower.value);

  // 计算原始数字每个字符的位权，便于识别“原数字”与“新补出的 0 / 可划掉的末尾 0”
  const [origInt = '0', origFrac = ''] = v.baseNum.split('.');
  const shiftedDigitMap = new Map<number, { ch: string; isOrig: boolean }>();

  // 把原数每一个非空数位按新位权放入 map
  for (let i = 0; i < origInt.length; i += 1) {
    const origPower = origInt.length - 1 - i;
    const newPower = origPower + currentShiftPower.value;
    shiftedDigitMap.set(newPower, { ch: origInt[i]!, isOrig: true });
  }
  for (let j = 0; j < origFrac.length; j += 1) {
    const origPower = -(j + 1);
    const newPower = origPower + currentShiftPower.value;
    shiftedDigitMap.set(newPower, { ch: origFrac[j]!, isOrig: true });
  }

  // 解析规范化后的整数/小数部分，得到每个数位最终真实显示字符
  const [normInt = '0', normFrac = ''] = shiftedText.split('.');
  const finalMap = new Map<number, string>();
  for (let i = 0; i < normInt.length; i += 1) {
    finalMap.set(normInt.length - 1 - i, normInt[i]!);
  }
  for (let j = 0; j < normFrac.length; j += 1) {
    finalMap.set(-(j + 1), normFrac[j]!);
  }

  const slots: RailColumnSlot[] = RAIL_COLUMNS.map((col) => {
    const finalCh = finalMap.get(col.placePower);
    const origInfo = shiftedDigitMap.get(col.placePower);

    if (finalCh !== undefined) {
      // 如果这个 0 不是原数有效位带过来的，就是移位时自动补出的 0
      const isPadZero =
        finalCh === '0' &&
        (!origInfo || (currentShiftPower.value < 0 && col.placePower >= 0 && origInfo.ch !== '0'));
      return {
        ...col,
        digit: finalCh,
        kind: isPadZero ? 'pad-zero' : 'normal'
      };
    }

    // 如果最终最简形式里没有，但原数移过来在这里是个小数末尾 0（例如 480 ÷ 100 的百分位 0）
    if (col.isFraction && origInfo && origInfo.ch === '0') {
      return {
        ...col,
        digit: '0',
        kind: 'trim-zero'
      };
    }

    return {
      ...col,
      digit: '',
      kind: 'empty'
    };
  });

  const hasTrimZero = slots.some((s) => s.kind === 'trim-zero');
  const hasPadZero = slots.some((s) => s.kind === 'pad-zero');

  const netShiftSummary =
    currentShiftPower.value === 0
      ? '原位（未移动）'
      : currentShiftPower.value > 0
        ? `向右移动 ${currentShiftPower.value} 位（×${Math.pow(10, currentShiftPower.value)}）`
        : `向左移动 ${Math.abs(currentShiftPower.value)} 位（÷${Math.pow(10, Math.abs(currentShiftPower.value))}）`;

  return {
    v,
    shiftedText,
    slots,
    hasTrimZero,
    hasPadZero,
    netShiftSummary
  };
});

function isWithinDecimalRailBounds(baseNum: string, nextPower: number): boolean {
  const shifted = shiftDecimalByPower(baseNum, nextPower);
  const [intPart = '0', fracPart = ''] = shifted.split('.');
  const highestPower = intPart.length - 1;
  const lowestPower = fracPart.length > 0 ? -fracPart.length : 0;
  return highestPower <= 3 && lowestPower >= -3;
}

function applyDecimalShift(delta: number, tag: string) {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'decimal-shift') return;
  const nextPower = currentShiftPower.value + delta;
  if (nextPower < -4 || nextPower > 4 || !isWithinDecimalRailBounds(v.baseNum, nextPower)) {
    decimalRailNotice.value = '已到数位轨道边界（千位～千分位）';
    sfxNudge();
    return;
  }
  decimalRailNotice.value = '';
  sfxMagic();
  currentShiftPower.value = nextPower;
  lastShiftDelta.value = delta;
  shiftHistory.value = [...shiftHistory.value, tag];
}

function resetDecimalRail() {
  sfxTap();
  currentShiftPower.value = 0;
  lastShiftDelta.value = 0;
  shiftHistory.value = [];
  decimalRailNotice.value = '';
}

function slotRectX(index: number): number {
  // 整数 4 格（0..3）在小数点左，小数 3 格（4..6）在小数点右，小数点留 26px 宽柱
  return index <= 3 ? 20 + index * 76 : 46 + index * 76;
}
</script>

<template>
  <section class="m13-shell m16-shell" aria-label="四年级动态量角器与运算小数双教具">
    <!-- ==================== 视图 A：关卡地图 ==================== -->
    <template v-if="!activeLevel">
      <header class="m13-card">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="sfxTap(); emit('exit')">
              ← 返回
            </button>
            <div class="m13-title-block">
              <p class="m13-kicker">
                人教版四年级必考实操双教具 · {{ ANGLE_CALC_LEVELS.length }} 关互动实验室
              </p>
              <h2 class="m13-title">动态量角器 · 括号手术台与小数搬家</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ ANGLE_CALC_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ activeChildName }}，旋转透明半圆量角器彻底告别内外圈读反，拨动钟面攻克半点夹角，再到括号手术台与小数点数位滑轨稳拿满分！
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按四年级实操专题筛选">
            <button
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedCategory === 'all' }"
              :aria-selected="selectedCategory === 'all'"
              @click="sfxTap(); selectedCategory = 'all'"
            >
              全部
              <span class="m13-filter-count">{{ categoryCount('all') }}</span>
            </button>
            <button
              v-for="cat in ANGLE_CALC_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedCategory === cat.id }"
              :aria-selected="selectedCategory === cat.id"
              @click="sfxTap(); selectedCategory = cat.id"
            >
              {{ cat.shortLabel }}
              <span class="m13-filter-count">{{ categoryCount(cat.id) }}</span>
            </button>
          </div>
        </div>
      </header>

      <div class="m13-level-grid">
        <button
          v-for="(lvl, idx) in filteredLevels"
          :key="lvl.id"
          type="button"
          class="m13-level-card"
          :class="{ 'is-done': completedIdSet.has(lvl.id) }"
          @click="openLevel(lvl)"
        >
          <div class="m13-level-card-top">
            <span class="m13-pill" :class="categoryBadgeClass(lvl.category)">
              {{ lvl.categoryLabel }}
            </span>
          </div>

          <div>
            <p class="m13-level-card-expr">{{ lvl.cardPreview }}</p>
            <h3 class="m13-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m13-level-card-desc">{{ lvl.story }}</p>
          </div>

          <div class="m13-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m13-pill is-mint">已掌握 ✓</span>
            <span v-else>开始实操 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关互动实验 ==================== -->
    <template v-else>
      <article class="m13-card m13-shell m16-shell">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m13-title-block">
              <div class="m13-topbar-stats">
                <span class="m13-pill" :class="categoryBadgeClass(activeLevel.category)">
                  {{ activeLevel.categoryLabel }}
                </span>
                <span class="m13-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m13-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft m13-btn" @click="resetCurrentLevel">
            ↺ 重置画板
          </button>
        </div>

        <!-- 三步探究进度条 -->
        <div class="m13-step-indicator" aria-label="四年级实操探究步骤">
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：教具实操与规则判断
          </span>
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：数字键盘精确作答
          </span>
          <span class="m13-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 规律复盘
          </span>
        </div>

        <div class="m13-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- ==================== 可视化交互教具舞台 ==================== -->
        <section class="m13-stage-panel" aria-label="四年级数学实操教具画板">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 验证通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- ==================== 教具 1A：动态透明半圆量角器 ==================== -->
            <template v-if="activeLevel.visual.kind === 'protractor' && protractorStage">
              <div class="m16-status-strip">
                <span class="m13-pill" :class="protractorCentered ? 'is-mint' : 'is-amber'">
                  中心点：{{ protractorCentered ? '已对准顶点 ✓' : '待对齐顶点' }}
                </span>
                <span class="m13-pill" :class="protractorTilt === 0 ? 'is-mint' : 'is-sky'">
                  量角器偏转：{{ protractorTilt === 0 ? '0°（已压平 0° 边 ✓）' : `${protractorTilt > 0 ? '+' : ''}${protractorTilt}°` }}
                </span>
                <span class="m13-pill is-violet">
                  高亮圈：{{ ringHighlight === 'inner' ? '内圈（右0°起）' : ringHighlight === 'outer' ? '外圈（左0°起）' : '内外双圈' }}
                </span>
              </div>

              <svg
                class="m16-protractor-svg"
                viewBox="0 0 560 315"
                role="img"
                :aria-label="`${activeLevel.title} 透明半圆量角器画板`"
              >
                <!-- 待测角（固定在画布上） -->
                <path :d="protractorStage.sectorPath" fill="var(--m16-angle-fill)" />

                <!-- 辅助 90° 直角参考线与 0° 起量箭头 -->
                <g v-if="showAssist">
                  <line
                    :x1="PRO_CX"
                    :y1="PRO_CY"
                    :x2="PRO_CX"
                    :y2="PRO_CY - 210"
                    stroke="var(--m16-guide-90)"
                    stroke-width="1.8"
                    stroke-dasharray="6 5"
                  />
                  <text
                    :x="PRO_CX"
                    :y="PRO_CY - 216"
                    text-anchor="middle"
                    font-size="11.5"
                    font-weight="900"
                    fill="var(--m16-guide-90)"
                  >
                    90° 直角线（小于它是锐角，大于它是钝角）
                  </text>
                  <path
                    :d="protractorStage.guideArcPath"
                    fill="none"
                    stroke="var(--m16-ray-zero)"
                    stroke-width="2.4"
                    stroke-dasharray="5 4"
                  />
                </g>

                <!-- 角的始边（0° 边，橙色醒目） -->
                <line
                  :x1="PRO_CX"
                  :y1="PRO_CY"
                  :x2="protractorStage.zeroEnd.x"
                  :y2="protractorStage.zeroEnd.y"
                  stroke="var(--m16-ray-zero)"
                  stroke-width="3.6"
                  stroke-linecap="round"
                />
                <!-- 角的终边（读数边，珊瑚红醒目） -->
                <line
                  :x1="PRO_CX"
                  :y1="PRO_CY"
                  :x2="protractorStage.termEnd.x"
                  :y2="protractorStage.termEnd.y"
                  stroke="var(--m16-ray-term)"
                  stroke-width="3.6"
                  stroke-linecap="round"
                />

                <!-- 角的名称与防剧透标注（答题前严格只显示 ?°） -->
                <text
                  :x="protractorStage.badgePos.x"
                  :y="protractorStage.badgePos.y"
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-size="14"
                  font-weight="900"
                  fill="var(--m13-svg-ink)"
                  class="m13-svg-caption"
                >
                  {{ solved ? `${protractorStage.v.angleName} = ${protractorStage.truth.readingDeg}°` : `${protractorStage.v.angleName} = ?°` }}
                </text>

                <!-- 角顶点 -->
                <circle
                  :cx="PRO_CX"
                  :cy="PRO_CY"
                  r="5.5"
                  fill="var(--m16-ray-term)"
                  stroke="#ffffff"
                  stroke-width="1.8"
                />

                <!-- 可平移 + 可旋转的透明半圆量角器本体 -->
                <g class="m16-protractor-group" :transform="protractorStage.transform">
                  <!-- 半圆透明外壳 -->
                  <path
                    :d="`M ${PRO_CX - PRO_R_OUT} ${PRO_CY} A ${PRO_R_OUT} ${PRO_R_OUT} 0 0 1 ${PRO_CX + PRO_R_OUT} ${PRO_CY} Z`"
                    fill="var(--m16-pro-glass)"
                    stroke="var(--m16-pro-rim)"
                    stroke-width="2"
                  />
                  <!-- 内圈半圆镂空弧线 -->
                  <path
                    :d="`M ${PRO_CX - PRO_R_IN} ${PRO_CY} A ${PRO_R_IN} ${PRO_R_IN} 0 0 1 ${PRO_CX + PRO_R_IN} ${PRO_CY}`"
                    fill="none"
                    stroke="var(--m16-pro-inner)"
                    :stroke-width="ringHighlight === 'inner' ? 2.4 : 1.2"
                    :opacity="ringHighlight === 'outer' ? 0.35 : 0.9"
                  />
                  <!-- 外圈半圆加强弧 -->
                  <path
                    :d="`M ${PRO_CX - PRO_R_OUT + 18} ${PRO_CY} A ${PRO_R_OUT - 18} ${PRO_R_OUT - 18} 0 0 1 ${PRO_CX + PRO_R_OUT - 18} ${PRO_CY}`"
                    fill="none"
                    stroke="var(--m16-pro-outer)"
                    :stroke-width="ringHighlight === 'outer' ? 2.2 : 1"
                    :opacity="ringHighlight === 'inner' ? 0.25 : 0.75"
                  />
                  <!-- 0°–180° 基线与中心十字准星 -->
                  <line
                    :x1="PRO_CX - PRO_R_OUT"
                    :y1="PRO_CY"
                    :x2="PRO_CX + PRO_R_OUT"
                    :y2="PRO_CY"
                    stroke="var(--m16-pro-rim)"
                    stroke-width="1.6"
                  />
                  <line
                    :x1="PRO_CX"
                    :y1="PRO_CY - 14"
                    :x2="PRO_CX"
                    :y2="PRO_CY + 10"
                    stroke="var(--m16-pro-rim)"
                    stroke-width="1.6"
                  />
                  <circle
                    :cx="PRO_CX"
                    :cy="PRO_CY"
                    r="8"
                    fill="none"
                    stroke="var(--m16-pro-rim)"
                    stroke-width="1.8"
                  />

                  <!-- 181 条标准刻度线（1° / 5° / 10°） -->
                  <line
                    v-for="tk in PROTRACTOR_TICKS"
                    :key="`tk-${tk.deg}`"
                    :x1="tk.x1"
                    :y1="tk.y1"
                    :x2="tk.x2"
                    :y2="tk.y2"
                    stroke="var(--m16-pro-tick)"
                    :stroke-width="tk.isMajor ? 1.8 : tk.isMid ? 1.3 : 0.75"
                    :opacity="tk.isMajor ? 0.95 : tk.isMid ? 0.8 : 0.48"
                  />

                  <!-- 外圈刻度数字（左侧 0° → 右侧 180°） -->
                  <g :opacity="ringHighlight === 'inner' ? 0.22 : 1">
                    <text
                      v-for="lb in PROTRACTOR_LABELS"
                      :key="`out-${lb.deg}`"
                      :x="lb.ox"
                      :y="lb.oy"
                      text-anchor="middle"
                      dominant-baseline="middle"
                      :font-size="ringHighlight === 'outer' ? 11.5 : 10"
                      font-weight="900"
                      fill="var(--m16-pro-outer)"
                    >
                      {{ lb.outerText }}
                    </text>
                  </g>

                  <!-- 内圈刻度数字（右侧 0° → 左侧 180°） -->
                  <g :opacity="ringHighlight === 'outer' ? 0.22 : 1">
                    <text
                      v-for="lb in PROTRACTOR_LABELS"
                      :key="`in-${lb.deg}`"
                      :x="lb.ix"
                      :y="lb.iy"
                      text-anchor="middle"
                      dominant-baseline="middle"
                      :font-size="ringHighlight === 'inner' ? 11.5 : 10"
                      font-weight="900"
                      fill="var(--m16-pro-inner)"
                    >
                      {{ lb.innerText }}
                    </text>
                  </g>

                  <!-- 左右 0° 提示铭牌 -->
                  <text
                    :x="PRO_CX - PRO_R_OUT + 12"
                    :y="PRO_CY + 20"
                    text-anchor="start"
                    font-size="11"
                    font-weight="900"
                    fill="var(--m16-pro-outer)"
                  >
                    外圈 0° 在左
                  </text>
                  <text
                    :x="PRO_CX + PRO_R_OUT - 12"
                    :y="PRO_CY + 20"
                    text-anchor="end"
                    font-size="11"
                    font-weight="900"
                    fill="var(--m16-pro-inner)"
                  >
                    内圈 0° 在右
                  </text>
                </g>
              </svg>

              <!-- 量角器操作控制台 -->
              <div class="m16-control-bar" role="group" aria-label="量角器对齐与旋转操作">
                <button
                  type="button"
                  class="m16-tool-btn"
                  :class="{ 'is-active-mint': protractorCentered }"
                  @click="alignProtractorCenter"
                >
                  🎯 对齐中心点
                </button>
                <button type="button" class="m16-tool-btn" @click="rotateProtractor(-15)">
                  ↺ 逆时针 -15°
                </button>
                <button type="button" class="m16-tool-btn" @click="rotateProtractor(-5)">
                  ↺ -5°
                </button>
                <button type="button" class="m16-tool-btn" @click="rotateProtractor(5)">
                  ↻ +5°
                </button>
                <button type="button" class="m16-tool-btn" @click="rotateProtractor(15)">
                  ↻ 顺时针 +15°
                </button>
                <button
                  type="button"
                  class="m16-tool-btn"
                  :class="{ 'is-active-mint': protractorStage.isAligned }"
                  @click="snapProtractorZero"
                >
                  📐 一键对齐 0° 边
                </button>
              </div>

              <div class="m16-control-bar" role="group" aria-label="切换量角器内圈或外圈高亮">
                <button
                  type="button"
                  class="m16-tool-btn"
                  :class="{ 'is-active-inner': ringHighlight === 'inner' }"
                  @click="setRingFocus('inner')"
                >
                  🔍 高亮内圈（右 0° 起）
                </button>
                <button
                  type="button"
                  class="m16-tool-btn"
                  :class="{ 'is-active-outer': ringHighlight === 'outer' }"
                  @click="setRingFocus('outer')"
                >
                  🔍 高亮外圈（左 0° 起）
                </button>
                <button
                  type="button"
                  class="m16-tool-btn"
                  :class="{ 'is-active-mint': ringHighlight === 'both' }"
                  @click="setRingFocus('both')"
                >
                  双圈同显
                </button>
              </div>
            </template>

            <!-- ==================== 教具 1B：12 刻度钟面夹角 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'clock-angle' && clockStage">
              <div class="m16-clock-layout">
                <svg
                  class="m16-clock-svg"
                  viewBox="0 0 320 320"
                  role="img"
                  :aria-label="`${activeLevel.title} 12 刻度交互钟面`"
                >
                  <!-- 外圈表壳 -->
                  <circle
                    :cx="CLOCK_CX"
                    :cy="CLOCK_CY"
                    :r="CLOCK_R"
                    fill="var(--m16-clock-face)"
                    stroke="var(--m16-clock-rim)"
                    stroke-width="4"
                  />

                  <!-- 较小夹角底色扇形 -->
                  <path v-if="clockStage.wedgePath" :d="clockStage.wedgePath" fill="var(--m16-clock-sector)" />

                  <!-- 每大格 30° 扇形辅助切分弧（不标总和，绝不剧透答案！） -->
                  <g v-if="showAssist">
                    <g v-for="sl in clockStage.slices" :key="sl.key">
                      <path
                        :d="sl.path"
                        :fill="sl.isHalf ? 'var(--m16-clock-sector-alt)' : 'var(--m16-clock-sector)'"
                        stroke="var(--m16-clock-rim)"
                        stroke-width="1.2"
                        stroke-dasharray="4 3"
                      />
                      <text
                        v-if="sl.label"
                        :x="sl.lx"
                        :y="sl.ly"
                        text-anchor="middle"
                        dominant-baseline="middle"
                        font-size="10.5"
                        font-weight="900"
                        fill="var(--m13-svg-ink)"
                      >
                        {{ sl.label }}
                      </text>
                    </g>
                  </g>

                  <!-- 60 分钟刻度线 -->
                  <line
                    v-for="mt in CLOCK_MIN_TICKS"
                    :key="`cmt-${mt.idx}`"
                    :x1="mt.x1"
                    :y1="mt.y1"
                    :x2="mt.x2"
                    :y2="mt.y2"
                    stroke="var(--m16-pro-tick)"
                    :stroke-width="mt.isHour ? 2.4 : 1"
                    :opacity="mt.isHour ? 0.92 : 0.45"
                  />

                  <!-- 1~12 小时数字 -->
                  <text
                    v-for="cn in CLOCK_NUMBERS"
                    :key="`cnum-${cn.num}`"
                    :x="cn.x"
                    :y="cn.y"
                    text-anchor="middle"
                    dominant-baseline="middle"
                    font-size="16"
                    font-weight="900"
                    fill="var(--m13-svg-ink)"
                  >
                    {{ cn.num }}
                  </text>

                  <!-- 中心夹角标注（答题前严格只写 ?°，通关后才显示真实度数） -->
                  <text
                    v-if="clockStage.wedgePath"
                    :x="clockStage.badgePos.x"
                    :y="clockStage.badgePos.y"
                    text-anchor="middle"
                    dominant-baseline="middle"
                    font-size="14"
                    font-weight="900"
                    class="m13-svg-caption"
                  >
                    {{ solved ? `${clockStage.currentAngle}°` : '?°' }}
                  </text>

                  <!-- 分针（长蓝色） -->
                  <g
                    class="m16-clock-hand"
                    :transform="`rotate(${clockStage.minuteDeg}, ${CLOCK_CX}, ${CLOCK_CY})`"
                  >
                    <line
                      :x1="CLOCK_CX"
                      :y1="CLOCK_CY + 14"
                      :x2="CLOCK_CX"
                      :y2="CLOCK_CY - 94"
                      stroke="var(--m16-clock-min-hand)"
                      stroke-width="4.5"
                      stroke-linecap="round"
                    />
                  </g>

                  <!-- 时针（短红色） -->
                  <g
                    class="m16-clock-hand"
                    :transform="`rotate(${clockStage.hourDeg}, ${CLOCK_CX}, ${CLOCK_CY})`"
                  >
                    <line
                      :x1="CLOCK_CX"
                      :y1="CLOCK_CY + 10"
                      :x2="CLOCK_CX"
                      :y2="CLOCK_CY - 66"
                      stroke="var(--m16-clock-hour-hand)"
                      stroke-width="6.5"
                      stroke-linecap="round"
                    />
                  </g>

                  <circle
                    :cx="CLOCK_CX"
                    :cy="CLOCK_CY"
                    r="6"
                    fill="var(--m13-svg-ink)"
                    stroke="#ffffff"
                    stroke-width="2"
                  />
                </svg>

                <div class="m16-clock-panel">
                  <span class="m13-pill" :class="clockStage.isAtTarget ? 'is-mint' : 'is-sky'" style="align-self: center">
                    {{ clockStage.isAtTarget ? `已拨到题目时刻 ${clockStage.v.timeLabel} ✓` : `题目时刻：${clockStage.v.timeLabel}` }}
                  </span>
                  <p class="m16-clock-readout">{{ clockStage.formattedTime }}</p>
                  <p class="m16-clock-note">{{ clockStage.handDesc }}</p>

                  <div class="m16-control-bar" role="group" aria-label="拨动时针与分针">
                    <button type="button" class="m16-tool-btn" @click="adjustClockHour(-1)">
                      −1 小时
                    </button>
                    <button type="button" class="m16-tool-btn" @click="adjustClockHour(1)">
                      +1 小时
                    </button>
                    <button type="button" class="m16-tool-btn" @click="adjustClockMinute(-30)">
                      −30 分钟
                    </button>
                    <button type="button" class="m16-tool-btn" @click="adjustClockMinute(30)">
                      +30 分钟
                    </button>
                  </div>

                  <button
                    type="button"
                    class="m16-tool-btn"
                    :class="{ 'is-active-mint': clockStage.isAtTarget }"
                    @click="snapClockToTarget"
                  >
                    🕒 拨到题目时刻 {{ clockStage.v.timeLabel }}
                  </button>
                </div>
              </div>
            </template>

            <!-- ==================== 教具 2：四则混合运算「括号手术台」 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'order-surgery' && orderStage">
              <div class="m16-surgery-board">
                <div class="m16-expr-hero">
                  <span class="m13-pill is-amber">
                    {{ orderStage.allStepsLocated ? '全部手术顺序已排好 ✓（动手算结果吧）' : `正在定位：第 ${surgeryStepIdx + 1} 步先算谁？` }}
                  </span>
                  <div class="m16-expr-code">
                    {{ orderStage.allStepsLocated ? orderStage.v.rawExpression : orderStage.currentStep.expressionBefore }}
                  </div>
                  <p v-if="!orderStage.allStepsLocated" class="m16-surgery-prompt">
                    👇 点击下方算式片段，给「下一步应该先算的部分」画上绿色手术下划线：
                  </p>

                  <div
                    v-if="!orderStage.allStepsLocated"
                    class="m16-chunk-row"
                    role="group"
                    aria-label="选择当前应先计算的算式片段"
                  >
                    <button
                      v-for="chunk in orderStage.currentStep.clickableChunks"
                      :key="`${orderStage.currentStep.id}-${chunk.id}`"
                      type="button"
                      class="m16-chunk-btn"
                      :class="{ 'is-wrong': wrongChunkId === chunk.id }"
                      @click="clickOrderChunk(chunk)"
                    >
                      {{ chunk.text }}
                    </button>
                  </div>

                  <div class="m16-control-bar">
                    <button
                      v-if="surgeryCompletedCount > 0"
                      type="button"
                      class="m16-tool-btn"
                      @click="resetOrderSurgery"
                    >
                      ↺ 重新演练手术顺序
                    </button>
                  </div>
                </div>

                <div
                  v-if="surgeryFeedback"
                  class="m13-banner"
                  :class="wrongChunkId ? 'is-warn' : 'is-good'"
                  role="status"
                  aria-live="polite"
                >
                  {{ surgeryFeedback }}
                </div>

                <!-- 剥洋葱逐层手术记录（答题前隐藏真实得数，用 [?] 保护不剧透） -->
                <div class="m16-surgery-log" aria-label="四则运算手术步骤清单">
                  <div
                    v-for="(st, sIdx) in orderStage.v.steps"
                    :key="st.id"
                    class="m16-surgery-step-row"
                    :class="{
                      'is-done': sIdx < surgeryCompletedCount || solved,
                      'is-current': !orderStage.allStepsLocated && sIdx === surgeryStepIdx
                    }"
                  >
                    <div>
                      <strong>第 {{ sIdx + 1 }} 步：</strong>
                      <template v-if="sIdx < surgeryCompletedCount || solved">
                        先算
                        <span class="m16-underline-highlight">{{ st.highlightExpr }}</span>
                        <template v-if="solved">
                          = {{ orderStage.evalRes.stepValues[sIdx] }}
                        </template>
                        <template v-else>
                          = [ ? ]
                        </template>
                      </template>
                      <template v-else>
                        待点选定位…
                      </template>
                    </div>
                    <span class="m13-pill" :class="sIdx < surgeryCompletedCount || solved ? 'is-mint' : ''">
                      {{ sIdx < surgeryCompletedCount || solved ? st.ruleTag : '等待手术刀' }}
                    </span>
                  </div>
                </div>

                <div v-if="showAssist" class="m16-rule-box" role="note">
                  🩺 <strong>括号手术台铁律：</strong>
                  ① 既有小括号 <code>( )</code> 又有中括号 <code>[ ]</code> 时，先算最里层小括号，再算中括号；
                  ② 去掉括号后，先乘除、后加减；
                  ③ 只有加减或只有乘除（同级运算），必须<strong>从左往右</strong>依次计算！
                </div>
              </div>
            </template>

            <!-- ==================== 教具 3：小数点左右搬家数位滑轨 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'decimal-shift' && decimalStage">
              <div class="m16-rail-board">
                <div class="m16-status-strip">
                  <span class="m13-pill is-sky">原数：{{ decimalStage.v.baseNum }}</span>
                  <span v-if="decimalStage.v.unitConversion" class="m13-pill is-amber">
                    {{ decimalStage.v.unitConversion.rateText }}
                  </span>
                  <span class="m13-pill is-mint">
                    当前移位：{{ decimalStage.netShiftSummary }}
                  </span>
                </div>

                <!-- 7 位数位轨道 SVG -->
                <svg
                  class="m16-rail-svg"
                  viewBox="0 0 600 176"
                  role="img"
                  :aria-label="`${activeLevel.title} 小数点数位搬家滑轨`"
                >
                  <!-- 整数部分 / 小数部分顶部标签 -->
                  <rect
                    x="20"
                    y="8"
                    width="298"
                    height="24"
                    rx="12"
                    fill="var(--m16-rail-int-bg)"
                    stroke="var(--m16-rail-int-bd)"
                    stroke-width="1.2"
                  />
                  <text
                    x="169"
                    y="24"
                    text-anchor="middle"
                    font-size="11.5"
                    font-weight="900"
                    fill="var(--m16-rail-int-ink)"
                  >
                    整数部分（千·百·十·个位，越往左数位越大）
                  </text>

                  <rect
                    x="350"
                    y="8"
                    width="226"
                    height="24"
                    rx="12"
                    fill="var(--m16-rail-frac-bg)"
                    stroke="var(--m16-rail-frac-bd)"
                    stroke-width="1.2"
                  />
                  <text
                    x="463"
                    y="24"
                    text-anchor="middle"
                    font-size="11.5"
                    font-weight="900"
                    fill="var(--m16-rail-frac-ink)"
                  >
                    小数部分（十分 / 百分 / 千分位）
                  </text>

                  <!-- 小数点跳跃轨迹弧线（操作后实时动画） -->
                  <g v-if="lastShiftDelta !== 0">
                    <path
                      :d="
                        lastShiftDelta > 0
                          ? 'M 288 54 Q 334 30 380 54'
                          : 'M 380 54 Q 334 30 288 54'
                      "
                      fill="none"
                      :stroke="lastShiftDelta > 0 ? 'var(--m16-rail-arc-right)' : 'var(--m16-rail-arc-left)'"
                      stroke-width="2.8"
                      stroke-dasharray="5 3"
                    />
                    <polygon
                      :points="lastShiftDelta > 0 ? '374,47 384,55 372,58' : '294,47 284,55 296,58'"
                      :fill="lastShiftDelta > 0 ? 'var(--m16-rail-arc-right)' : 'var(--m16-rail-arc-left)'"
                    />
                    <text
                      x="334"
                      y="46"
                      text-anchor="middle"
                      font-size="11"
                      font-weight="900"
                      :fill="lastShiftDelta > 0 ? 'var(--m16-rail-arc-right)' : 'var(--m16-rail-arc-left)'"
                    >
                      {{ lastShiftDelta > 0 ? `右移 ${lastShiftDelta} 位` : `左移 ${Math.abs(lastShiftDelta)} 位` }}
                    </text>
                  </g>

                  <!-- 7 个数位格子 -->
                  <g v-for="(slot, sIdx) in decimalStage.slots" :key="slot.id">
                    <rect
                      :x="slotRectX(sIdx)"
                      y="62"
                      width="68"
                      height="84"
                      rx="14"
                      :fill="
                        slot.kind === 'pad-zero'
                          ? 'var(--m16-rail-pad0-bg)'
                          : slot.kind === 'trim-zero'
                            ? 'var(--m16-rail-trim0-bg)'
                            : slot.isFraction
                              ? 'var(--m16-rail-frac-bg)'
                              : 'var(--m16-rail-int-bg)'
                      "
                      :stroke="
                        slot.kind === 'pad-zero'
                          ? 'var(--m16-rail-pad0-bd)'
                          : slot.kind === 'trim-zero'
                            ? 'var(--m16-rail-trim0-bd)'
                            : slot.isFraction
                              ? 'var(--m16-rail-frac-bd)'
                              : 'var(--m16-rail-int-bd)'
                      "
                      :stroke-dasharray="slot.kind === 'trim-zero' ? '4 3' : undefined"
                      stroke-width="1.8"
                    />

                    <!-- 数位名称 -->
                    <text
                      :x="slotRectX(sIdx) + 34"
                      y="80"
                      text-anchor="middle"
                      font-size="11"
                      font-weight="800"
                      fill="var(--m13-svg-muted)"
                    >
                      {{ slot.label }}
                    </text>

                    <!-- 数字字符 -->
                    <text
                      v-if="slot.digit"
                      :x="slotRectX(sIdx) + 34"
                      y="118"
                      text-anchor="middle"
                      dominant-baseline="middle"
                      font-size="30"
                      font-weight="900"
                      :fill="
                        slot.kind === 'pad-zero'
                          ? 'var(--m16-rail-pad0-ink)'
                          : slot.kind === 'trim-zero'
                            ? 'var(--m16-rail-trim0-ink)'
                            : 'var(--m13-svg-ink)'
                      "
                      class="m16-rail-digit-anim"
                    >
                      {{ slot.digit }}
                    </text>

                    <!-- 划掉末尾 0 的视觉斜线 -->
                    <line
                      v-if="slot.kind === 'trim-zero'"
                      :x1="slotRectX(sIdx) + 20"
                      y1="130"
                      :x2="slotRectX(sIdx) + 48"
                      y2="102"
                      stroke="var(--m16-rail-trim0-bd)"
                      stroke-width="3"
                      stroke-linecap="round"
                    />

                    <!-- 底部语义小标签（补 0 / 去末尾 0） -->
                    <text
                      v-if="slot.kind === 'pad-zero'"
                      :x="slotRectX(sIdx) + 34"
                      y="162"
                      text-anchor="middle"
                      font-size="10.5"
                      font-weight="900"
                      fill="var(--m16-rail-pad0-ink)"
                    >
                      自动补 0
                    </text>
                    <text
                      v-else-if="slot.kind === 'trim-zero'"
                      :x="slotRectX(sIdx) + 34"
                      y="162"
                      text-anchor="middle"
                      font-size="10.5"
                      font-weight="900"
                      fill="var(--m16-rail-trim0-ink)"
                    >
                      末尾 0 可去
                    </text>
                  </g>

                  <!-- 固定小红点（小数点门柱） -->
                  <circle cx="334" cy="126" r="8" fill="var(--m16-rail-dot)" />
                  <text
                    x="334"
                    y="156"
                    text-anchor="middle"
                    font-size="10.5"
                    font-weight="900"
                    fill="var(--m16-rail-dot)"
                  >
                    小数点
                  </text>
                </svg>

                <!-- 实操移位按钮（严格采用单步/常用移位，支持连续叠加探索） -->
                <div class="m16-shift-btn-grid" role="group" aria-label="小数点左右移位按钮">
                  <button
                    type="button"
                    class="m16-shift-btn is-left"
                    :disabled="currentShiftPower <= -3"
                    @click="applyDecimalShift(-2, '÷100')"
                  >
                    <span>⬅ ÷100</span>
                    <span>左移 2 位</span>
                  </button>
                  <button
                    type="button"
                    class="m16-shift-btn is-left"
                    :disabled="currentShiftPower <= -4"
                    @click="applyDecimalShift(-1, '÷10')"
                  >
                    <span>⬅ ÷10</span>
                    <span>左移 1 位</span>
                  </button>
                  <button
                    type="button"
                    class="m16-shift-btn is-right"
                    :disabled="currentShiftPower >= 4"
                    @click="applyDecimalShift(1, '×10')"
                  >
                    <span>×10 ➡</span>
                    <span>右移 1 位</span>
                  </button>
                  <button
                    type="button"
                    class="m16-shift-btn is-right"
                    :disabled="currentShiftPower >= 3"
                    @click="applyDecimalShift(2, '×100')"
                  >
                    <span>×100 ➡</span>
                    <span>右移 2 位</span>
                  </button>
                </div>

                <div class="m16-control-bar">
                  <button
                    type="button"
                    class="m16-tool-btn"
                    :disabled="currentShiftPower === 0"
                    @click="resetDecimalRail"
                  >
                    ↺ 复位到原数 {{ decimalStage.v.baseNum }}
                  </button>
                </div>

                <div
                  v-if="decimalRailNotice"
                  class="m13-banner is-warn"
                  role="status"
                  aria-live="polite"
                >
                  {{ decimalRailNotice }}
                </div>

                <!-- 实时滑轨读数指标条 -->
                <div class="m16-rail-metrics">
                  <div class="m16-rail-metric">
                    <span class="m16-rail-metric-label">操作记录</span>
                    <span class="m16-rail-metric-val">
                      {{ shiftHistory.length > 0 ? shiftHistory.join(' → ') : '尚未点击移位' }}
                    </span>
                  </div>
                  <div class="m16-rail-metric">
                    <span class="m16-rail-metric-label">补 0 / 去 0 观察</span>
                    <span class="m16-rail-metric-val">
                      {{
                        decimalStage.hasTrimZero
                          ? '末尾 0 已标出可化简'
                          : decimalStage.hasPadZero
                            ? '空缺数位已自动补 0'
                            : '数位刚好对齐'
                      }}
                    </span>
                  </div>
                  <div class="m16-rail-metric">
                    <span class="m16-rail-metric-label">当前滑轨化简读数</span>
                    <span class="m16-rail-metric-val">{{ decimalStage.shiftedText }}</span>
                  </div>
                </div>

                <div v-if="showAssist" class="m16-rule-box" role="note">
                  🧭 <strong>小数点搬家口诀：</strong>
                  乘 10 / 100 / 1000（大单位换小单位）→ 小数点向<strong>右</strong>移 1 / 2 / 3 位，位数不够末尾补 0；
                  除以 10 / 100 / 1000（小单位换大单位）→ 小数点向<strong>左</strong>移 1 / 2 / 3 位，位数不够前面补 0，小数末尾的 0 可去掉！
                </div>
              </div>
            </template>

            <div class="m13-toolbar-row">
              <button type="button" class="btn btn-soft m13-btn" @click="toggleAssist">
                {{ showAssist ? activeLevel.assistActiveLabel : activeLevel.assistBtnLabel }}
              </button>
            </div>
          </div>

          <!-- ==================== Step 1：3 选 1 规则与防坑判断 ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m13-option-grid" role="radiogroup" aria-label="选择第 1 步策略判断">
            <button
              v-for="(opt, oIdx) in activeLevel.step1Options"
              :key="opt.id"
              type="button"
              role="radio"
              class="m13-option-btn"
              :class="{
                'is-correct': step1Verified && opt.isCorrect,
                'is-wrong': !step1Verified && selectedOptionId === opt.id && !opt.isCorrect,
                'is-selected': !step1Verified && selectedOptionId === opt.id && opt.isCorrect
              }"
              :aria-checked="selectedOptionId === opt.id"
              :disabled="step1Verified"
              @click="chooseStep1Option(opt)"
            >
              <div class="m13-option-head">
                <span class="m13-option-tag">{{ optionLetter(oIdx) }}</span>
                <span>{{ opt.label }}</span>
              </div>
            </button>
          </div>

          <div
            v-if="step1Feedback"
            class="m13-banner"
            :class="step1Verified ? 'is-good' : 'is-warn'"
            role="status"
            aria-live="polite"
          >
            {{ step1Feedback }}
          </div>
        </section>

        <!-- ==================== Step 2：0 系统键盘 · 复用 MathNumericKeypad ==================== -->
        <section v-if="step1Verified" class="m13-shell" aria-label="第 2 步数字键盘作答">
          <MathNumericKeypad
            :model-value="answerInput"
            :label="activeLevel.step2Label"
            :unit="activeLevel.step2Unit"
            :placeholder="activeLevel.step2Placeholder"
            :disabled="solved"
            :invalid="Boolean(answerCheck && !answerCheck.ok)"
            :allow-decimal="activeLevel.allowDecimal"
            submit-label="提交验证"
            :input-id="`angcalc-keypad-${activeLevel.id}`"
            @update:model-value="handleAnswerUpdate"
            @submit="submitAnswer"
          />

          <div v-if="!solved" class="m13-action-row">
            <button
              type="button"
              class="btn btn-soft m13-btn"
              @click="sfxTap(); showHint = !showHint"
            >
              {{ showHint ? '收起思路提示' : '💡 思路锦囊（不剧透）' }}
            </button>
          </div>

          <div v-if="showHint && !solved" class="m13-banner is-hint" role="note">
            <strong>💡 思路锦囊：</strong>{{ activeLevel.hint }}
          </div>

          <div
            v-if="answerCheck && !answerCheck.ok"
            class="m13-banner is-warn"
            role="status"
            aria-live="polite"
          >
            {{ answerCheck.feedback }}
          </div>
        </section>

        <!-- ==================== Step 3：过关规律复盘 ==================== -->
        <section
          v-if="solved"
          class="m13-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m13-topbar">
            <strong style="font-size: 1.08rem">
              🎉 挑战成功！{{ activeLevel.verifiedFormula }}
            </strong>
            <div class="m13-topbar-stats">
              <span v-if="!hasMistakeInLevel" class="m13-pill is-sky">一次通关 ✨</span>
              <span class="m13-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
            </div>
          </div>

          <ul class="m13-breakdown-list">
            <li v-for="(stepText, sIdx) in activeLevel.breakdownSteps" :key="sIdx">
              <strong>要点 {{ sIdx + 1 }}：</strong>{{ stepText }}
            </li>
          </ul>

          <div class="m13-action-row">
            <button
              v-if="nextLevel"
              type="button"
              class="btn btn-primary m13-btn"
              @click="openLevel(nextLevel)"
            >
              挑战下一关：{{ nextLevel.title }} →
            </button>
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              返回关卡地图
            </button>
          </div>
        </section>
      </article>
    </template>
  </section>
</template>
