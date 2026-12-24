<script setup lang="ts">
import { computed, ref } from 'vue'
import { newGame, ui } from '../app.ts'
import { DIFFS, SKILLS } from '../core/data/defs.ts'
import { ERAS } from '../core/data/levels.ts'
import { DEFAULT_TEAM, PEOPLE, PEOPLE_IDS } from '../core/data/people.ts'
import type { Difficulty, Mode, SkillId } from '../core/types.ts'
import Face from './Face.vue'
import Icon from './Icon.vue'
const SEEDS = ['七号灯塔', '椰子与风', '海龟回家', '第六十天', '沈渡的信', '向南三十海里', '鲸落', '晒盐人', '月亮潮', '无名礁', '黑石山', '两堆火', '退潮以后', '信号弹']
// 默认就是一座没人去过的岛：地形、天气、灾害、岛的脾气、藏着的东西全跟着种子变
const fresh = () => SEEDS[Math.floor(Math.random() * SEEDS.length)] + Math.floor(Math.random() * 9000 + 1000)
const team = ref<string[]>([...DEFAULT_TEAM]), diff = ref<Difficulty>('normal'), mode = ref<Mode>('sixty'), seed = ref(fresh())
const MODES: { k: Mode; n: string; i: string; d: string; g: string }[] = [
  { k: 'sixty', n: '六十日', i: 'ship', d: '第 60 天清晨，大船来接人。带着尽可能多的人，体面地等到那一天。', g: '一局约 40 分钟' },
  { k: 'endless', n: '无尽', i: 'infinity', d: '船每六十天来一回，走不走由你。把营地一路建成工业镇，灾害一轮比一轮重。', g: '比的是文明分' },
]
const best = computed(() => { const b = ui.best[mode.value]; return b ? `你的最好成绩：${b.rank} 级 ${b.score} 分，第 ${b.day} 天，${ERAS[b.era].name}` : '' })
const toggle = (id: string) => { team.value = team.value.includes(id) ? team.value.filter(x => x !== id) : team.value.length < 5 ? [...team.value, id] : team.value }
const cover = computed(() => (Object.keys(SKILLS) as SkillId[]).map(k => ({ k, n: SKILLS[k], v: Math.max(0, ...team.value.map(id => PEOPLE[id].skills[k] ?? 0)) })))
const start = () => newGame({ seedText: seed.value.trim() || fresh(), difficulty: diff.value, team: team.value, mode: mode.value })
</script>
<template>
  <main class="setup"><div class="sheet">
    <header><button class="iconb" aria-label="返回" @click="ui.mode = 'title'"><Icon n="left" /></button><h2>登岛之前</h2></header>
    <div class="modes" role="radiogroup" aria-label="模式"><button v-for="m in MODES" :key="m.k" role="radio" :aria-checked="mode === m.k" :class="{ on: mode === m.k }" @click="mode = m.k"><Icon :n="m.i" :s="34" /><span><b>{{ m.n }}</b><p>{{ m.d }}</p><small>{{ m.g }}</small></span></button></div>
    <p v-if="best" class="bestl"><Icon n="trophy" :s="16" />{{ best }}</p>
    <h3 class="sh">谁上了救生艇<span class="count" :class="{ full: team.length === 5 }">{{ team.length }} / 5</span></h3>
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
      <label class="seed"><span>岛的种子</span><input v-model="seed" maxlength="16" spellcheck="false"><button class="iconb" aria-label="换一座岛" @click="seed = fresh()"><Icon n="dice" /></button></label>
      <p>每个种子是一座不同的岛：脾气、灾害、藏着的东西都不一样。想跟朋友比，就用同一个种子。</p>
    </div>
    <footer><button class="big" :disabled="team.length !== 5" @click="start">{{ team.length === 5 ? '上岸' : `还差 ${5 - team.length} 人` }}</button></footer>
  </div></main>
</template>
