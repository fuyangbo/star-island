<script setup lang="ts">
export type TabletIconName =
  | 'ai-buddy'
  | 'balance'
  | 'potion'
  | 'geometry'
  | 'logic'
  | 'teacher'
  | 'chinese'
  | 'english'
  | 'report'
  | 'bulb'
  | 'dock-math'
  | 'dock-teacher'
  | 'dock-chinese'
  | 'dock-english'
  | 'dock-mistakes'
  | 'dock-report'
  | 'badge-star'
  | 'badge-parent';

defineProps<{
  name: TabletIconName;
  size?: number;
}>();
</script>

<template>
  <!-- 1. 参考图 1 左上角：萌系 3D 蓝精灵伴学小星宝 -->
  <svg
    v-if="name === 'ai-buddy'"
    :width="size ?? 72"
    :height="size ?? 72"
    viewBox="0 0 96 96"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-buddy-body" x1="18" y1="12" x2="78" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#38d4ff" />
        <stop offset="55%" stop-color="#1996ff" />
        <stop offset="100%" stop-color="#1368e8" />
      </linearGradient>
      <linearGradient id="tb-buddy-face" x1="28" y1="24" x2="68" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="#dff2ff" />
      </linearGradient>
      <filter id="tb-buddy-shadow" x="4" y="6" width="88" height="88" filterUnits="userSpaceOnUse">
        <feDropShadow dx="0" dy="6" stdDeviation="4.5" flood-color="#1d6fe8" flood-opacity="0.28" />
      </filter>
    </defs>
    <g filter="url(#tb-buddy-shadow)">
      <!-- 漂浮光影 -->
      <ellipse cx="48" cy="86" rx="18" ry="4" fill="#38a2ff" opacity="0.28" />
      <!-- 小手臂 -->
      <ellipse cx="22" cy="63" rx="6.5" ry="4.5" transform="rotate(-24 22 63)" fill="url(#tb-buddy-body)" />
      <ellipse cx="74" cy="63" rx="6.5" ry="4.5" transform="rotate(24 74 63)" fill="url(#tb-buddy-body)" />
      <!-- 身体 -->
      <path
        d="M33 56 C33 50 63 50 63 56 L61 73 C60 80 54 83 48 83 C42 83 36 80 35 73 Z"
        fill="url(#tb-buddy-body)"
      />
      <!-- 胸前发光小星星 -->
      <path
        d="M48 61 L50.2 65.4 L55 66.1 L51.5 69.5 L52.3 74.2 L48 72 L43.7 74.2 L44.5 69.5 L41 66.1 L45.8 65.4 Z"
        fill="#ffe169"
      />
      <!-- 大头盔 -->
      <rect x="17" y="13" width="62" height="47" rx="23.5" fill="url(#tb-buddy-body)" />
      <!-- 顶部高光 -->
      <ellipse cx="38" cy="19.5" rx="13" ry="3.6" fill="#ffffff" opacity="0.42" />
      <!-- 脸部屏幕 -->
      <rect x="25" y="22" width="46" height="31" rx="15.5" fill="url(#tb-buddy-face)" />
      <!-- 萌系大眼 -->
      <circle cx="38.5" cy="37" r="4.3" fill="#17386b" />
      <circle cx="57.5" cy="37" r="4.3" fill="#17386b" />
      <circle cx="37" cy="35.3" r="1.6" fill="#ffffff" />
      <circle cx="56" cy="35.3" r="1.6" fill="#ffffff" />
      <!-- 腮红 -->
      <ellipse cx="32" cy="43" rx="3.4" ry="2" fill="#ff8ea8" opacity="0.7" />
      <ellipse cx="64" cy="43" rx="3.4" ry="2" fill="#ff8ea8" opacity="0.7" />
      <!-- 微笑 -->
      <path d="M44 43.5 Q48 47.5 52 43.5" stroke="#1e56a0" stroke-width="2.6" stroke-linecap="round" />
    </g>
  </svg>

  <!-- 2. 3D 质感魔法天平（参考图 1 智慧伴学主卡 & 参考图 2 卡片一） -->
  <svg
    v-else-if="name === 'balance'"
    :width="size ?? 120"
    :height="size ?? 120"
    viewBox="0 0 128 128"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-bal-sheet" x1="28" y1="16" x2="96" y2="104" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="#dff6ff" />
      </linearGradient>
      <linearGradient id="tb-bal-ring" x1="14" y1="54" x2="114" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#22d3ee" />
        <stop offset="50%" stop-color="#38bdf8" />
        <stop offset="100%" stop-color="#2563eb" />
      </linearGradient>
      <linearGradient id="tb-bal-pink" x1="16" y1="68" x2="46" y2="98" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#f9a8d4" />
        <stop offset="100%" stop-color="#ec4899" />
      </linearGradient>
      <linearGradient id="tb-bal-gold" x1="84" y1="58" x2="112" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a" />
        <stop offset="100%" stop-color="#f59e0b" />
      </linearGradient>
      <linearGradient id="tb-bal-mint" x1="18" y1="26" x2="42" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#6ee7b7" />
        <stop offset="100%" stop-color="#10b981" />
      </linearGradient>
    </defs>
    <!-- 底部投影 -->
    <ellipse cx="64" cy="112" rx="38" ry="8" fill="#1d8cd8" opacity="0.18" />
    <!-- 背后旋转轨道环 -->
    <ellipse cx="64" cy="70" rx="48" ry="20" transform="rotate(-11 64 70)" stroke="url(#tb-bal-ring)" stroke-width="7" opacity="0.88" />
    <!-- 3D 斜倾笔记卡片本体 -->
    <g transform="rotate(6 64 60)">
      <rect x="33" y="20" width="62" height="78" rx="16" fill="#2589f5" transform="translate(5, 5)" opacity="0.28" />
      <rect x="33" y="18" width="62" height="78" rx="16" fill="url(#tb-bal-sheet)" stroke="#bae6fd" stroke-width="2.5" />
      <!-- 顶部活页装订扣 -->
      <rect x="44" y="12" width="8" height="14" rx="4" fill="#38bdf8" />
      <rect x="60" y="12" width="8" height="14" rx="4" fill="#38bdf8" />
      <rect x="76" y="12" width="8" height="14" rx="4" fill="#38bdf8" />
      <!-- 卡片内魔法天平图案 -->
      <rect x="45" y="42" width="38" height="5" rx="2.5" fill="#0284c7" />
      <rect x="61.5" y="42" width="5" height="28" rx="2.5" fill="#0ea5e9" />
      <rect x="51" y="68" width="26" height="6" rx="3" fill="#0284c7" />
      <path d="M47 47 L42 60 L54 60 Z" fill="#fef08a" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round" />
      <path d="M81 47 L74 60 L86 60 Z" fill="#a7f3d0" stroke="#10b981" stroke-width="1.6" stroke-linejoin="round" />
      <circle cx="64" cy="44.5" r="5" fill="#fbbf24" stroke="#ffffff" stroke-width="2" />
      <!-- 底部微笑弧线 -->
      <path d="M53 82 Q64 89 75 82" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round" />
    </g>
    <!-- 漂浮 3D 数学球：+ / = / 减 -->
    <circle cx="29" cy="41" r="11" fill="url(#tb-bal-mint)" />
    <path d="M24 41 H34" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
    <circle cx="31" cy="83" r="14" fill="url(#tb-bal-pink)" />
    <path d="M25 83 H37 M31 77 V89" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" />
    <circle cx="99" cy="70" r="13" fill="url(#tb-bal-gold)" />
    <path d="M93.5 67 H104.5 M93.5 73 H104.5" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
  </svg>

  <!-- 3. 3D 质感魔药拆拼书本（参考图 2 卡片二 淡紫立体书） -->
  <svg
    v-else-if="name === 'potion'"
    :width="size ?? 120"
    :height="size ?? 120"
    viewBox="0 0 128 128"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-pot-cover" x1="18" y1="42" x2="108" y2="96" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#a78bfa" />
        <stop offset="100%" stop-color="#6d28d9" />
      </linearGradient>
      <linearGradient id="tb-pot-pageL" x1="26" y1="28" x2="64" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="#ede9fe" />
      </linearGradient>
      <linearGradient id="tb-pot-pageR" x1="64" y1="28" x2="104" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fdfcff" />
        <stop offset="100%" stop-color="#ddd6fe" />
      </linearGradient>
      <linearGradient id="tb-pot-flask" x1="74" y1="30" x2="104" y2="74" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#34d399" />
        <stop offset="100%" stop-color="#059669" />
      </linearGradient>
    </defs>
    <ellipse cx="64" cy="110" rx="42" ry="8" fill="#7c3aed" opacity="0.18" />
    <!-- 紫色 3D 书壳底座 -->
    <path d="M16 48 Q64 58 112 48 L104 94 Q64 104 24 94 Z" fill="url(#tb-pot-cover)" />
    <!-- 左书页 -->
    <path d="M26 30 Q46 28 64 39 L60 88 Q42 80 22 83 Z" fill="url(#tb-pot-pageL)" stroke="#d8b4fe" stroke-width="1.5" />
    <!-- 右书页 -->
    <path d="M64 39 Q82 28 102 30 L106 83 Q86 80 60 88 Z" fill="url(#tb-pot-pageR)" stroke="#d8b4fe" stroke-width="1.5" />
    <!-- 左页巧算标签与算式条 -->
    <rect x="31" y="38" width="22" height="10" rx="5" fill="#fb7185" />
    <text x="42" y="45.8" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800">巧算</text>
    <rect x="31" y="54" width="22" height="5" rx="2.5" fill="#c4b5fd" />
    <rect x="30" y="64" width="18" height="5" rx="2.5" fill="#c4b5fd" />
    <!-- 右页立体发光魔药瓶 -->
    <rect x="81" y="37" width="10" height="8" rx="3" fill="#a78bfa" />
    <path d="M82 45 H90 L98 66 C100 72 95 77 86 77 C77 77 72 72 74 66 Z" fill="url(#tb-pot-flask)" stroke="#ffffff" stroke-width="2" />
    <circle cx="83" cy="65" r="3" fill="#ffffff" opacity="0.7" />
    <circle cx="90" cy="60" r="2" fill="#fef08a" />
    <!-- 左下立体小星星 -->
    <path d="M23 76 L26 83 L34 84 L28 89 L29.5 96 L23 92.5 L16.5 96 L18 89 L12 84 L20 83 Z" fill="#fbbf24" />
  </svg>

  <!-- 4A. 3D 质感空间割补屋（薄荷绿三角板 + 立体方块 + 轨道） -->
  <svg
    v-else-if="name === 'geometry'"
    :width="size ?? 120"
    :height="size ?? 120"
    viewBox="0 0 128 128"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-geo-tri" x1="20" y1="26" x2="104" y2="102" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#34d399" />
        <stop offset="100%" stop-color="#059669" />
      </linearGradient>
      <linearGradient id="tb-geo-cube" x1="66" y1="20" x2="108" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a" />
        <stop offset="100%" stop-color="#f59e0b" />
      </linearGradient>
    </defs>
    <ellipse cx="64" cy="110" rx="40" ry="8" fill="#059669" opacity="0.18" />
    <!-- 背后清爽白底圆盘 -->
    <circle cx="64" cy="60" r="40" fill="#ffffff" opacity="0.88" stroke="#a7f3d0" stroke-width="3" />
    <!-- 3D 薄荷绿魔法三角板 -->
    <path d="M26 94 L26 30 L96 94 Z" fill="url(#tb-geo-tri)" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" />
    <path d="M40 82 L40 58 L66 82 Z" fill="#ecfdf5" />
    <!-- 刻度线 -->
    <line x1="36" y1="90" x2="36" y2="85" stroke="#d1fae5" stroke-width="2.2" stroke-linecap="round" />
    <line x1="48" y1="90" x2="48" y2="85" stroke="#d1fae5" stroke-width="2.2" stroke-linecap="round" />
    <line x1="60" y1="90" x2="60" y2="85" stroke="#d1fae5" stroke-width="2.2" stroke-linecap="round" />
    <line x1="72" y1="90" x2="72" y2="85" stroke="#d1fae5" stroke-width="2.2" stroke-linecap="round" />
    <!-- 右上悬浮 3D 金色几何积木 -->
    <g transform="rotate(10 86 42)">
      <rect x="68" y="24" width="36" height="36" rx="10" fill="url(#tb-geo-cube)" stroke="#ffffff" stroke-width="2.5" />
      <rect x="77" y="33" width="18" height="18" rx="4" fill="#ffffff" opacity="0.4" />
    </g>
    <!-- 左下小蓝球装饰 -->
    <circle cx="98" cy="84" r="11" fill="#38bdf8" stroke="#ffffff" stroke-width="2" />
    <text x="98" y="88" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900">90°</text>
  </svg>

  <!-- 4B. 3D 质感逻辑侦探社（放大镜 + 皇冠线索板） -->
  <svg
    v-else-if="name === 'logic'"
    :width="size ?? 120"
    :height="size ?? 120"
    viewBox="0 0 128 128"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-log-card" x1="22" y1="22" x2="92" y2="96" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="#fff3db" />
      </linearGradient>
      <linearGradient id="tb-log-lens" x1="56" y1="40" x2="106" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#60a5fa" />
        <stop offset="100%" stop-color="#4f46e5" />
      </linearGradient>
      <linearGradient id="tb-log-handle" x1="88" y1="82" x2="112" y2="108" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fb923c" />
        <stop offset="100%" stop-color="#ea580c" />
      </linearGradient>
    </defs>
    <ellipse cx="64" cy="110" rx="40" ry="8" fill="#ea580c" opacity="0.18" />
    <!-- 背后奶橙线索卡 -->
    <rect x="22" y="20" width="66" height="76" rx="16" fill="url(#tb-log-card)" stroke="#fdba74" stroke-width="2.5" />
    <!-- 3x3 小线索格 -->
    <rect x="33" y="34" width="14" height="14" rx="4" fill="#fef08a" />
    <rect x="51" y="34" width="14" height="14" rx="4" fill="#d1fae5" />
    <rect x="33" y="53" width="14" height="14" rx="4" fill="#dbeafe" />
    <rect x="51" y="53" width="14" height="14" rx="4" fill="#fce7f3" />
    <rect x="33" y="73" width="32" height="6" rx="3" fill="#fed7aa" />
    <!-- 右下 3D 侦探放大镜 -->
    <line x1="92" y1="84" x2="108" y2="100" stroke="url(#tb-log-handle)" stroke-width="11" stroke-linecap="round" />
    <circle cx="78" cy="68" r="24" fill="url(#tb-log-lens)" stroke="#ffffff" stroke-width="3" />
    <circle cx="78" cy="68" r="16" fill="#e0f2fe" />
    <path d="M72 68 L76.5 72.5 L85 63.5" stroke="#2563eb" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
    <!-- 顶部小星星 -->
    <path d="M92 20 L95 27 L102 28 L97 33 L98.5 40 L92 36.5 L85.5 40 L87 33 L82 28 L89 27 Z" fill="#fbbf24" />
  </svg>

  <!-- 4. 3D 质感小老师题板与彩笔（参考图 2 卡片三 暖橙题板） -->
  <svg
    v-else-if="name === 'teacher'"
    :width="size ?? 120"
    :height="size ?? 120"
    viewBox="0 0 128 128"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-tea-board" x1="26" y1="20" x2="96" y2="104" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fb923c" />
        <stop offset="100%" stop-color="#ea580c" />
      </linearGradient>
      <linearGradient id="tb-tea-paper" x1="34" y1="26" x2="92" y2="98" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="#fff7ed" />
      </linearGradient>
      <linearGradient id="tb-tea-pen" x1="82" y1="62" x2="110" y2="96" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ff8a5b" />
        <stop offset="100%" stop-color="#f43f5e" />
      </linearGradient>
    </defs>
    <ellipse cx="64" cy="110" rx="38" ry="8" fill="#ea580c" opacity="0.18" />
    <!-- 橙色夹板底壳 -->
    <rect x="28" y="22" width="66" height="80" rx="16" fill="url(#tb-tea-board)" />
    <!-- 金属夹子 -->
    <rect x="48" y="16" width="26" height="12" rx="6" fill="#7c2d12" />
    <circle cx="61" cy="22" r="2.5" fill="#fed7aa" />
    <!-- 微微卷起的白色试题纸 -->
    <path d="M35 28 H87 V88 Q87 96 78 96 H32 Q37 86 35 28 Z" fill="url(#tb-tea-paper)" stroke="#fed7aa" stroke-width="1.6" />
    <!-- 题目线条与红对勾 -->
    <rect x="43" y="42" width="24" height="5" rx="2.5" fill="#fdba74" />
    <path d="M72 44 L76 48 L83 40" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="43" y="56" width="22" height="5" rx="2.5" fill="#fdba74" />
    <path d="M72 58 L76 62 L83 54" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
    <!-- 印章「优」 -->
    <circle cx="56" cy="79" r="11" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 2" />
    <text x="56" y="83" text-anchor="middle" fill="#d97706" font-size="11" font-weight="900">优</text>
    <!-- 右下斜插 3D 珊瑚红铅笔 -->
    <g transform="rotate(-32 94 78)">
      <rect x="86" y="56" width="15" height="40" rx="6" fill="url(#tb-tea-pen)" />
      <path d="M86 60 L93.5 47 L101 60 Z" fill="#fde68a" />
      <path d="M91 51.5 L93.5 47 L96 51.5 Z" fill="#7c2d12" />
      <rect x="86" y="88" width="15" height="8" rx="3" fill="#fda4af" />
    </g>
  </svg>

  <!-- 5. 3D 质感语文红书本（参考图 1 读课本） -->
  <svg
    v-else-if="name === 'chinese'"
    :width="size ?? 84"
    :height="size ?? 84"
    viewBox="0 0 96 96"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-cn-cover" x1="22" y1="14" x2="78" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ff6b6b" />
        <stop offset="100%" stop-color="#e11d48" />
      </linearGradient>
      <linearGradient id="tb-cn-star" x1="60" y1="12" x2="84" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a" />
        <stop offset="100%" stop-color="#f59e0b" />
      </linearGradient>
    </defs>
    <ellipse cx="48" cy="85" rx="26" ry="5" fill="#9f1239" opacity="0.22" />
    <g transform="rotate(8 48 48)">
      <rect x="24" y="16" width="48" height="64" rx="11" fill="#ffffff" transform="translate(4, 3)" />
      <rect x="22" y="14" width="48" height="64" rx="11" fill="url(#tb-cn-cover)" />
      <rect x="22" y="14" width="10" height="64" rx="5" fill="#be123c" />
      <rect x="38" y="27" width="24" height="26" rx="7" fill="#fffbeb" opacity="0.95" />
      <text x="50" y="45" text-anchor="middle" fill="#e11d48" font-size="16" font-weight="900">语</text>
      <rect x="38" y="60" width="24" height="5" rx="2.5" fill="#fecdd3" />
    </g>
    <path d="M72 12 L75 19 L82.5 20 L77 25 L78.5 32.5 L72 29 L65.5 32.5 L67 25 L61.5 20 L69 19 Z" fill="url(#tb-cn-star)" />
  </svg>

  <!-- 6. 3D 质感英语耳机与词卡（参考图 1 查字词/听读） -->
  <svg
    v-else-if="name === 'english'"
    :width="size ?? 84"
    :height="size ?? 84"
    viewBox="0 0 96 96"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-en-card" x1="18" y1="22" x2="78" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#60efff" />
        <stop offset="100%" stop-color="#2563eb" />
      </linearGradient>
      <linearGradient id="tb-en-badge" x1="48" y1="44" x2="82" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fef08a" />
        <stop offset="100%" stop-color="#f97316" />
      </linearGradient>
    </defs>
    <ellipse cx="48" cy="84" rx="26" ry="5" fill="#1d4ed8" opacity="0.22" />
    <!-- 立体耳机弧线 -->
    <path d="M23 52 C23 28 73 28 73 52" stroke="#e0f2fe" stroke-width="8" stroke-linecap="round" />
    <path d="M23 52 C23 28 73 28 73 52" stroke="url(#tb-en-card)" stroke-width="5" stroke-linecap="round" />
    <!-- 中央蓝白词卡 -->
    <rect x="26" y="34" width="44" height="44" rx="14" fill="url(#tb-en-card)" stroke="#ffffff" stroke-width="2.5" />
    <text x="48" y="61" text-anchor="middle" fill="#ffffff" font-size="18" font-weight="900">ABC</text>
    <!-- 耳机耳罩 -->
    <rect x="15" y="45" width="12" height="22" rx="6" fill="#38bdf8" stroke="#ffffff" stroke-width="2" />
    <rect x="69" y="45" width="12" height="22" rx="6" fill="#38bdf8" stroke="#ffffff" stroke-width="2" />
    <!-- 右下音符小徽章 -->
    <circle cx="71" cy="70" r="12" fill="url(#tb-en-badge)" stroke="#ffffff" stroke-width="2" />
    <text x="71" y="75" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="900">♪</text>
  </svg>

  <!-- 7. 3D 质感成长报告星图 -->
  <svg
    v-else-if="name === 'report'"
    :width="size ?? 84"
    :height="size ?? 84"
    viewBox="0 0 96 96"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tb-rep-bg" x1="18" y1="16" x2="78" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#38bdf8" />
        <stop offset="100%" stop-color="#6366f1" />
      </linearGradient>
    </defs>
    <rect x="16" y="18" width="64" height="60" rx="16" fill="url(#tb-rep-bg)" />
    <rect x="24" y="26" width="48" height="44" rx="10" fill="#ffffff" opacity="0.94" />
    <rect x="30" y="49" width="9" height="15" rx="4.5" fill="#38bdf8" />
    <rect x="43.5" y="39" width="9" height="25" rx="4.5" fill="#818cf8" />
    <rect x="57" y="31" width="9" height="33" rx="4.5" fill="#f59e0b" />
  </svg>

  <!-- 8. 左侧栏「AI智学」灯泡图标（支持浅底与护眼模式自适应着色） -->
  <svg
    v-else-if="name === 'bulb'"
    :width="size ?? 32"
    :height="size ?? 32"
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M18 4 C11.4 4 6.5 8.9 6.5 15.2 C6.5 19.3 8.8 22.6 11.7 24.7 C12.4 25.2 12.8 26 12.8 26.9 V27.5 C12.8 28.9 13.9 30 15.3 30 H20.7 C22.1 30 23.2 28.9 23.2 27.5 V26.9 C23.2 26 23.6 25.2 24.3 24.7 C27.2 22.6 29.5 19.3 29.5 15.2 C29.5 8.9 24.6 4 18 4 Z"
      fill="var(--star-rail-bulb-fill, #4a63dc)"
    />
    <rect x="14" y="31.5" width="8" height="2.6" rx="1.3" fill="var(--star-rail-bulb-base, #93aef8)" />
    <path d="M18 11 V18 M14.5 14.5 H21.5" stroke="var(--star-rail-bulb-plus, #ffffff)" stroke-width="2.4" stroke-linecap="round" />
  </svg>

  <!-- 9. 底部 Dock 图标：数学 / 小老师 / 语文 / 英语 / 错题本 / 成长（支持护眼模式下 --star-dock-icon-fg 自动切深墨色） -->
  <svg
    v-else-if="name === 'dock-math'"
    :width="size ?? 44"
    :height="size ?? 44"
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="24" cy="24" r="19" fill="var(--star-dock-icon-fg, #ffffff)" opacity="0.2" />
    <rect x="10" y="18" width="28" height="4" rx="2" fill="var(--star-dock-icon-fg, #ffffff)" />
    <rect x="22" y="18" width="4" height="17" rx="2" fill="var(--star-dock-icon-fg, #ffffff)" />
    <rect x="15" y="33" width="18" height="4" rx="2" fill="var(--star-dock-icon-fg, #ffffff)" />
    <path d="M12 22 L8 31 H18 Z" fill="#fef08a" stroke="var(--star-dock-icon-fg, transparent)" stroke-width="1.2" />
    <path d="M36 22 L30 31 H40 Z" fill="#bbf7d0" stroke="var(--star-dock-icon-fg, transparent)" stroke-width="1.2" />
    <circle cx="24" cy="20" r="4" fill="#ffedd5" stroke="var(--star-dock-icon-fg, transparent)" stroke-width="1.2" />
  </svg>

  <svg
    v-else-if="name === 'dock-teacher'"
    :width="size ?? 44"
    :height="size ?? 44"
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
  >
    <rect x="11" y="10" width="26" height="28" rx="7" fill="var(--star-dock-icon-fg, #ffffff)" opacity="0.95" />
    <rect x="18" y="7" width="12" height="6" rx="3" fill="#fde68a" />
    <path d="M17 21 L21 25 L31 16" stroke="#7c3aed" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="16" y="30" width="16" height="3.2" rx="1.6" fill="#c4b5fd" />
  </svg>

  <svg
    v-else-if="name === 'dock-chinese'"
    :width="size ?? 44"
    :height="size ?? 44"
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M9 14 Q16 11 24 16 Q32 11 39 14 V35 Q32 32 24 37 Q16 32 9 35 Z"
      fill="none"
      stroke="var(--star-dock-icon-fg, #ffffff)"
      stroke-width="2.6"
      stroke-linejoin="round"
    />
    <path d="M24 16 V36" stroke="var(--star-dock-icon-fg, #ffffff)" stroke-width="2.2" />
    <rect x="13" y="21" width="7" height="2.6" rx="1.3" fill="var(--star-dock-icon-fg, #ffffff)" />
    <rect x="13" y="26" width="7" height="2.6" rx="1.3" fill="var(--star-dock-icon-fg, #ffffff)" />
    <rect x="28" y="21" width="7" height="2.6" rx="1.3" fill="var(--star-dock-icon-fg, #ffffff)" />
    <rect x="28" y="26" width="7" height="2.6" rx="1.3" fill="var(--star-dock-icon-fg, #ffffff)" />
  </svg>

  <svg
    v-else-if="name === 'dock-english'"
    :width="size ?? 44"
    :height="size ?? 44"
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
  >
    <path d="M12 26 C12 15 36 15 36 26" stroke="var(--star-dock-icon-fg, #ffffff)" stroke-width="4" stroke-linecap="round" />
    <rect x="9" y="23" width="7" height="13" rx="3.5" fill="var(--star-dock-icon-fg, #ffffff)" />
    <rect x="32" y="23" width="7" height="13" rx="3.5" fill="var(--star-dock-icon-fg, #ffffff)" />
    <circle cx="24" cy="29" r="7" fill="#fef08a" stroke="var(--star-dock-icon-fg, transparent)" stroke-width="1.2" />
    <text x="24" y="32.5" text-anchor="middle" fill="#9c3b52" font-size="9" font-weight="900">En</text>
  </svg>

  <!-- 专用错题本图标：错题活页夹 + 订正勾 + 书签 -->
  <svg
    v-else-if="name === 'dock-mistakes'"
    :width="size ?? 44"
    :height="size ?? 44"
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="11"
      y="9"
      width="26"
      height="30"
      rx="6"
      fill="none"
      stroke="var(--star-dock-icon-fg, #ffffff)"
      stroke-width="2.6"
    />
    <path d="M16 9 V39" stroke="var(--star-dock-icon-fg, #ffffff)" stroke-width="2.2" opacity="0.7" />
    <path d="M21 18 H32" stroke="var(--star-dock-icon-fg, #ffffff)" stroke-width="2.4" stroke-linecap="round" />
    <path d="M21 24 H28" stroke="var(--star-dock-icon-fg, #ffffff)" stroke-width="2.4" stroke-linecap="round" />
    <path
      d="M21 31 L24.5 34.5 L32 27"
      stroke="var(--star-dock-icon-fg, #ffffff)"
      stroke-width="2.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path d="M30 9 V14 L32.5 12.2 L35 14 V9" fill="#fef08a" />
  </svg>

  <svg
    v-else-if="name === 'dock-report'"
    :width="size ?? 44"
    :height="size ?? 44"
    viewBox="0 0 48 48"
    fill="none"
    aria-hidden="true"
  >
    <rect x="11" y="11" width="11" height="11" rx="3.5" fill="var(--star-dock-icon-fg, #ffffff)" opacity="0.96" />
    <rect x="26" y="11" width="11" height="11" rx="3.5" fill="var(--star-dock-icon-fg, #ffffff)" opacity="0.96" />
    <rect x="11" y="26" width="11" height="11" rx="3.5" fill="var(--star-dock-icon-fg, #ffffff)" opacity="0.96" />
    <rect x="26" y="26" width="11" height="11" rx="3.5" fill="#fef08a" />
  </svg>

  <!-- 10. 参考图 2 顶部右侧立体小徽章 -->
  <svg
    v-else-if="name === 'badge-star'"
    :width="size ?? 34"
    :height="size ?? 34"
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
  >
    <rect x="6" y="5" width="26" height="30" rx="7" fill="#f43f5e" />
    <rect x="6" y="5" width="7" height="30" rx="3.5" fill="#be123c" />
    <path d="M21 12 L23.2 17 L28.5 17.6 L24.5 21.2 L25.6 26.5 L21 23.8 L16.4 26.5 L17.5 21.2 L13.5 17.6 L18.8 17 Z" fill="#fef08a" />
  </svg>

  <svg
    v-else
    :width="size ?? 34"
    :height="size ?? 34"
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
  >
    <rect x="6" y="6" width="26" height="28" rx="7" fill="#f59e0b" />
    <rect x="10" y="10" width="18" height="20" rx="4" fill="#fffbeb" />
    <text x="19" y="24" text-anchor="middle" fill="#d97706" font-size="11" font-weight="900">A+</text>
    <rect x="25" y="20" width="9" height="14" rx="4" transform="rotate(-20 25 20)" fill="#ea580c" />
  </svg>
</template>
