<script setup lang="ts">
import { continueGame, ui } from '../app.ts'
import { sound } from '../audio/audio.ts'
import Icon from './Icon.vue'
const go = () => { sound.start(); sound.play('tap'); ui.mode = 'setup' }
</script>
<template>
  <main class="title">
    <div class="title-in">
      <h1>荒岛<br>六十日</h1>
      <div class="marks" aria-hidden="true"><i v-for="n in 12" :key="n"><b v-for="k in 5" :key="k" /></i></div>
      <p>船沉了，你们五个人漂到一座没有名字的岛上。<br>灯塔铜牌上刻着：补给船每六十日经停一次，上一班昨天刚走。<br>等船来，或者干脆在这里建一座镇。</p>
      <div class="row">
        <button v-if="ui.hasSave" class="big" @click="continueGame">继续<small>{{ ui.saveInfo }}</small></button>
        <button class="big" :class="{ alt: ui.hasSave }" @click="go">{{ ui.hasSave ? '重新登岛' : '登岛' }}</button>
      </div>
      <p v-if="ui.best.sixty || ui.best.endless" class="fine"><Icon n="trophy" :s="16" /> 最好成绩：<template v-if="ui.best.sixty">六十日 {{ ui.best.sixty.rank }} 级 {{ ui.best.sixty.score }} 分</template><template v-if="ui.best.sixty && ui.best.endless">，</template><template v-if="ui.best.endless">无尽第 {{ ui.best.endless.day }} 天 {{ ui.best.endless.score }} 分</template></p>
      <p class="fine"><Icon n="sound" :s="16" /> 有声音，建议打开</p>
    </div>
  </main>
</template>
