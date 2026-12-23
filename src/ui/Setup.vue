<script setup lang="ts">
import { computed, ref } from 'vue'
import { newGame, ui } from '../app.ts'
import { DIFFS, SKILLS } from '../core/data/defs.ts'
import { DEFAULT_TEAM, PEOPLE, PEOPLE_IDS } from '../core/data/people.ts'
import type { Difficulty, SkillId } from '../core/types.ts'
import Face from './Face.vue'
import Icon from './Icon.vue'
const SEEDS = ['七号灯塔', '椰子与风', '海龟回家', '第六十天', '沈渡的信', '向南三十海里', '鲸落', '晒盐人', '月亮潮', '无名礁']
const team = ref<string[]>([...DEFAULT_TEAM]), diff = ref<Difficulty>('normal')
const seed = ref(SEEDS[Math.floor(Math.random() * SEEDS.length)])
const toggle = (id: string) => { team.value = team.value.includes(id) ? team.value.filter(x => x !== id) : team.value.length < 5 ? [...team.value, id] : team.value }
const roll = () => { seed.value = SEEDS[Math.floor(Math.random() * SEEDS.length)] + Math.floor(Math.random() * 90 + 10) }
const cover = computed(() => (Object.keys(SKILLS) as SkillId[]).map(k => ({ k, n: SKILLS[k], v: Math.max(0, ...team.value.map(id => PEOPLE[id].skills[k] ?? 0)) })))
const start = () => newGame({ seedText: seed.value.trim() || '无名岛', difficulty: diff.value, team: team.value })
</script>
<template>
  <main class="setup"><div class="sheet">
    <header><button class="iconb" aria-label="返回" @click="ui.mode = 'title'"><Icon n="left" /></button><h2>谁上了救生艇</h2><span class="count" :class="{ full: team.length === 5 }">{{ team.length }} / 5</span></header>
    <p class="lead">八个人里只有五个挤上了你的艇。剩下的三个，也许会在某天被潮水送来。</p>
    <div class="crew">
      <button v-for="id in PEOPLE_IDS" :key="id" class="card" :class="{ on: team.includes(id), off: !team.includes(id) && team.length >= 5 }" :aria-pressed="team.includes(id)" @click="toggle(id)">
        <Face :id="id" :s="54" />
        <span><b>{{ PEOPLE[id].name }}</b><em>{{ PEOPLE[id].role }}，{{ PEOPLE[id].age }}</em></span>
        <p><strong>{{ PEOPLE[id].trait }}</strong>{{ PEOPLE[id].traitDesc }}</p>
        <small><i v-for="(v, k) in PEOPLE[id].skills" :key="k">{{ SKILLS[k as SkillId] }} {{ v }}</i></small>
      </button>
    </div>
    <div class="cover" aria-label="队伍技能覆盖"><span v-for="c in cover" :key="c.k" :class="{ none: !c.v }">{{ c.n }}<b>{{ c.v || '无' }}</b></span></div>
    <div class="opts">
      <div class="seg" role="radiogroup" aria-label="难度"><button v-for="(d, k) in DIFFS" :key="k" role="radio" :aria-checked="diff === k" :class="{ on: diff === k }" @click="diff = k as Difficulty">{{ d.name }}</button></div>
      <p>{{ DIFFS[diff].desc }}</p>
      <label class="seed"><span>岛的种子</span><input v-model="seed" maxlength="16" spellcheck="false"><button class="iconb" aria-label="换一座岛" @click="roll"><Icon n="dice" /></button></label>
      <p>同一个种子，地形、天气和两季的先后完全一样。</p>
    </div>
    <footer><button class="big" :disabled="team.length !== 5" @click="start">{{ team.length === 5 ? '上岸' : `还差 ${5 - team.length} 人` }}</button></footer>
  </div></main>
</template>
