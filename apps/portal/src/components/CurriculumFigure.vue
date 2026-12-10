<script setup lang="ts">
import type { CurriculumDiagramVisual } from '../types/game';

const props = defineProps<{
  visual: CurriculumDiagramVisual;
}>();

function lbl(key: string, fallback = ''): string {
  return props.visual.labels[key] ?? fallback;
}
</script>

<template>
  <figure class="cur-figure" :aria-label="lbl('caption', '题目示意图')">
    <!-- 1. 长方形折纸求未知角 -->
    <svg
      v-if="visual.scene === 'rect-fold-angle'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="长方形折纸示意图"
    >
      <rect x="34" y="24" width="292" height="136" rx="8" class="cur-svg-paper" />
      <!-- 折痕 -->
      <line x1="176" y1="160" x2="278" y2="24" class="cur-svg-fold" />
      <!-- 折起后的三角形边 -->
      <polygon points="176,160 278,24 236,158" class="cur-svg-accent-fill" />
      <!-- 原始被折部分的虚线轮廓 -->
      <polyline points="278,24 326,24 326,160 176,160" class="cur-svg-dash" />
      <!-- 标注角 -->
      <path d="M 140 160 A 36 36 0 0 1 196 132" class="cur-svg-arc-1" />
      <text x="122" y="142" class="cur-svg-text-strong">{{ lbl('angle1', '∠1') }}</text>
      <path d="M 197 132 A 34 34 0 0 1 210 159" class="cur-svg-arc-2" />
      <text x="218" y="138" class="cur-svg-text-accent">{{ lbl('angle2', '∠2 = ?') }}</text>
      <text x="46" y="48" class="cur-svg-note">{{ lbl('note', '折叠后重合的两个角大小相等') }}</text>
    </svg>

    <!-- 2. 钟面夹角 -->
    <svg
      v-else-if="visual.scene === 'clock-angle'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="钟面夹角示意图"
    >
      <circle cx="115" cy="95" r="72" class="cur-svg-paper" />
      <circle cx="115" cy="95" r="4" class="cur-svg-dot" />
      <text x="108" y="38" class="cur-svg-small">12</text>
      <text x="171" y="99" class="cur-svg-small">3</text>
      <text x="111" y="159" class="cur-svg-small">6</text>
      <text x="53" y="99" class="cur-svg-small">9</text>
      <!-- 分针指 12 -->
      <line x1="115" y1="95" x2="115" y2="42" class="cur-svg-stroke-main" />
      <!-- 时针示意 -->
      <line x1="115" y1="95" x2="154" y2="118" class="cur-svg-stroke-accent" />
      <path d="M 115 66 A 29 29 0 0 1 140 110" class="cur-svg-arc-2" />
      <text x="210" y="76" class="cur-svg-text-strong">{{ lbl('time1', '钟面 12 大格') }}</text>
      <text x="210" y="104" class="cur-svg-note">{{ lbl('time2', '整圈 360°') }}</text>
      <text x="210" y="130" class="cur-svg-note">{{ lbl('note', '注意时针会随分针慢慢走动') }}</text>
    </svg>

    <!-- 3. 三角形与内角 -->
    <svg
      v-else-if="visual.scene === 'triangle-angles'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="三角形示意图"
    >
      <polygon points="180,26 70,156 290,156" class="cur-svg-paper" />
      <text x="166" y="54" class="cur-svg-text-accent">{{ lbl('top', '顶角') }}</text>
      <text x="90" y="148" class="cur-svg-text-strong">{{ lbl('left', '∠A') }}</text>
      <text x="242" y="148" class="cur-svg-text-strong">{{ lbl('right', '∠B') }}</text>
      <text x="164" y="176" class="cur-svg-note">{{ lbl('bottom', '') }}</text>
    </svg>

    <!-- 4. 等腰三角形分类讨论 -->
    <svg
      v-else-if="visual.scene === 'isosceles-cases'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="等腰三角形两种情况示意图"
    >
      <!-- 情况 A：已知角是顶角 -->
      <polygon points="95,28 38,148 152,148" class="cur-svg-paper" />
      <line x1="60" y1="88" x2="72" y2="94" class="cur-svg-stroke-accent" />
      <line x1="130" y1="88" x2="118" y2="94" class="cur-svg-stroke-accent" />
      <text x="84" y="74" class="cur-svg-text-accent">{{ lbl('caseATop', '70°') }}</text>
      <text x="52" y="140" class="cur-svg-small">?</text>
      <text x="130" y="140" class="cur-svg-small">?</text>
      <text x="42" y="172" class="cur-svg-note">{{ lbl('caseALabel', '情况①：作顶角') }}</text>

      <!-- 情况 B：已知角是底角 -->
      <polygon points="265,36 202,148 328,148" class="cur-svg-paper" />
      <line x1="228" y1="90" x2="240" y2="96" class="cur-svg-stroke-accent" />
      <line x1="302" y1="90" x2="290" y2="96" class="cur-svg-stroke-accent" />
      <text x="261" y="76" class="cur-svg-small">?</text>
      <text x="216" y="140" class="cur-svg-text-accent">{{ lbl('caseBBottom', '70°') }}</text>
      <text x="292" y="140" class="cur-svg-text-accent">{{ lbl('caseBBottom', '70°') }}</text>
      <text x="210" y="172" class="cur-svg-note">{{ lbl('caseBLabel', '情况②：作底角') }}</text>
    </svg>

    <!-- 5. 平行四边形与梯形拼组 -->
    <svg
      v-else-if="visual.scene === 'parallelogram-trapezoid'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="平行四边形与梯形示意图"
    >
      <polygon points="74,40 202,40 164,144 36,144" class="cur-svg-paper" />
      <polygon points="202,40 326,40 288,144 164,144" class="cur-svg-accent-fill" />
      <line x1="202" y1="40" x2="164" y2="144" class="cur-svg-fold" />
      <text x="112" y="32" class="cur-svg-text-strong">{{ lbl('topLeft', '上底') }}</text>
      <text x="242" y="32" class="cur-svg-text-strong">{{ lbl('topRight', '下底') }}</text>
      <text x="20" y="96" class="cur-svg-text-accent">{{ lbl('side', '腰') }}</text>
      <text x="86" y="170" class="cur-svg-note">{{ lbl('note', '两个完全一样的梯形可拼成平行四边形') }}</text>
    </svg>

    <!-- 6. 观察物体三视图方格 -->
    <svg
      v-else-if="visual.scene === 'cube-views'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="前面与上面视图示意图"
    >
      <!-- 前面视图：3列（高 2,1,2） -->
      <text x="48" y="30" class="cur-svg-text-strong">{{ lbl('frontTitle', '从前面看') }}</text>
      <rect x="44" y="94" width="32" height="32" class="cur-svg-paper" />
      <rect x="44" y="62" width="32" height="32" class="cur-svg-paper" />
      <rect x="76" y="94" width="32" height="32" class="cur-svg-paper" />
      <rect x="108" y="94" width="32" height="32" class="cur-svg-paper" />
      <rect x="108" y="62" width="32" height="32" class="cur-svg-paper" />
      <text x="44" y="152" class="cur-svg-note">{{ lbl('frontDesc', '') }}</text>

      <!-- 上面视图：2行3列（底层 footprint） -->
      <text x="210" y="30" class="cur-svg-text-strong">{{ lbl('topTitle', '从上面看') }}</text>
      <rect x="204" y="62" width="32" height="32" class="cur-svg-accent-fill" />
      <rect x="236" y="62" width="32" height="32" class="cur-svg-accent-fill" />
      <rect x="268" y="62" width="32" height="32" class="cur-svg-accent-fill" />
      <rect x="204" y="94" width="32" height="32" class="cur-svg-accent-fill" />
      <rect x="268" y="94" width="32" height="32" class="cur-svg-accent-fill" />
      <text x="204" y="152" class="cur-svg-note">{{ lbl('topDesc', '') }}</text>
    </svg>

    <!-- 7. 十字小路平移合拼求草坪面积 -->
    <svg
      v-else-if="visual.scene === 'path-shift-area'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="草坪十字小路示意图"
    >
      <rect x="52" y="28" width="256" height="128" rx="6" class="cur-svg-grass" />
      <!-- 横竖小路 -->
      <rect x="52" y="78" width="256" height="24" class="cur-svg-road" />
      <rect x="164" y="28" width="24" height="128" class="cur-svg-road" />
      <text x="150" y="20" class="cur-svg-text-strong">{{ lbl('width', '长') }}</text>
      <text x="10" y="96" class="cur-svg-text-strong">{{ lbl('height', '宽') }}</text>
      <text x="194" y="52" class="cur-svg-text-accent">{{ lbl('road', '小路宽') }}</text>
      <text x="72" y="176" class="cur-svg-note">{{ lbl('note', '把小路平移到边缘，草坪拼成完整长方形') }}</text>
    </svg>

    <!-- 8. 环形面积 -->
    <svg
      v-else-if="visual.scene === 'ring-area'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="环形小路示意图"
    >
      <circle cx="132" cy="95" r="72" class="cur-svg-accent-fill" />
      <circle cx="132" cy="95" r="46" class="cur-svg-paper" />
      <circle cx="132" cy="95" r="3" class="cur-svg-dot" />
      <line x1="132" y1="95" x2="178" y2="95" class="cur-svg-stroke-main" />
      <line x1="132" y1="95" x2="183" y2="44" class="cur-svg-stroke-accent" />
      <text x="148" y="110" class="cur-svg-small">{{ lbl('inner', 'r') }}</text>
      <text x="166" y="56" class="cur-svg-text-accent">{{ lbl('outer', 'R') }}</text>
      <text x="226" y="84" class="cur-svg-text-strong">{{ lbl('title', '环形面积') }}</text>
      <text x="226" y="112" class="cur-svg-note">{{ lbl('note', '外圆减内圆') }}</text>
    </svg>

    <!-- 9. 等底等高圆柱与圆锥 -->
    <svg
      v-else-if="visual.scene === 'cylinder-cone'"
      class="cur-svg"
      viewBox="0 0 360 190"
      role="img"
      aria-label="等底等高圆柱与圆锥示意图"
    >
      <ellipse cx="145" cy="44" rx="56" ry="15" class="cur-svg-paper" />
      <rect x="89" y="44" width="112" height="106" class="cur-svg-paper" />
      <ellipse cx="145" cy="150" rx="56" ry="15" class="cur-svg-paper" />
      <!-- 内部圆锥 -->
      <polygon points="145,44 89,150 201,150" class="cur-svg-accent-fill" />
      <text x="224" y="76" class="cur-svg-text-strong">{{ lbl('title', '等底等高') }}</text>
      <text x="224" y="106" class="cur-svg-note">{{ lbl('note', '圆柱体积是圆锥的 3 倍') }}</text>
      <text x="224" y="132" class="cur-svg-note">{{ lbl('extra', '') }}</text>
    </svg>

    <figcaption v-if="lbl('caption')" class="cur-figure-caption">
      {{ lbl('caption') }}
    </figcaption>
  </figure>
</template>
