<script setup lang="ts">
import { ui } from '../app.ts'
</script>
<template>
  <div class="veil" @click.self="ui.help = false"><article class="help" role="dialog" aria-modal="true" aria-label="玩法">
    <h2>怎么玩</h2>
    <ul>
      <li><b>你管的是安排，不是脚步。</b>给每个人一个岗位，他们会自己去、自己背回来、自己吃饭睡觉。</li>
      <li><b>船第 60 天早上一定会来。</b>六十日模式等到那天就结算；无尽模式里船每六十天来一回，走不走由你。</li>
      <li><b>日子可以越过越大。</b>升级篝火，营地会变成村落、城镇、工业镇。点任何建筑都能看到下一级长什么样、好多少。</li>
      <li><b>天灾有前兆，也有对策。</b>「营地 → 防备」列着地震、海啸、火山、兽潮各缺什么，照着补就行。</li>
      <li><b>每样好处都有代价。</b>赶工是借来的时间，冲几天就要歇几天；旺火暖和，但吃木头；鱼群捕狠了，要很久才缓得过来。</li>
      <li><b>岛上不止你们。</b>北边的石湾可以换东西、结盟、合村，也可以划界对立。人多力量大，嘴也多。</li>
      <li><b>看不懂就点人。</b>「心情从哪来」会把原因一条条列出来，头顶的话也是线索。</li>
      <li><b>风暴有预报。</b>顶上的刻痕里，红色的那天要提前准备。</li>
    </ul>
    <h3>操作</h3>
    <p>拖动平移，滚轮或双指缩放，右键拖动或双指旋转。点人、建筑、资源点都有反应。</p>
    <p class="keys"><kbd>空格</kbd>暂停 <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>变速 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>移动 <kbd>J</kbd>排班 <kbd>B</kbd>建造 <kbd>T</kbd>手艺 <kbd>M</kbd>地图 <kbd>C</kbd>营地 <kbd>L</kbd>日志 <kbd>R</kbd>旋转建筑 <kbd>Esc</kbd>关闭</p>
    <button class="cta" @click="ui.help = false">知道了</button>
  </article></div>
</template>
