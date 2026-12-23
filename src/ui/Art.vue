<script setup lang="ts">
/** 事件卡顶部的剪影插画：同一片海，九种时刻 */
defineProps<{ k: string }>()
</script>
<template>
  <svg class="art" viewBox="0 0 480 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g v-if="k === 'night' || k === 'fire'"><rect width="480" height="150" fill="#12284a" /><circle cx="380" cy="36" r="17" fill="#e9eed8" /><circle cx="372" cy="32" r="15" fill="#12284a" /><g fill="#dfe8ff"><circle v-for="i in 22" :key="i" :cx="(i * 97) % 480" :cy="(i * 37) % 70" :r="i % 3 ? 1 : 1.700" /></g></g>
    <g v-else-if="k === 'storm'"><rect width="480" height="150" fill="#38505c" /><path d="M0 0h480v46q-40 22-90 8t-110 12-120-6-90 10-70-14z" fill="#24363f" /><path d="M310 40l-22 34h16l-14 32 40-44h-17l15-22z" fill="#ffe9a0" /></g>
    <g v-else-if="k === 'ship'"><rect width="480" height="150" fill="#ffd9a6" /><rect width="480" height="60" fill="#ffc48c" opacity=".6" /><circle cx="330" cy="92" r="34" fill="#fff1cf" /></g>
    <g v-else-if="k === 'sick'"><rect width="480" height="150" fill="#5a4c58" /><rect y="0" width="480" height="70" fill="#6c5b66" /></g>
    <g v-else-if="k === 'jungle'"><rect width="480" height="150" fill="#7fb08a" /><circle cx="250" cy="60" r="80" fill="#a9cf9c" /></g>
    <g v-else><rect width="480" height="150" fill="#8fd0dc" /><rect width="480" height="55" fill="#b9e4e6" /><circle cx="390" cy="38" r="20" fill="#fff3cf" /></g>

    <g v-if="k !== 'jungle' && k !== 'sick'">
      <path d="M0 92h480v58H0z" :fill="k === 'night' || k === 'fire' ? '#1b4260' : k === 'storm' ? '#1f4550' : k === 'ship' ? '#4d97a4' : '#2f9fb0'" />
      <path d="M0 104q30-7 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" />
    </g>
    <g v-if="k === 'sea'"><path d="M-10 150q90-36 220-26t290 26z" fill="#ecd9a4" /><g transform="translate(196 92) rotate(-9)"><path d="M0 0h64v40H0z" fill="#a87b4e" /><path d="M0 0h64v9H0zM0 31h64v9H0z" fill="#8a6240" /><path d="M8 0v40M56 0v40" stroke="#6d4c30" stroke-width="4" /><circle cx="32" cy="20" r="7" fill="none" stroke="#ff4b33" stroke-width="3" /></g><path d="M270 118l34-14 3 6-35 14z" fill="#b59b78" /></g>
    <g v-if="k === 'camp' || k === 'people' || k === 'fire' || k === 'night'">
      <path d="M-10 150v-22q120-26 250-20t250 24v18z" :fill="k === 'camp' || k === 'people' ? '#ecd9a4' : '#3a4a52'" />
      <path d="M58 128l36-52 38 52z" :fill="k === 'camp' || k === 'people' ? '#8aa653' : '#26383a'" /><path d="M84 128l11-30 12 30z" fill="#1d2a2c" opacity=".55" />
      <g v-if="k !== 'people'" transform="translate(238 122)"><path d="M-26 6h52l-6-8h-40z" fill="#5d432f" /><path :d="k === 'fire' ? 'M-34 0C-34-34-10-40-12-78 14-62 10-44 20-44c2-6 0-12-2-16C40-40 38-12 32 0z' : 'M-15 0c0-16 10-18 8-34 14 10 12 18 17 18 6 6 6 12 4 16z'" fill="#ff7a33" /><path d="M-8 0c0-9 7-11 6-20 9 6 11 13 9 20z" fill="#ffd45c" /></g>
      <g v-else><g v-for="(p, i) in [[196, '#c9584c', 1], [286, '#4f7f9a', -1]]" :key="i" :transform="`translate(${p[0]} 124) scale(${p[2]} 1)`"><circle cy="-44" r="10" fill="#e0b088" /><path d="M-13 0c-2-22 2-32 13-32s15 10 13 32z" :fill="String(p[1])" /><path d="M8-26l22-8 2 6-20 12z" fill="#e0b088" /></g><path d="M236 62l5 10M246 60v11M256 64l-6 9" stroke="#ff4b33" stroke-width="3" stroke-linecap="round" /></g>
    </g>
    <g v-if="k === 'jungle'"><path v-for="i in 9" :key="i" :d="`M${i * 56 - 44} 150V${54 + (i * 31) % 26}h9v96z`" fill="#3f5a44" /><g fill="#2f7a45"><circle v-for="i in 9" :key="i" :cx="i * 56 - 40" :cy="38 + (i * 31) % 26" :r="32 + (i * 13) % 12" /></g><path d="M0 150v-16q60-18 130-6t150-4 200 8v18z" fill="#1f5a36" /><g transform="translate(226 112)"><path d="M-30 14c-4-20 10-28 30-26 18-2 32 6 32 18l10 2-8 6 1 10h-6l-2-9h-40l-2 9h-6z" fill="#2c211b" /><circle cx="29" cy="2" r="2.200" fill="#ffd45c" /></g></g>
    <g v-if="k === 'storm'"><path d="M0 150v-26q90-30 190-8t290 4v30z" fill="#2b5a63" /><path d="M20 120q40-34 80 0t80-4 80 6 80-10 80 6 70-4" fill="none" stroke="#dff2f2" stroke-width="4" /><g stroke="#cfe2e8" stroke-width="2" opacity=".6"><path v-for="i in 16" :key="i" :d="`M${i * 32} ${20 + (i * 29) % 40}l-14 40`" /></g></g>
    <g v-if="k === 'sick'"><path d="M110 118h260v14H110z" fill="#7a5a40" /><path d="M124 118V96q0-8 8-8h50v30zM182 88q60-14 176 14v16H182z" fill="#e9dfc9" /><circle cx="154" cy="88" r="17" fill="#e0a58a" /><path d="M138 82q16-14 32 0v5h-32z" fill="#cfe5ea" /><path d="M392 118V84h20v34zM400 84V72h4v12z" fill="#8d6f52" /><path d="M402 72c-6-8 0-10 0-18 7 6 8 12 0 18z" fill="#ffd45c" /></g>
    <g v-if="k === 'ship'"><g transform="translate(196 62)"><path d="M0 30h130l-16 24H16z" fill="#16324a" /><path d="M22 30V14h66v16zM34 14V4h40v10z" fill="#fff" /><path d="M44 4v-20h14V4z" fill="#ff4b33" /><path d="M50-18c8-8 22-4 34-14" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7" /></g><path d="M-10 150q90-30 220-22t290 22z" fill="#c99a6a" /></g>
  </svg>
</template>
