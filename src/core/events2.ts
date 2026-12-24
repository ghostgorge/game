import type { Game } from './game.ts'
import type { Cost, HazardId, Person, ResId } from './types.ts'
import type { Choice, Ctx, EventDef } from './events.ts'
import { chance, irange, range, shuffle } from './rng.ts'
import { PEOPLE } from './data/people.ts'
import { RES } from './data/defs.ts'
import { CHARTERS } from './data/traits.ts'
import { dayWord, HAZARDS } from './disaster.ts'
import { ally, breakOff, claimSome, invite, merge, refreshDeals, shiftRel } from './rival.ts'

const nm = (p?: Person) => (p ? PEOPLE[p.id].name : '有人')
const costText = (c: Cost) => (Object.entries(c) as [ResId, number][]).map(([r, n]) => `−${n} ${RES[r].name}`).join(' ')
const tired = (g: Game, n: number) => { for (const p of g.home()) p.eng = Math.max(6, p.eng - n) }
const tension = (g: Game, n: number) => { g.s.flags.tension = Math.max(0, Math.min(100, g.tension + n)) }
/** 需要付材料的选项 */
const pay = (g: Game, cost: Cost, label: string, hint: string, run: () => string): Choice => ({ label, hint: `${costText(cost)}；${hint}`, need: () => g.canPay(cost), run: () => { g.pay(cost); return run() } })

// ───────── 开局：从沉船上抢下来的东西 ─────────
const PACKS: Record<string, { label: string; hint: string; run: (g: Game) => string }> = {
  tools: { label: '工具箱', hint: '一上岸就会「石斧」，+4 废铁', run: g => { g.learn('axe'); g.gain('scrap', 4); return '斧头握在手里，沉甸甸的。先有它，后面的事都好办。' } },
  net: { label: '一张渔网', hint: '一上岸就会「抛网」，+6 鱼', run: g => { g.learn('net'); g.gain('fish', 6); return '网上还缠着半条绳子。撒下去第一网，就没有空着。' } },
  med: { label: '急救包', hint: '一上岸就会「草药学」，+6 草药', run: g => { g.learn('herbal'); g.gain('herb', 6); return '纱布、镊子、半瓶碘酒。希望用不上。' } },
  canvas: { label: '一卷帆布', hint: '+16 纤维 +10 木材，够搭两座草棚', run: g => { g.gain('fiber', 16); g.gain('wood', 10); return '帆布在风里哗啦作响。今晚就能有顶。' } },
  cans: { label: '两箱罐头', hint: '+16 干粮 +10 淡水，头几天不用愁吃的', run: g => { g.gain('ration', 16); g.gain('water', 10); return '罐头泡掉了标签，每一罐都像开盲盒。' } },
  book: { label: '一本工程手册', hint: '灵感 +16，什么手艺都学得快一步', run: g => { g.addInsight(16); return '第一页写着：「没有工具，就先造工具。」' } },
  flare: { label: '信号枪', hint: '头 25 天守备 +9，野兽怕它', run: g => { g.s.flags.flare = 25; return '六发信号弹。省着用，能吓退不少东西。' } },
  pots: { label: '几口铁锅', hint: '一上岸就会「陶罐」和做更多水的本事，+6 石料', run: g => { g.learn('pots'); g.gain('stone', 6); return '锅底黑得发亮。有锅就有热水，有热水就有人样。' } },
}

// ───────── 灾害前兆 ─────────
const doom = (g: Game, id: HazardId) => g.s.dooms.find(d => d.id === id)
const evac = (g: Game, id: HazardId, before: number, after: number) => { const d = doom(g, id); if (!d) return; g.s.flags.refuge_at = d.t - before; g.s.flags.refuge_until = d.t + after }
const where = (g: Game) => (g.item('refuge') ? '回声洞' : '高处的空地')
const omen = (title: string, art: EventDef['art'], id: HazardId, text: (g: Game, when: string) => string, choices: (c: Ctx) => Choice[]): EventDef => ({
  title, art, w: () => 0, omen: id,
  text: ({ g }) => { const d = doom(g, id); return text(g, d ? `${dayWord(g, d.t)}${['凌晨', '清早', '上午', '下午', '傍晚', '夜里'][Math.min(5, Math.floor((d.t % 24) / 4))]}` : '不久以后') },
  choices,
})

/** 手里没活的人越多、心情越差，权重越高 */
const hot = (g: Game, from: number, k = 1) => (g.tension > from && g.alive().length >= 5 ? ((g.tension - from) / 20) * k : 0)
const two = (g: Game) => { const a = g.pickPeople(2, p => p.id !== 'man'); return a.length === 2 ? a : null }
const met = (g: Game) => g.s.rival.met && !g.s.rival.merged

export const MORE: Record<string, EventDef> = {
  salvage: {
    title: '最后抱住的东西', art: 'sea', w: () => 0,
    init: g => { const p = shuffle(g.s, Object.keys(PACKS)); return { a: p[0], b: p[1], c: p[2] } },
    text: () => '船沉得很快。跳上救生艇以前，每个人都伸手抓了一把。\n天亮以后清点，真正留下来的只有三样——而浪又卷走了其中两样。\n你们死死按住的是：',
    choices: ({ g, data }) => [data.a, data.b, data.c].filter(k => PACKS[k as string]).map(k => { const p = PACKS[k as string]; return { label: p.label, hint: p.hint, run: () => p.run(g) } }),
  },
  charter: {
    title: '立约', art: 'town', w: () => 0,
    init: g => { const p = shuffle(g.s, Object.keys(CHARTERS).filter(c => !g.s.charters.includes(c))); return { a: p[0], b: p[1], c: p[2] } },
    text: ({ g }) => `人多了，规矩就不能只靠互相看眼色。大家坐了一圈，要给这个${['营地', '村子', '镇子', '工业镇'][g.era]}定一条往后都算数的约。`,
    choices: ({ g, data }) => [data.a, data.b, data.c].filter(k => CHARTERS[k as string]).map(k => {
      const c = CHARTERS[k as string]
      return { label: c.name, hint: `${c.desc}（长期有效）`, run: () => { g.s.charters.push(c.id); g.refreshMods(); return `「${c.name}」刻在了火塘边最平的那块石头上。` } }
    }),
  },

  omen_quake: omen('井水浑了', 'quake', 'quake', (_, w) => `井水发浑，猴子一声不响地挤在最高的树上，地底下有很闷的一声，像有人在翻身。\n是地震的前兆。多半就在${w}。`, ({ g }) => {
    const d = doom(g, 'quake'), brace = { wood: 14, fiber: 6 }
    const out = () => { if (d) { d.prep.out = 1; g.s.flags.outdoors = d.t + 2 } }
    return [
      { label: '今晚全都睡空地', hint: '睡得差一些；房子塌了也砸不到人', run: () => { out(); return '铺盖一床挨一床搬到了火边。有人数着星星，有人数着人头。' } },
      pay(g, brace, '连夜把房梁撑起来', '建筑损伤 −38%，全员体力 −12', () => { if (d) d.prep.brace = 1; tired(g, 12); return '斜撑一根根顶上去，敲到半夜。' }),
      pay(g, brace, '撑好房梁，人也睡外面', '两样都占；全员体力 −22', () => { if (d) d.prep.brace = 1; out(); tired(g, 22); return '敲完最后一根，所有人都躺在了空地上，没有人睡得着。' }),
      { label: '多半是虚惊', hint: '什么都不花', run: () => '有人把耳朵贴在地上听了一会儿，说：什么也没有。' },
    ]
  }),
  omen_tsunami: omen('海退出去了', 'wave', 'tsunami', (g, w) => `海水往后退了几百米，露出一大片从没见过的海床，鱼在烂泥里扑腾。\n沈渡的日记里写过这个：「海退得越远，回来得越高。」大浪${w}就到。${g.built('seawall').length ? '' : '\n你们和海之间，什么也没有。'}`, ({ g }) => {
    const d = doom(g, 'tsunami'), high = () => { if (d) d.prep.high = 1; evac(g, 'tsunami', 9, 3) }
    return [
      { label: `立刻全员撤到${where(g)}`, hint: '停工半天；人不会有事，营地听天由命', run: () => { high(); return '「别捡鱼了，跑！」' } },
      { label: '先把粮食搬上坡，再撤', hint: '全员体力 −26；存粮少丢七成', run: () => { if (d) d.prep.haul = 1; tired(g, 26); high(); return '一筐接一筐往上传。最后一个人上坡时，海平线上已经多了一道白线。' } },
      pay(g, { stone: 12, fiber: 10 }, '垒沙袋，留下来守', '浪头 −18%；人留在低处，可能被卷走', () => { if (d) d.prep.sandbag = 1; tired(g, 18); return '沙袋垒到齐胸高。每个人都在听海的声音，可是海没有声音。' }),
      { label: '趁机去捡鱼', hint: '+22 鱼；然后就看命了', run: () => { g.gain('fish', 22); return '满滩的鱼，伸手就是。没有人往海那边看。' } },
    ]
  }),
  omen_eruption: omen('山在冒烟', 'volcano', 'eruption', (g, w) => `黑石山顶升起一根灰白的烟柱，溪水烫得伸不进手。山要醒了，估计是${w}。\n熔岩会顺着山沟往下走，火山灰会盖住所有东西。${g.has('drainage') ? '好在导流渠已经挖好。' : ''}`, ({ g }) => {
    const d = doom(g, 'eruption'), go = () => evac(g, 'eruption', 7, 9)
    return [
      { label: `到时候撤到${where(g)}`, hint: '人不会有事；田和水会被灰盖住', run: () => { go(); return '每个人都收拾好了一个随时能背走的包袱。' } },
      pay(g, { fiber: 12, wood: 6 }, '盖住水和田，再撤', '灰雨损失 −70%', () => { if (d) d.prep.cover = 1; go(); return '能找到的帆布、蕉叶、草席全铺了上去。' }),
      pay(g, { stone: 16, wood: 10 }, '挖一条引流沟，再撤', '熔岩少走四成；全员体力 −20', () => { if (d) d.prep.ditch = 1; tired(g, 20); go(); return '沟挖得不深，可总算把那道山沟引偏了一点。' }),
      { label: '哪儿也不去', hint: '不停工；会有不少人呛伤、烫伤', run: () => '「它冒烟都冒了几百年了。」' },
    ]
  }),
  omen_beasts: omen('林子空了', 'beast', 'beasts', (g, w) => `鸟全飞走了，鹿和野猪成群地往海边挤，眼睛都是红的。林子深处有什么东西在赶它们。\n看样子${w}就会冲过来。眼下的守备是 ${Math.round(g.guardSum())}。`, ({ g }) => {
    const d = doom(g, 'beasts')
    return [
      pay(g, { wood: 14 }, '插一圈火把', '守备 +11', () => { if (d) d.prep.torch = 1; return '火把一支接一支亮起来，营地像戴了一顶王冠。' }),
      { label: '全员拿上长矛守夜', hint: g.has('spear') ? '守备 +15；全员体力 −18' : '需要先学会「长矛」', need: () => g.has('spear'), run: () => { if (d) d.prep.spears = 1; tired(g, 18); return '没有人说话。矛尖朝外，围成了一个圈。' } },
      pay(g, { fiber: 8 }, '把吃的吊到树上', '就算守不住，食物也少丢七成', () => { if (d) d.prep.hang = 1; return '绳子勒得树枝吱呀响。至少明天还有饭吃。' }),
      { label: '伤员围在中间，听天由命', hint: '什么都不花；全靠眼下的守备', run: () => '火堆添了最后一根柴。林子里静得能听见心跳。' },
    ]
  }),

  // ───────── 石湾 ─────────
  cove_meet: {
    title: '另一缕炊烟', art: 'cove', w: () => 0,
    text: ({ g }) => `转过礁石，沙滩上晾着衣服，火堆边坐着 ${Math.round(g.s.rival.pop)} 个人。双方都愣住了。\n带头的叫秦峥，是船上的保安队长：「我们以为就剩我们了。」他身后的人把粮食往后挪了挪。\n这座岛不大。往后怎么相处？`,
    choices: c => meetChoices(c),
  },
  cove_visit: {
    title: '有人走进了营地', art: 'cove', w: () => 0,
    text: ({ g }) => `三个陌生人举着双手从北边的林子里走出来。带头的叫秦峥，是船上的保安队长，他们那条艇漂到了北岸的石湾，一共 ${Math.round(g.s.rival.pop)} 个人。\n「看见你们的烟好些天了。」他把一张手画的地图放在地上，「往后怎么相处，给句话吧。」`,
    choices: c => meetChoices(c),
  },
  cove_join: {
    title: '有人想搬过来', art: 'cove', gap: 9, w: g => (met(g) && g.s.rival.stance === 'ally' && g.s.rival.folk.length > 1 ? 1.6 : 0),
    init: g => ({ a: g.s.rival.folk[0] ?? '' }),
    text: ({ g, data }) => { const d = PEOPLE[data.a as string]; return `石湾的${d.name}背着铺盖站在营地口。${d.age} 岁，${d.role}。\n「我那边睡的地方挨着崖，一下雨就掉石头。能不能……」\n现在住着 ${g.alive().length} 个人，能宽松住下 ${g.room()} 个。` },
    choices: ({ g, data }) => [
      { label: '搬过来吧', hint: `多一双手，也多一张嘴${g.alive().length >= g.room() ? '；已经住满了，会更挤' : ''}`, run: () => { const p = g.joinPerson(data.a as string, false); g.s.rival.pop--; shiftRel(g, -3); tension(g, g.crowd() ? 10 : 3); return `${nm(p)}把铺盖放下，第一件事是问：「有什么活？」` } },
      { label: '帮他把那边的棚子修好', hint: '−10 木材；石湾会记着', need: () => g.s.stock.wood >= 10, run: () => { g.use('wood', 10); shiftRel(g, 9); return '去了四个人，半天就修好了。回来时每人兜里多了一把贝壳。' } },
      { label: '我们也住不下了', hint: '关系会淡一些', run: () => { shiftRel(g, -8); return '他点点头，又背起铺盖走了回去。' } },
    ],
  },
  cove_help: {
    title: '石湾断粮了', art: 'cove', gap: 10, w: g => (met(g) && g.s.rival.stance !== 'foe' && g.day > 20 ? 1.1 : 0),
    text: () => '石湾来的人嘴唇都裂了：「网破了，三天没见着鱼。能借一点吗？记着账，一定还。」',
    choices: ({ g }) => [
      { label: '送 16 份吃的过去', hint: '关系大涨；他们缓过来会还礼', need: () => g.foodTotal() >= 18, run: () => { let n = 16; for (const f of ['fish', 'fruit', 'veg', 'meat', 'meal', 'ration'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } shiftRel(g, 18); g.s.queue.push({ id: 'cove_thanks', day: g.day + 6 }); return '他接过篮子，朝每个人都鞠了一躬。' } },
      { label: '拿东西来换', hint: '−8 食物，换 10 石料 5 废铁', need: () => g.foodTotal() >= 10, run: () => { let n = 8; for (const f of ['fish', 'fruit', 'veg', 'meat', 'meal', 'ration'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } g.gain('stone', 10); g.gain('scrap', 5); shiftRel(g, 2); return '买卖做成了，谁也没多说话。' } },
      { label: '我们自己也紧', hint: '关系变差', run: () => { shiftRel(g, -14); return '来的人站了一会儿，转身走了。' } },
    ],
  },
  cove_thanks: {
    title: '一筐还礼', art: 'cove', w: () => 0,
    text: () => '营地口放着一只编得很细的筐，里面整整齐齐码着草药、铁件和几块用叶子包好的烟熏鱼。筐底压着一张纸：「两清了。下回还来。」',
    choices: ({ g }) => [{ label: '收下', hint: '', run: () => { g.gain('herb', 6); g.gain('scrap', 6); g.gain('ration', 10); shiftRel(g, 6); g.mood(null, '一筐还礼', 6, 3); return '有人把那张纸折好，压在了火塘边的石头底下。' } }],
  },
  cove_border: {
    title: '界桩', art: 'cove', gap: 9, w: g => (met(g) && g.s.rival.stance === 'neutral' ? 1.4 : 0),
    text: () => '林子边上多了一排削尖的木桩，朝着你们这边。石湾的人说，那片果子一直是他们在摘。',
    choices: ({ g }) => [
      { label: '坐下来划条线', hint: '一人一半，关系略好', run: () => { shiftRel(g, 6); g.use('fruit', 5); return '线划在一棵歪脖子树上。两边的人都在树上刻了名字。' } },
      { label: '把木桩拔了', hint: '出口气；关系大跌', run: () => { shiftRel(g, -18); g.gain('wood', 7); g.mood(null, '没让着他们', 7, 3); if (g.s.rival.rel < 18) { breakOff(g); return '木桩拔到一半，两边动了手。从这天起，谁也不跟谁说话了。' } return '木桩当柴烧了。对面的火堆边，有人一直站着往这边看。' } },
      { label: '让给他们', hint: '息事宁人，自己人会不痛快', run: () => { shiftRel(g, 10); g.mood(null, '又让了一步', -5, 3); return '果子而已。可有人整晚没说话。' } },
    ],
  },
  cove_contest: {
    title: '比一场', art: 'cove', gap: 12, w: g => (met(g) && g.day > 18 ? 0.9 : 0),
    text: ({ g }) => `石湾那边喊话过来：${g.s.rival.stance === 'foe' ? '「别光躲在墙后头，敢不敢比一场？」' : '「闲着也是闲着，比一场？」'}\n划船、扛木头、拔河，三局两胜。`,
    choices: ({ g }) => [
      { label: '派最壮的上', hint: '全员体力 −16；看两边的人手', run: () => {
        tired(g, 16)
        const mine = g.home().filter(p => !g.bedridden(p)).reduce((a, p) => a + 1 + g.level(p, 'wood') * 0.4 + p.eng * 0.004, 0), won = chance(g.s, Math.max(0.15, Math.min(0.88, mine / (mine + g.s.rival.pop * 1.5))))
        if (won) { g.s.rival.won++; g.mood(null, '赢了石湾', 13, 5); g.gain('scrap', 6); g.gain('ingot', g.era ? 4 : 0); shiftRel(g, 3); return '最后一局拔河，绳子上全是汗。赢了！输的那边按说好的，抬来一箱铁件。' }
        g.s.rival.lost++; g.mood(null, '输给了石湾', -6, 3); g.use('ration', 6); shiftRel(g, 5); return '就差一口气。愿赌服输，六份干粮送了过去。'
      } },
      { label: '办成一场运动会，不论输赢', hint: '−8 食物；两边心情都好，争端 −15', need: () => g.foodTotal() >= 12, run: () => { let n = 8; for (const f of ['meal', 'fruit', 'veg', 'fish'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } shiftRel(g, 12); tension(g, -15); g.mood(null, '那场运动会', 11, 5); return '顾阿公当裁判，谁都没赢，谁都笑到肚子疼。' } },
      { label: '没空', hint: '', run: () => { shiftRel(g, -3); return '对面嘘了一声。' } },
    ],
  },
  cove_merge: {
    title: '两堆火，并成一堆', art: 'town', once: true, w: g => (met(g) && g.s.rival.stance === 'ally' && g.s.rival.rel >= 72 && g.era >= 1 ? 4 : 0),
    text: ({ g }) => `秦峥这次是一个人来的，坐在火边，烤了很久的手。\n「那边还剩 ${g.s.rival.folk.length} 个能干活的。我想了想，两堆火，不如并成一堆。」\n现在住着 ${g.alive().length} 个人，能宽松住下 ${g.room()} 个。`,
    choices: ({ g }) => [
      { label: '合村', hint: `石湾的 ${g.s.rival.folk.length} 个人全部加入，带来家当；人口压力和争端都会上来`, run: () => { const who = merge(g); return `${who}——一个个名字写上了花名册。那天夜里只点了一堆火，很大的一堆。` } },
      { label: '还是当邻居好', hint: '保持结盟，关系不变', run: () => '「行。」他笑了笑，「那就常来往。」' },
    ],
  },
  cove_yield: {
    title: '一面白旗', art: 'cove', w: () => 0,
    text: () => '石湾的旗降了下来，换上了一件白衬衫。秦峥站在空地中央，矛插在地上：「打不动了。人你看着办，别为难他们就行。」',
    choices: ({ g }) => [
      { label: '收下他们，一视同仁', hint: '全部加入；争端会上升', run: () => { const who = merge(g); tension(g, 12); return `${who}走进营地时低着头。有人递过去一碗热汤，谁也没说话。` } },
      { label: '要一批物资，各过各的', hint: '+30 石料 +12 废铁 +8 铁锭，从此井水不犯河水', run: () => { g.gain('stone', 30); g.gain('scrap', 12); g.gain('ingot', 8); g.s.rival.stance = 'neutral'; g.s.rival.rel = 34; g.s.rival.might = 12; g.s.rival.claim = null; refreshDeals(g); return '东西抬走以后，那件白衬衫还在风里晃了很久。' } },
      { label: '扶他起来，结盟', hint: '从头来过：关系到 60，成为盟友', run: () => { g.s.rival.rel = 60; g.s.rival.stance = 'ally'; g.s.rival.claim = null; refreshDeals(g); g.mood(null, '仇也能解', 10, 6); return '秦峥握住伸过来的手，愣了好一会儿。' } },
    ],
  },
  cove_truce: {
    title: '隔着火堆喊话', art: 'cove', gap: 10, w: g => (met(g) && g.s.rival.stance === 'foe' ? 1.2 : 0),
    text: ({ g }) => `石湾派了宁宁来。她站在矛尖够不着的地方喊：「${g.s.rival.claim ? '那块地方我们还给你们，' : ''}这么耗下去，两边都得死人。停了吧！」`,
    choices: ({ g }) => [
      { label: '停手，各退一步', hint: '不再对立，关系回到客气', run: () => { const r = g.s.rival; r.stance = 'neutral'; r.rel = 38; r.claim = null; refreshDeals(g); g.mood(null, '总算停了', 5, 4); return '两边各自往后退了十步。风里终于没有别的声音了。' } },
      { label: '让他们赔', hint: '+12 石料 +6 废铁；对立继续', run: () => { g.gain('stone', 12); g.gain('scrap', 6); shiftRel(g, -5); return '宁宁放下东西就走了，一次也没回头。' } },
      { label: '赶走她', hint: '士气上涨，仇更深', run: () => { shiftRel(g, -10); g.mood(null, '绝不低头', 7, 4); claimSome(g); return '她把手拢在嘴边又喊了一句什么，被风吹散了。' } },
    ],
  },

  // ───────── 人多了以后 ─────────
  theft: {
    title: '少了三份口粮', art: 'night', gap: 8, w: g => hot(g, 18, 1.5), who: two,
    text: ({ who }) => `早上清点，少了三份口粮。${nm(who[0])}说昨晚看见${nm(who[1])}在粮堆边上转。${nm(who[1])}的脸一下子红到了脖子根。`,
    choices: ({ g, who: [a, b] }) => [
      { label: '搜铺位', hint: '查个水落石出；不管结果如何，都会有人寒心', run: () => { if (chance(g.s, 0.55)) { g.mood(b, '被当众翻了铺盖', -14, 5); tension(g, -10); g.gain('ration', 3); return `在${nm(b)}的铺底下找到了。他一直低着头：「我就是怕，怕哪天没有了。」`.replace('他', PEOPLE[b.id].look.f ? '她' : '他') } g.mood(b, '被冤枉了', -20, 7); g.mood(a, '说错了话', -8, 4); tension(g, 8); return '翻遍了也没有。角落里窜出一只肥老鼠，嘴里叼着半块饼。' } },
      { label: '谁也不追究，口粮改成当众分', hint: '争端 −14', run: () => { tension(g, -14); g.mood(null, '分得明明白白', 4, 4); return '从那天起，每顿饭都在火边一份一份地分，谁都看得见。' } },
      { label: '扣一天的饭', hint: '杀一儆百；争端会上升', run: () => { g.mood(b, '饿了一天', -16, 6); b.sat = Math.max(5, b.sat - 25); tension(g, 9); return '没有人再偷。也没有人再说笑。' } },
    ],
  },
  brawl: {
    title: '动手了', art: 'people', gap: 9, w: g => hot(g, 34, 1.8), who: two,
    text: ({ who }) => `先是推搡，然后是拳头。${nm(who[0])}和${nm(who[1])}滚在地上，旁边的人分成了两边。`,
    choices: ({ g, who: [a, b] }) => [
      { label: '冲上去拉开', hint: '可能有人挂彩；争端 −12', run: () => { tension(g, -12); if (chance(g.s, 0.5)) g.ail(a, 'injury', 28); g.mood(a, '脑子一热', -6, 3); g.mood(b, '脑子一热', -6, 3); return '拉开以后，两个人都坐在地上喘气，谁也想不起来是为了什么。' } },
      { label: '开大会，把话说透', hint: '停工半天，全员体力 +6；争端 −26', run: () => { tension(g, -26); for (const p of g.alive()) p.eng = Math.min(100, p.eng + 6); g.addInsight(-Math.min(4, g.s.insight)); return '从中午说到天黑。说到最后，说的都是怕。' } },
      { label: '打完就好了', hint: '两人都会受伤；争端 −6', run: () => { tension(g, -6); g.ail(a, 'injury', 34); g.ail(b, 'injury', 34); return '打完了，也没好。' } },
    ],
  },
  walkout: {
    title: '没人出工', art: 'camp', gap: 14, w: g => hot(g, 46, 2) * (g.s.policies.hours === 2 || g.s.policies.ration === 0 ? 2 : 1),
    text: ({ g }) => `太阳出来了，工具还靠在墙边。一群人坐在火边不动。\n「${g.s.policies.hours === 2 ? '天天干到看不见手指头' : g.s.policies.ration === 0 ? '吃一半的饭，干一整天的活' : '人越来越多，活倒是一点没少'}，这日子图什么？」`,
    choices: ({ g }) => [
      { label: '答应：工时改回标准，口粮管够', hint: '争端 −30，心情上涨', run: () => { if (g.s.policies.hours === 2) g.s.policies.hours = 1; if (g.s.policies.ration === 0) g.s.policies.ration = 1; tension(g, -30); g.mood(null, '说话有人听', 9, 5); return '「早说嘛。」第一个人站起来，拿走了自己的斧头。' } },
      { label: '办一桌，边吃边谈', hint: '−14 食物；争端 −22', need: () => g.foodTotal() >= 18, run: () => { let n = 14; for (const f of ['meal', 'fruit', 'veg', 'fish', 'meat', 'ration'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } tension(g, -22); g.mood(null, '一桌好饭', 7, 3); return '吃到第二碗，火气就下去了一半。' } },
      { label: '不干活的没饭吃', hint: '立刻复工；争端 +8，心情大跌', run: () => { tension(g, 8); g.mood(null, '被逼着上工', -12, 5); return '工具一件件被拿走了。谁都没抬头。' } },
    ],
  },
  split: {
    title: '有人要分家', art: 'people', once: false, gap: 22, w: g => (g.alive().length >= 9 ? hot(g, 55, 2.4) : 0),
    who: g => { const a = g.alive().filter(p => p.coma <= 0 && p.id !== 'man' && !g.atSea(p)).sort((x, y) => x.mor - y.mor).slice(0, 2); return a.length === 2 ? a : null },
    text: ({ who }) => `${nm(who[0])}和${nm(who[1])}收拾好了包袱：「这里人太多，话也太多。我们想去岛那头自己过。」`,
    choices: ({ g, who }) => [
      { label: '让他们走，分一份家当', hint: `−12 食物 −12 木材；少两个人，争端 −35${met(g) ? '；他们会去石湾' : ''}`, need: () => g.s.stock.wood >= 12 && g.foodTotal() >= 14, run: () => { g.use('wood', 12); let n = 12; for (const f of ['ration', 'fruit', 'veg', 'fish', 'meal'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } for (const p of who) g.leave(p.id); if (met(g)) { g.s.rival.pop += 2; g.s.rival.folk.push(...who.map(p => p.id)); shiftRel(g, 6) } tension(g, -35); return '走的人和留的人，在路口站了很久。' } },
      { label: '请他们当管事的', hint: '争端 −18，两人心情大涨；其他人有点不服', run: () => { for (const p of who) g.mood(p, '说话算数了', 20, 8); g.mood(null, '凭什么是他们', -4, 4); tension(g, -18); return '「那得先把茅房挪远一点。」新管事上任第一句话。' } },
      { label: '谁也不许走', hint: '争端 +10；这事没完', run: () => { tension(g, 10); for (const p of who) g.mood(p, '走不了', -14, 6); return '包袱被放下了，可一直没有拆开。' } },
    ],
  },
  rescued: {
    title: '船上多了一个人', art: 'sea', w: () => 0,
    init: g => ({ a: g.newcomer() }),
    text: ({ data }) => { const d = PEOPLE[data.a as string]; return `出海的人不是自己回来的。船尾裹着毯子的那位叫${d.name}，${d.age} 岁，${d.role}，在一块礁石上熬了不知道多少天。` },
    choices: ({ g, data }) => joinOrNot(g, data.a as string),
  },
  drifters: {
    title: '又有人漂来了', art: 'sea', gap: 9, w: g => (g.day > 14 && g.alive().length < g.room() + 3 && !(g.s.reserve.length && g.day <= 44) ? 1.5 : 0),
    init: g => ({ a: g.newcomer() }),
    text: ({ g, data }) => { const d = PEOPLE[data.a as string]; return `一只扎得歪歪扭扭的筏子搁在了滩上。上面的人自称${d.name}，${d.role}，${d.age} 岁：「看见你们的光，就一直往这边划。」\n现在住着 ${g.alive().length} 个人，能宽松住下 ${g.room()} 个。` },
    choices: ({ g, data }) => joinOrNot(g, data.a as string),
  },

  // ───────── 建设以后才会遇上的事 ─────────
  cavein: {
    title: '矿道塌了一截', art: 'ore', gap: 14, w: g => (g.built('mine').length ? 1.2 : 0), who: g => g.pickPeople(1, p => p.job === 'stone'),
    text: ({ who }) => `一声闷响，矿口喷出一股灰。${nm(who[0])}还在里面。`,
    choices: ({ g, who: [p] }) => [
      { label: '所有人去挖', hint: '全员体力 −22；人能平安出来', run: () => { tired(g, 22); g.mood(p, '他们把我挖出来了', 18, 7); g.mood(null, '一个都没少', 6, 3); return `挖了三个小时。${nm(p)}出来的第一句话是：「里头还有好大一片矿。」` } },
      pay(g, { wood: 12 }, '先打支撑，再进去', '人受轻伤，矿道往后更稳', () => { g.ail(p, 'injury', 30); for (const b of g.built('mine')) b.hp = Math.min(130, b.hp + 25); return '一根一根顶住，再一寸一寸往里摸。' }),
      { label: '等里面的人自己想办法', hint: '不耽误事；伤会很重，大家都看着', run: () => { g.ail(p, 'injury', 66); g.mood(null, '没人去救他', -12, 6); return '天黑时，矿口爬出来一个灰扑扑的人。' } },
    ],
  },
  furnace: {
    title: '炉子喘不上气', art: 'fire', gap: 12, w: g => (g.built('smelter').length ? 1 : 0),
    text: () => '高炉的火色不对，发白，还一鼓一鼓的。再烧下去，不是出一炉好钢，就是把炉子崩了。',
    choices: ({ g }) => [
      { label: '压住风门，慢慢降下来', hint: '稳妥；这一炉废了', run: () => { g.use('ore', 5); return '火一点点暗下去。炉底扒出来一坨谁也不认识的东西。' } },
      { label: '赌一把，再加一把火', hint: '六成多出一炉好铁；不然炉子要修', run: () => { if (chance(g.s, 0.6)) { g.gain('ingot', 9); g.addInsight(5); return '铁水淌出来的时候，亮得没法直视。' } const b = g.built('smelter')[0]; b.hp = Math.min(b.hp, 28); return '砰的一声。没人受伤，炉门飞出去二十米。' } },
    ],
  },
  roadside: {
    title: '路边的摊子', art: 'town', gap: 12, w: g => ((g.s.counters.roads ?? 0) > 0 ? 1.1 : 0), who: g => g.pickPeople(1),
    text: ({ who }) => `路修通以后，${nm(who[0])}在路口支了张小桌：贝壳换椰子，椰子换故事，故事换一顿饭。居然天天有人排队。`,
    choices: ({ g, who: [p] }) => [
      { label: '由着它热闹', hint: '心情上涨，争端 −8', run: () => { g.mood(null, '路口的小摊', 8, 6); g.mood(p, '生意不错', 10, 6); tension(g, -8); return '第三天，隔壁又多了一张桌子。' } },
      { label: '定个规矩，抽一成', hint: '+8 石料 +6 木材 +3 草药', run: () => { g.gain('stone', 8); g.gain('wood', 6); g.gain('herb', 3); return '「税」这个字，第一次出现在了岛上。' } },
    ],
  },
  trader: {
    title: '一艘过路的小船', art: 'ship', gap: 13, w: g => (g.built('dock').length ? 1.5 : 0),
    init: g => ({ a: irange(g.s, 0, 2) }),
    text: () => '一条漆成蓝色的小货船在码头外下了锚。船老大是个晒得漆黑的老太太：「不载人，船小。货嘛，可以谈。」',
    choices: ({ g, data }) => [
      ...[
        [pay(g, { wood: 24 }, '木料换铁锭', `+${tk(g, 9)} 铁锭`, () => { g.gain('ingot', tk(g, 9)); return '她拿手指敲了敲木头：「好料。」' })],
        [pay(g, { stone: 22 }, '石料换机件', `+${tk(g, 5)} 机件`, () => { g.gain('parts', tk(g, 5)); return '压舱石卖出了机器的价钱。' })],
        [pay(g, { fiber: 18 }, '绳索换药品', `+${tk(g, 11)} 草药`, () => { g.gain('herb', tk(g, 11)); return '她把绳子盘了三遍，很满意。' })],
      ][data.a as number],
      { label: '用吃的换消息', hint: '−10 食物；看清下一场灾害，灵感 +8', need: () => g.foodTotal() >= 12, run: () => { let n = 10; for (const f of ['meal', 'fruit', 'veg', 'fish', 'ration'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } g.addInsight(8); const d = g.s.dooms[0]; if (d) { d.known = 2; return `她边吃边说：「${dayWord(g, d.t)}前后，当心${HAZARDS[d.id].name}。我这把老骨头比仪器准。」` } return '「往后这阵子？太平得很。」她又添了一碗。' } },
      { label: '挥手送她走', hint: '', run: () => '小蓝船拉了一声笛，慢慢消失在雾里。' },
    ],
  },
  meteor: {
    title: '流星雨', art: 'night', gap: 40, w: g => (g.day > 9 && (g.weatherId === 'sunny' || g.weatherId === 'cloudy') ? 0.7 : 0),
    text: () => '先是一颗，然后是几百颗，把海面照得一明一暗。最大的那颗拖着绿色的尾巴，落在了山后面。',
    choices: ({ g }) => [
      { label: '去找那块石头', hint: '几个人累一天；也许能捡到铁', run: () => { for (const p of g.pickPeople(2)) p.eng = Math.max(8, p.eng - 30); if (chance(g.s, 0.7)) { g.gain('ingot', 7); g.addInsight(6); return '坑里的石头还是温的，沉得要命——几乎是一整块铁。' } return '找了一整天，只找到一片烧焦的草。不过风景不错。' } },
      { label: '躺在沙滩上许愿', hint: '心情上涨，争端 −10', run: () => { g.mood(null, '那场流星雨', 12, 6); tension(g, -10); return '没有人说自己许了什么。大家许的其实是同一个。' } },
    ],
  },
  bloom: {
    title: '红色的海', art: 'sea', gap: 25, w: g => (g.day > 12 ? 0.8 : 0),
    text: () => '一夜之间，近海变成了铁锈色，死鱼一片一片地翻着肚皮。是赤潮。',
    choices: ({ g }) => [
      { label: '收网，几天别碰海里的东西', hint: '5 天内捕鱼产量减半', run: () => { g.s.flags.shark = g.s.t + 120; return '网晾在架子上，海鸥也不来了。' } },
      { label: '趁还没臭，捞一批回来腌', hint: '+14 干粮；可能有人中毒', run: () => { g.gain('ration', 14); g.s.flags.shark = g.s.t + 120; for (const p of g.pickPeople(2)) if (chance(g.s, 0.45)) g.ail(p, 'poison', range(g.s, 35, 58)); return '盐下得很重。吃的时候，每个人都先闻了三遍。' } },
    ],
  },
  hermit: {
    title: '石像下的灯', art: 'night', once: true, w: g => (g.regionOpen('ruins') ? 1 : 0),
    text: () => '石像台地上亮了一整夜的灯。早上去看，灯还温着，旁边摆着一张用炭画的图：山的剖面，里面有一条红线，画到了你们营地的位置。',
    choices: ({ g }) => [
      { label: '照着图去研究', hint: '灵感 +12；看清最近的一场灾害', run: () => { g.addInsight(12); const d = g.s.dooms[0]; if (d) d.known = 2; return d ? `红线旁边有一串刻痕。数了数：${dayWord(g, d.t)}，${HAZARDS[d.id].name}。` : '画图的人好像比谁都了解这座岛。' } },
      { label: '留下一篮吃的', hint: '−6 食物；过几天再来看看', need: () => g.foodTotal() >= 8, run: () => { let n = 6; for (const f of ['meal', 'fruit', 'veg'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } g.s.queue.push({ id: 'hermit2', day: g.day + 4 }); return '篮子放在石像脚边。没有人回头，但都竖着耳朵。' } },
    ],
  },
  hermit2: {
    title: '空篮子', art: 'night', w: () => 0,
    text: () => '篮子空了，里面放着一把很旧的钥匙，和一叠写满字的纸：潮汐、风向、哪块地能种什么，一写就是十几年。',
    choices: ({ g }) => [{ label: '读给所有人听', hint: '', run: () => { g.addInsight(20); g.item('seeds') ? g.gain('herb', 8) : g.addItem('seeds'); g.mood(null, '原来一直有人看着我们', 9, 7); return '纸的最后一行是：「别来找我。你们过得挺好的。」' } }],
  },
  whales: {
    title: '工地上的歌', art: 'camp', gap: 15, w: g => (g.s.buildings.some(b => b.progress < 1) && g.alive().length >= 5 ? 0.9 : 0), who: g => g.pickPeople(1),
    text: ({ who }) => `${nm(who[0])}起了个头，扛木头的人一句接一句地和，号子声传出去老远。`,
    choices: ({ g }) => [
      { label: '跟着一起唱', hint: '在建的工程立刻推进四分之一；全员体力 −10', run: () => { for (const b of g.s.buildings) if (b.progress < 1) b.progress = Math.min(0.97, b.progress + 0.25); tired(g, 10); return '一首唱完，梁已经上去了。' } },
      { label: '听着就好', hint: '心情上涨', run: () => { g.mood(null, '工地上的歌', 7, 4); return '调子很老，谁也说不清是哪里的。' } },
    ],
  },

  // ───────── 无尽模式：船每 60 天来一次 ─────────
  ship: {
    title: '汽笛响了', art: 'ship', w: () => 0,
    text: ({ g }) => `第 ${g.day} 天，船来了。船长站在舷梯上，看着${['岸边的草棚', '炊烟里的村子', '石头路和钟声', '满街的灯和烟囱'][g.era]}，把准备好的话咽了回去。\n「我是来接你们回家的。」他说，「不过看样子……你们得自己拿主意。」`,
    choices: ({ g }) => [
      { label: '上船，回家', hint: '旅程到此为止，结算这座岛的一切', run: () => { g.s.over = 'win'; g.s.flags.home = 1; return '' } },
      { label: '留下来，只跟船做买卖', hint: `得到 ${tk(g, 24)} 干粮、${tk(g, 8)} 草药、${tk(g, 6 + g.era * 3)} 机件、${tk(g, 8 + g.era * 4)} 铁锭`, run: () => { g.gain('ration', tk(g, 24)); g.gain('herb', tk(g, 8)); g.gain('parts', tk(g, 6 + g.era * 3)); g.gain('ingot', tk(g, 8 + g.era * 4)); return stay(g, '货卸了一整个上午。船走的时候，码头上没有人哭。') } },
      { label: '想走的人走，想留的人留', hint: '心情最低的几个人会离开；争端清零，留下的人心更齐', need: () => g.alive().length >= 5, run: () => { const n = Math.max(1, Math.round(g.alive().length * 0.2)), go = g.home().sort((a, b) => a.mor - b.mor).slice(0, n); const names = go.map(nm).join('、'); for (const p of go) g.leave(p.id); g.s.counters.homed = (g.s.counters.homed ?? 0) + n; g.s.flags.tension = 0; g.mood(null, '留下来的人', 14, 10); g.gain('ration', 12); return stay(g, `${names}上了船。舷梯收起来以后，又是很久的挥手。`) } },
      { label: '托船长带话：这里还收人', hint: `三个新人下船；现在 ${g.alive().length} 人，能宽松住下 ${g.room()} 人`, run: () => { const w = [0, 1, 2].map(() => { const p = g.joinPerson(g.newcomer(), false); return nm(p) }); tension(g, 8); g.gain('ration', 10); return stay(g, `${w.join('、')}提着箱子站在滩上，眼睛亮亮的。`) } },
    ],
  },
}

function stay(g: Game, text: string) {
  g.s.flags.ship = 0; g.count('ships')
  g.mood(null, '船又开走了', -4, 4)
  g.say(`第 ${g.cycle + 2} 轮六十天开始了。风会更硬一些，灾也会更多一些。`, 'story')
  return text
}
const tk = (g: Game, n: number) => Math.round(n * g.tradeK())
function joinOrNot(g: Game, id: string): Choice[] {
  const d = PEOPLE[id], full = g.alive().length >= g.room()
  return [
    { label: `留下${d.look.f ? '她' : '他'}`, hint: `多一双手，也多一张嘴${full ? '；已经住满了，会更挤，争端会上升' : ''}`, run: () => { const p = g.joinPerson(id); if (full) tension(g, 8); return `${nm(p)}喝完两碗热水，才说出第一句完整的话。` } },
    { label: '给一份口粮，指条路', hint: '−4 食物；大家心里不好受', run: () => { let n = 4; for (const f of ['fruit', 'ration', 'fish', 'veg'] as ResId[]) { n -= g.use(f, n); if (n <= 0) break } g.mood(null, '没有留下那个人', -7, 4); return `${d.name}道了谢，沿着海岸线走远了。` } },
  ]
}
function meetChoices({ g }: Ctx): Choice[] {
  return [
    { label: '结盟，一起过', hint: '互相搭手、能交换、有难同当；会有人想搬过来，人多了争端也多', run: () => { g.s.rival.rel = Math.max(58, g.s.rival.rel); ally(g); const p = invite(g, 1)[0]; tension(g, 6); return `两边的火堆第一次照到了同一群人。${p ? `${nm(p)}当天就跟着过来帮忙了。` : ''}` } },
    { label: '各过各的，常来常往', hint: '能做买卖，互不相欠；往后再看', run: () => { g.s.rival.stance = 'neutral'; refreshDeals(g); shiftRel(g, 4); return '「那就这么说定了。」秦峥伸出手，掌心全是老茧。' } },
    { label: '这岛就这么大，先到先得', hint: '全员憋着一口气，士气上涨；他们会占地盘、夜里来拿东西', run: () => { breakOff(g); return '秦峥看了你很久，把那只伸到一半的手收了回去。' } },
  ]
}
