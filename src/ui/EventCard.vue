<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { choose, closeOutcome, G, ui } from '../app.ts'
import { EVENTS } from '../core/events.ts'
import { readiness } from '../core/disaster.ts'
import Art from './Art.vue'
import Face from './Face.vue'
import Icon from './Icon.vue'
const keep = ref({ title: '', art: 'camp', who: [] as string[] })
const ev = computed(() => { const g = G(), e = g.s.event; if (!e || ui.outcome) return null; const d = EVENTS[e.id], ctx = { g, who: e.who.map(w => g.person(w)!).filter(Boolean), data: e.data }; return { title: d.title, art: d.art, who: e.who, text: d.text(ctx), ready: d.omen ? readiness(g, d.omen) : null, sum: d.omen === 'beasts' ? Math.round(g.guardSum()) : 0, ch: d.choices(ctx).map(c => ({ label: c.label, hint: c.hint, ok: !c.need || c.need() })) } })
watch(ev, v => { if (v) keep.value = { title: v.title, art: v.art, who: v.who } }, { immediate: true })
</script>
<template>
  <div class="veil"><article class="event" role="dialog" aria-modal="true" :aria-label="keep.title">
    <Art :k="keep.art" />
    <div v-if="keep.who.length" class="faces"><Face v-for="w in keep.who.slice(0, 4)" :key="w" :id="w" :s="46" /></div>
    <div class="ebody"><h2>{{ keep.title }}</h2>
      <template v-if="ev"><p v-for="(t, i) in ev.text.split('\n')" :key="i">{{ t }}</p>
        <div v-if="ev.ready" class="eready"><b>眼下的防备<template v-if="ev.sum">，守备 {{ ev.sum }}</template></b><span v-for="r in ev.ready" :key="r.label" :class="{ ok: r.ok }" :title="r.note"><Icon :n="r.ok ? 'check' : 'close'" :s="14" />{{ r.label }}</span></div>
        <div class="choices"><button v-for="(c, i) in ev.ch" :key="i" :disabled="!c.ok" @click="choose(i)"><b>{{ c.label }}</b><small>{{ c.hint }}{{ c.ok ? '' : '（现在做不到）' }}</small></button></div></template>
      <template v-else><p v-for="(t, i) in ui.outcome.split('\n')" :key="i">{{ t }}</p><button class="cta" @click="closeOutcome">继续</button></template>
    </div>
  </article></div>
</template>
