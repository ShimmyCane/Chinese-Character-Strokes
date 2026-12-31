// The questions, apart from the engine. Simplified characters.
// Each skill has five stages; the check climbs until a stage is not passed (2 of 3 passes).
// listen: hear `say`, tap the first choice (choices are shuffled). A choice is {p: picture, m: motion, at: place}.
// speak:  show a picture and ask aloud; a grown-up marks the answer.
// read:   show `text`, tap the matching picture (first choice).
// write:  trace or write `ch` in stroke order.
const P = (p, m, at) => ({ p, m, at });
window.ITEMS = {
  listen: [
    [ {say:'狗', c:[P('🐶'),P('🐱'),P('🐟'),P('🐦')]}, {say:'苹果', c:[P('🍎'),P('🍌'),P('🍞'),P('🥛')]}, {say:'眼睛', c:[P('👁️'),P('👂'),P('👃'),P('👄')]} ],
    [ {say:'两只猫', c:[P('🐱🐱'),P('🐱🐱🐱'),P('🐶🐶'),P('🐱')]}, {say:'大象和小鸟', c:[P('🐘🐦'),P('🐘🐟'),P('🐄🐦'),P('🐘🐱')]}, {say:'我想喝水', c:[P('🧒💧'),P('🧒🍚'),P('🧒😴'),P('🧒⚽')]} ],
    [ {say:'小狗在跑', c:[P('🐶','run'),P('🐶','sleep'),P('🐶','jump'),P('🐱','run')]}, {say:'小兔子在跳', c:[P('🐰','jump'),P('🐰','sleep'),P('🐰','spin'),P('🐸','jump')]}, {say:'小猫在睡觉', c:[P('🐱','sleep'),P('🐱','jump'),P('🐱','run'),P('🐶','sleep')]} ],
    [ {say:'小猫在盒子下面', c:[P('🐱',0,'under'),P('🐱',0,'on'),P('🐱',0,'in'),P('🐱',0,'beside')]}, {say:'球在盒子里面', c:[P('⚽',0,'in'),P('⚽',0,'under'),P('⚽',0,'on'),P('⚽',0,'beside')]}, {say:'小鸟在盒子上面', c:[P('🐦',0,'on'),P('🐦',0,'in'),P('🐦',0,'under'),P('🐦',0,'beside')]} ],
    [ {say:'下雨了，小明没带伞，所以他很湿。小明怎么了？', c:[P('🧒💦'),P('🧒☀️'),P('🧒😴'),P('🧒🍚')]}, {say:'妹妹先吃饭，然后刷牙，最后睡觉。她最后做什么？', c:[P('🛌'),P('🍚'),P('🪥'),P('📖')]}, {say:'哥哥喜欢游泳，可是今天太冷了，他只好在家画画。他今天做什么？', c:[P('🎨'),P('🏊'),P('⚽'),P('🚲')]} ]
  ],
  speak: [
    [ {show:P('🐱'), ask:'这是什么？', hope:'猫 / 小猫'}, {show:P('🍌'), ask:'这是什么？', hope:'香蕉'}, {show:P('🚗'), ask:'这是什么？', hope:'车 / 汽车'} ],
    [ {show:P('🐶🐶🐶'), ask:'这里有什么？有几个？', hope:'三只狗'}, {show:P('🔴🔵'), ask:'这是什么颜色？', hope:'红色和蓝色'}, {show:P('🧒🍚'), ask:'他在做什么？', hope:'他在吃饭'} ],
    [ {show:P('🐟','spin'), ask:'小鱼在做什么？', hope:'小鱼在转圈 / 游'}, {show:P('🐸','jump'), ask:'小青蛙在做什么？', hope:'青蛙在跳'}, {show:P('🐻','sleep'), ask:'小熊怎么了？', hope:'小熊在睡觉'} ],
    [ {show:P('🐶',0,'in'), ask:'小狗在哪里？', hope:'在盒子里面'}, {show:P('⚽',0,'under'), ask:'球在哪里？', hope:'在盒子下面'}, {show:P('🧒😢🍦'), ask:'他为什么哭？', hope:'因为冰淇淋掉了 / 他想吃'} ],
    [ {show:P('🌧️ ➜ ☂️ ➜ 🌈'), ask:'请讲一讲这个故事。', hope:'先…然后…最后…'}, {show:P('🥚 ➜ 🐣 ➜ 🐔'), ask:'请讲一讲这个故事。', hope:'三句连起来的话'}, {show:P('🎂🎁🎈'), ask:'说说你的生日。', hope:'两三句自己的话'} ]
  ],
  read: [
    [ {text:'人', c:['🧍','🐶','🌳','🚗']}, {text:'口', c:['👄','👂','✋','🦶']}, {text:'三', c:['🍎🍎🍎','🍎','🍎🍎','🍎🍎🍎🍎']} ],
    [ {text:'山', c:['⛰️','🔥','💧','🌙']}, {text:'火', c:['🔥','💧','⛰️','☀️']}, {text:'月', c:['🌙','☀️','⭐','☁️']} ],
    [ {text:'小鸟', c:['🐦','🐘','🐟','🐄']}, {text:'大树', c:['🌳','🌱','🌸','🏠']}, {text:'下雨', c:['🌧️','☀️','❄️','🌈']} ],
    [ {text:'我喜欢吃苹果。', c:['😋🍎','😋🍌','🎨🍎','😴']}, {text:'小猫在看书。', c:['🐱📖','🐱⚽','🐶📖','🐱💤']}, {text:'天上有白云。', c:['☁️','🌊','🌳','🐟']} ],
    [ {text:'太阳下山了，我们回家吧。', c:['🌇🏠','🌅🏫','🌧️🏠','🌙🛝']}, {text:'爸爸开车送妹妹去学校。', c:['🚗🏫','🚲🏫','🚗🏥','🚌🏠']}, {text:'因为天气很热，所以他想吃冰淇淋。', c:['🥵🍦','🥶🍲','😴🛌','🏊🌧️']} ]
  ],
  write: [
    [ {ch:'一'}, {ch:'二'}, {ch:'十'} ], [ {ch:'人'}, {ch:'口'}, {ch:'大'} ], [ {ch:'山'}, {ch:'月'}, {ch:'水'} ],
    [ {ch:'木'}, {ch:'手'}, {ch:'羊'} ], [ {ch:'我'}, {ch:'爱'}, {ch:'家'} ]
  ]
};

// Talk: open tasks recorded as raw audio, for a person (and tools/listen.py) to study later.
window.TALK = [
  { id:'chat', title:'聊一聊 Chat', show:'💬', ask:'你喜欢玩什么？为什么？', help:'Ask follow-ups: 然后呢？ 怎么玩？ Wait five seconds. Do not correct.' },
  { id:'repeat', title:'跟我说 Say it again', show:'🔁', ask:'请跟我说。', help:'Say each sentence once, child repeats: 小狗跑了。／ 我把苹果吃了。／ 妈妈买的那本书很好看。／ 虽然下雨了，可是我们还是去公园。' },
  { id:'story', title:'看图讲故事 Tell the story', show:'🐱🌳🐦 ➜ 🐱🧗 ➜ 🐦💨 ➜ 🐶🪜', ask:'看这些图，给我讲一个故事。', help:'Let the child tell it alone. Only say 然后呢？' },
  { id:'retell', title:'再讲一遍 Retell', show:'👂 ➜ 🗣️', ask:'我讲一个故事，你再讲给我听。', help:'Read aloud: 小熊想吃蜂蜜。他爬到树上，可是蜜蜂生气了。小熊赶快跳进河里。后来，朋友给了他一小碗蜂蜜，他很高兴。' },
  { id:'teach', title:'你当老师 You teach', show:'🧑‍🏫', ask:'教我玩一个你喜欢的游戏。', help:'Play along and make one mistake, so the child has to explain.' }
];
