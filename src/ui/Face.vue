<script setup lang="ts">
import { computed } from 'vue'
import { PEOPLE } from '../core/data/people.ts'
const p = defineProps<{ id: string; s?: number; mood?: number; dim?: boolean }>()
const L = computed(() => PEOPLE[p.id].look)
/** 随机来的人没有指定底色，按名字从同一组色里取一个，保证同一个人始终一样 */
const MORE = ['#2f6f8a', '#4f6b3c', '#7a4c39', '#7b3f5c', '#7a6a2c', '#4f4f86', '#2f6a5a', '#8a5230', '#3d5f7a', '#6a3f3f']
const bg = computed(() => ({ lin: '#2f6f8a', su: '#466b3c', zhou: '#6d4c39', ya: '#8a3f49', chen: '#8a6a2c', mei: '#5a4b7a', luo: '#3f5f4f', man: '#2f7f84' } as Record<string, string>)[p.id] ?? MORE[[...p.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % MORE.length])
const mouth = computed(() => { const m = p.mood ?? 65; return m > 60 ? 'M25 41q7 6 14 0' : m > 35 ? 'M27.500 42.500q4.500 1 9 0' : 'M25 44.500q7-5 14 0' })
const old = computed(() => PEOPLE[p.id].age > 50)
</script>
<template>
  <svg class="face" :class="{ dim }" :width="s ?? 44" :height="s ?? 44" viewBox="0 0 64 64" role="img" :aria-label="PEOPLE[id].name">
    <rect width="64" height="64" rx="14" :fill="bg" />
    <g :fill="L.hair">
      <path v-if="L.style === 'long'" d="M13 30C12 12 22 7 32 7s20 5 19 23l1 24H12z" />
      <path v-if="L.style === 'bob'" d="M14 30C13 13 22 8 32 8s19 5 18 22l1 14H13z" />
      <g v-if="L.style === 'tails'"><path d="M16 26 6 40l5 9 9-12zM48 26l10 14-5 9-9-12z" /></g>
      <circle v-if="L.style === 'bun'" cx="32" cy="8" r="7" />
    </g>
    <path d="M8 64c1-11 9-15 24-15s23 4 24 15z" :fill="L.top" /><path d="M25 44h14v8l-7 5-7-5z" :fill="L.skin" /><path d="M25 46h14v3q-7 5-14 0z" fill="#000" opacity=".14" />
    <path d="M18 26c0-10 6-15 14-15s14 5 14 15c0 11-6 21-14 21s-14-10-14-21z" :fill="L.skin" />
    <path d="M16 30a3.500 4.500 0 1 0 3 5zM48 30a3.500 4.500 0 1 1-3 5z" :fill="L.skin" />
    <g :fill="L.hair">
      <path v-if="L.style === 'short' || L.style === 'beard'" d="M16 27C14 13 23 8 32 8s18 5 16 19c-2-5-4-8-7-9-6 2-13 2-18 0-3 1-5 4-7 9z" />
      <path v-if="L.style === 'long' || L.style === 'bob'" d="M16 29C14 13 23 8 32 8s18 5 16 21c-3-8-8-10-13-11-3 4-12 4-19 11z" />
      <path v-if="L.style === 'tails' || L.style === 'bun'" d="M16 28C14 13 23 8 32 8s18 5 16 20c-3-6-7-9-16-10-9 1-13 4-16 10z" />
      <path v-if="L.style === 'beard'" d="M18 32c1 14 7 19 14 19s13-5 14-19c-3 6-5 7-8 6-4-1-8-1-12 0-3 1-5 0-8-6z" />
      <path v-if="L.style === 'cap'" d="M17 28c0-3 1-7 2-9h26c1 2 2 6 2 9l-3-4H20z" />
    </g>
    <g v-if="L.style === 'cap'"><path d="M15 20C15 9 23 6 32 6s17 3 17 14z" fill="#f2f4f3" /><path d="M14 19h36v4.500q-18-5-36 0z" fill="#1c2f45" /><circle cx="32" cy="14" r="2.600" fill="#e6b85c" /></g>
    <g fill="#1d1a1a"><ellipse cx="26" cy="31" rx="1.900" ry="2.400" /><ellipse cx="38" cy="31" rx="1.900" ry="2.400" /></g>
    <g stroke="#1d1a1a" fill="none" stroke-linecap="round" stroke-width="1.700"><path d="M22.500 26.500q3-1.800 6-.6M41.500 26.500q-3-1.800-6-.6" :stroke="L.hair" /><path v-if="L.style !== 'beard'" :d="mouth" /><path v-else d="M27 42h10" stroke="#e8c9a8" /><path v-if="old" d="M20.500 35l2.500 1M43.500 35l-2.500 1" opacity=".35" /></g>
  </svg>
</template>
