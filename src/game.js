const DOWNLOAD_URL = 'https://adalf0722.github.io/snapbar/';
const $ = id => document.getElementById(id);

const moods = {
  sleep: '打瞌睡', peek: '偷看一眼', press: '按下按鈕',
  smug: '露出得意的笑容', watch: '在旁觀戰', cheer: '舉手歡呼',
};
// ---------- 三種任務，內容輪替出題 ----------
const ROUTE = [
  { sticker:'ice', shortTitle:'查資料', question:'幾點關門？' },
  { sticker:'ticket', shortTitle:'找信', question:'優惠券在哪？' },
  { sticker:'invite', shortTitle:'翻譯', question:'這句什麼意思？' },
];
function routeMarker({sticker,shortTitle},marker) {
  return `<svg aria-hidden="true"><use href="#${sticker}"/></svg><strong><b>${marker}</b>${shortTitle}</strong>`;
}
$('introRoute').innerHTML = ROUTE.map((task,i) =>
  `<li>${routeMarker(task,i+1)}<small>${task.question}</small></li>`
).join('');

// 訊息與答案皆為遊戲示意。
const POOLS = {
  search: [
    { from:'小安', pre:'想吃冰！', word:'星星冰店', post:' 幾點關門？', emoji:'🍧', answer:'晚上 8 點關門' },
    { from:'阿哲', word:'珍珠奶茶', post:' 一杯幾大卡？', emoji:'🧋', answer:'大約 650 大卡' },
    { from:'同事', pre:'老闆說的 ', word:'RAG', post:' 是什麼？', emoji:'🤖', answer:'檢索增強生成' },
    { from:'媽媽', word:'高麗菜', post:' 現在一顆多少？', emoji:'🥬', answer:'一顆約 45 元' },
    { from:'小安', word:'樹懶', post:' 一天睡多久？', emoji:'🦥', answer:'最多睡 15 小時' },
    { from:'同事', word:'NETSDK1045', post:' 是什麼錯誤？', emoji:'🐞', answer:'SDK 版本太舊' },
  ],
  mail: [
    { from:'小安', pre:'信箱裡有 ', word:'冰店優惠券', post:' 嗎？', emoji:'🎟️', answer:'三人同行送草莓冰' },
    { from:'老闆', word:'Q3 報表', post:' 那封信在哪？', emoji:'📊', answer:'上週五已寄出' },
    { from:'阿哲', pre:'幫我找 ', word:'演唱會門票', post:' 的確認信', emoji:'🎤', answer:'訂單成立，共 2 張' },
    { from:'媽媽', word:'電費帳單', post:' 寄來了沒？', emoji:'💡', answer:'本期 1,280 元' },
    { from:'同事', word:'會議連結', post:' 在哪封信？', emoji:'📅', answer:'下午 3 點，線上' },
    { from:'小安', pre:'翻一下信箱的 ', word:'取貨通知', emoji:'📦', answer:'包裹已到店' },
  ],
  translate: [
    { from:'Mia', word:'Count me in!', emoji:'🙋', answer:'算我一份！' },
    { from:'Ken', word:'お疲れ様です', emoji:'🍵', answer:'辛苦了' },
    { from:'老闆', word:'Let’s circle back.', emoji:'🔁', answer:'之後再討論' },
    { from:'Jin', word:'대박!', emoji:'🎉', answer:'太厲害了！' },
    { from:'Mia', word:'My treat!', emoji:'🧁', answer:'我請客！' },
    { from:'Mia', word:'Any plans after school?', emoji:'🏫', answer:'放學後有事嗎？' },
  ],
};
// 徒手流程：每一步都得自己做。SnapBar 回合只留選字和動作。
const FLOW = {
  search: { action:'搜尋', sb:'sb-search', done:{ app:'browser', at:'results' }, steps:[
    { hint:'點橘色文字', target:'word', view:{ app:'chat' } },
    { hint:'點「複製」', target:'copy', view:{ app:'chat', sel:1, menu:'sys' } },
    { hint:'點下方的「瀏覽器」', target:'dock-browser', view:{ app:'chat', sel:1, toast:1 } },
    { hint:'按 ＋ 開新分頁', target:'newtab', view:{ app:'browser', at:'home' } },
    { hint:'點搜尋框', target:'box', view:{ app:'browser', at:'newtab' } },
    { hint:'點「貼上」', target:'paste', view:{ app:'browser', at:'focus' } },
    { hint:'按「搜尋」', target:'go', view:{ app:'browser', at:'filled' } },
  ]},
  mail: { action:'找信', sb:'sb-mail', done:{ app:'mail', at:'results' }, steps:[
    { hint:'點橘色文字', target:'word', view:{ app:'chat' } },
    { hint:'點「複製」', target:'copy', view:{ app:'chat', sel:1, menu:'sys' } },
    { hint:'點下方的「郵件」', target:'dock-mail', view:{ app:'chat', sel:1, toast:1 } },
    { hint:'點上方的搜尋框', target:'box', view:{ app:'mail', at:'inbox' } },
    { hint:'點「貼上」', target:'paste', view:{ app:'mail', at:'focus' } },
    { hint:'按「搜尋」', target:'go', view:{ app:'mail', at:'filled' } },
  ]},
  translate: { action:'翻譯', sb:'sb-translate', done:{ app:'translate', at:'done' }, steps:[
    { hint:'點橘色文字', target:'word', view:{ app:'chat' } },
    { hint:'點「複製」', target:'copy', view:{ app:'chat', sel:1, menu:'sys' } },
    { hint:'點下方的「翻譯」', target:'dock-translate', view:{ app:'chat', sel:1, toast:1 } },
    { hint:'點「貼上」', target:'paste', view:{ app:'translate', at:'empty' } },
    { hint:'選「中文」', target:'lang', view:{ app:'translate', at:'pasted' } },
  ]},
};
// 徒手回合才會出現的打擾：位置、內容、關閉按鈕。
const POPS = [
  ['top','💬 公司群組（99+）@所有人','略過'],
  ['mid','🍪 本網站使用 Cookie','全部接受'],
  ['low','🔋 電量只剩 10%','知道了'],
  ['top','📞 媽媽：晚餐回來吃嗎？','晚點回'],
  ['mid','⬇️ 系統更新已就緒','稍後提醒'],
  ['low','🛒 限時下殺！只到今晚','關閉'],
];

// ---------- 模擬螢幕 ----------
let S; // 目前任務
const MENUS = {
  sys: `<div class="menu"><button data-id="copy">複製</button><button data-id="x">全選</button><button data-id="x">分享</button></div>`,
  paste: `<div class="menu"><button data-id="paste">貼上</button><button data-id="x">全選</button></div>`,
  sb: `<div class="menu sb">
    <button data-id="x"><span>${icon("copy")}</span>複製</button>
    <button data-id="sb-search"><span>${icon("browser")}</span>搜尋</button>
    <button data-id="sb-mail"><span>${icon("mail")}</span>找信</button>
    <button data-id="sb-translate"><span>${icon("translate")}</span>翻譯</button></div>`,
};
const wordHtml = sel => sel ? `<span class="word sel">${S.word}</span>` : `<button class="word" data-id="word">${S.word}</button>`;
const answerHtml = extra => `<div class="answer ${extra}"><span class="emo" aria-hidden="true">${S.emoji}</span><div>${S.word}<b>${S.answer}</b></div></div>`;
const APPS = {
  chat(v) {
    const toast = v.toast ? `<div class="toast">已複製</div>` : '';
    return `<div class="appbar"><i class="online"></i> ${S.from}</div><div class="body">
      ${MENUS[v.menu] || ''}<div class="msg"><small>${S.from} · 剛剛</small>${S.pre}${wordHtml(v.sel)}${S.post}</div>${toast}
      <div class="inputrow">輸入訊息</div></div>`;
  },
  // SnapBar 回合：工具列的位置固定，選字後不會推動訊息。
  feed(v) {
    return `<div class="body feed">
      ${streakPanel(v.fresh)}
      <div class="feedtop"><span class="done-line ${v.fresh && lastAnswer ? 'fresh' : ''}">${lastAnswer ? '✓ '+lastAnswer : '選字 → 點對的動作'}</span>
        <span class="auto ${fever ? 'on' : ''}">${fever ? '⚡ 狂熱模式' : '連對 '+combo+' / '+FEVER_AT}</span></div>
      <div class="msg ${v.fresh ? 'fresh' : ''}"><small>${S.from} · 剛剛</small>${S.pre}${wordHtml(v.sel)}${S.post}</div>
      <div class="slot ${v.sel ? '' : 'off'}">${MENUS.sb}</div></div>`;
  },
  browser(v) {
    const q = S.word;
    const tabs = `<div class="tabs"><div class="tab">我的首頁</div>${v.at === 'home' ? '' : '<div class="tab">新分頁</div>'}<button data-id="newtab">＋</button></div>`;
    const body = {
      home: `<div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:45%"></div>`,
      newtab: `<div class="center"><button class="box" data-id="box">${icon("browser")} 搜尋或輸入網址</button></div>`,
      focus: `<div class="center">${MENUS.paste}<div class="box focus">${icon("browser")} <i class="caret"></i></div></div>`,
      filled: `<div class="center"><div class="box filled">${icon("browser")} ${q}</div><button class="go" data-id="go">搜尋</button></div>`,
      results: answerHtml(''),
    }[v.at];
    return tabs + `<div class="body">${body}</div>`;
  },
  mail(v) {
    const q = S.word;
    const rows = `<div class="row"><span>園遊會攤位抽籤結果</span><small>今天</small></div>
      <div class="row"><span>你的包裹已到店</span><small>昨天</small></div>
      <div class="row"><span>吉他社練習時間</span><small>昨天</small></div>
      <div class="row"><span>校外教學照片</span><small>週一</small></div>`;
    const body = {
      inbox: `<button class="box" data-id="box">${icon("browser")} 搜尋郵件</button>${rows}`,
      focus: `<div class="box focus">${icon("browser")} <i class="caret"></i></div>${MENUS.paste}${rows}`,
      filled: `<div class="box filled">${icon("browser")} ${q}</div><button class="go" data-id="go">搜尋</button>${rows}`,
      results: answerHtml('coupon'),
    }[v.at];
    return `<div class="appbar">${icon("mail")} 收件匣</div><div class="body">${body}</div>`;
  },
  translate(v) {
    const pasted = v.at !== 'empty', done = v.at === 'done';
    return `<div class="appbar">${icon("translate")} 翻譯</div><div class="body">
      <div class="pane"><small>原文</small>${pasted ? S.word : '<button class="mini" data-id="paste">貼上</button>'}</div>
      <div class="chips">翻成
        <button class="chip" data-id="x">日文</button>
        <button class="chip ${done ? 'on' : ''}" data-id="lang">中文</button>
        <button class="chip" data-id="x">泰文</button></div>
      <div class="pane"><small>譯文</small>${done ? '<b>'+S.emoji+' '+S.answer+'</b>' : ''}</div></div>`;
  },
};
function dock(app) {
  const items = [['chat', '聊天'], ['mail', '郵件'], ['browser', '瀏覽器'], ['translate', '翻譯']];
  return `<div class="dock">${items.map(([id, label]) =>
    `<button data-id="dock-${id}" class="${id === app ? 'on' : ''}"><span>${icon(id)}</span>${label}</button>`).join('')}</div>`;
}
const render = v => $('stage').innerHTML = APPS[v.app](v) + (v.app === 'feed' ? '' : dock(v.app));

// 所有圖示與音效都在本機產生，場內網路慢也能完整玩完。
function icon(name) {
  const shapes = {
    chat:'<path d="M5 18H3V4h18v14H10l-5 4zM7 9h10M7 13h6"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
    browser:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    translate:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
    copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
    music:'<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="18" cy="15.5" rx="3" ry="2.5"/>',
    mutedMusic:'<path d="M9 17v-4m0-8 12-2v12M13 8l8-1M3 2l18 20"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/>',
    off:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
    on:'<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
  };
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>';
}
// 原創配樂。使用同一段主題的三種編曲，全部由 Web Audio 即時合成。
// 每小節 16 格。和弦、貝斯根音與主旋律使用 MIDI 音高，0 是休止。
const charts = [
  { bass:36, keys:[52,55,59,62], lead:[76,0,0,79,0,81,0,0,79,0,76,0,0,74,0,0] },
  { bass:33, keys:[48,52,55,59], lead:[72,0,0,0,0,69,0,72,0,76,0,0,0,0,0,0] },
  { bass:38, keys:[53,57,60,64], lead:[77,0,0,76,0,74,0,0,72,0,69,0,0,72,0,0] },
  { bass:31, keys:[53,57,59,64], lead:[71,0,0,74,0,0,0,0,0,67,0,69,0,71,0,0] },
  { bass:40, keys:[50,55,59,62], lead:[76,0,0,79,0,83,0,0,81,0,79,0,0,76,0,0] },
  { bass:33, keys:[48,52,55,59], lead:[72,0,0,0,0,76,0,79,0,81,0,0,0,0,0,0] },
  { bass:29, keys:[52,55,57,60], lead:[81,0,0,79,0,76,0,0,72,0,69,0,0,72,0,0] },
  { bass:31, keys:[50,53,57,59], lead:[74,0,0,0,0,71,0,0,67,0,0,0,0,71,74,0] },
];
const arrangements = {
  lounge: { bpm:94, swing:.24, volume:.36 },
  manual: { bpm:114, swing:.15, volume:.43 },
  boost:  { bpm:138, swing:0, volume:.44 }
};
let audio, fxBus, drumNoise, waves, band, musicMix;
let roundClips;
let foregroundCue;
let soundOn = false, musicOn = false, cue = 'lounge';

function initAudio() {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  musicMix = audio.createGain();
  musicMix.connect(audio.destination);
  resetEffects();
  roundClips = ['../assets/audio/round-one.wav','../assets/audio/round-two.wav'].map(async url => {
    try {
      const response = await fetch(url);
      return await audio.decodeAudioData(await response.arrayBuffer());
    } catch { return null; }
  });
  const wave = partials => audio.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials));
  waves = {
    bass:wave([0,1,.58,.24,.09,.07]),
    keys:wave([0,1,.32,.09,.14]),
    bell:wave([0,1,.17,.05,0,.13]),
    arcade:wave([0,1,0,.29,0,.13,0,.06])
  };
  drumNoise = audio.createBuffer(1,Math.ceil(audio.sampleRate*.25),audio.sampleRate);
  const data = drumNoise.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
}

// 短起音和指數衰減，切換場景時由各自的音量控制器淡出。
function voice(source, output, bus, at, level, duration, attack=.006) {
  const env = audio.createGain();
  env.gain.setValueAtTime(0,at);
  env.gain.linearRampToValueAtTime(level,at+attack);
  env.gain.exponentialRampToValueAtTime(.0001,at+duration);
  output.connect(env).connect(bus);
  source.start(at);
  source.stop(at+duration+.01);
}
function note(bus, instrument, pitch, at, level, length) {
  const osc = audio.createOscillator();
  osc.setPeriodicWave(waves[instrument]);
  osc.frequency.value = 440*2**((pitch-69)/12);
  voice(osc,osc,bus,at,level,length,instrument==='keys' ? .018 : .006);
}
function drums(bus, kind, at, level) {
  if (kind==='kick') {
    const osc = audio.createOscillator();
    osc.frequency.setValueAtTime(158,at);
    osc.frequency.exponentialRampToValueAtTime(51,at+.085);
    voice(osc,osc,bus,at,level,.32,.003);
    return;
  }
  const hiss = audio.createBufferSource(), filter = audio.createBiquadFilter();
  hiss.buffer = drumNoise;
  filter.type = kind==='hat' ? 'highpass' : 'bandpass';
  filter.frequency.value = kind==='hat' ? 6900 : 1800;
  hiss.connect(filter);
  voice(hiss,filter,bus,at,level,kind==='hat' ? .095 : .21,.002);
}
function scoreStep(song) {
  const {bus,step,at,unit,style} = song;
  const bar = Math.floor(step/16)%charts.length, i = step%16;
  const {bass,keys,lead} = charts[bar];
  const fast = style==='boost', idle = style==='lounge';
  const sprint = fast && running && me>=winTarget;
  const t = at + (i%2 ? unit*arrangements[style].swing : 0);
  if (i===0 || i===8 || (fast && i%4===0) || (!idle && i===6))
    drums(bus,'kick',t,.40);
  if (i===4 || i===12) {
    drums(bus,'snare',t,idle ? .15 : .29);
    note(bus,'keys',50,t,.105,.14);
  }
  if (i%4===2 || (fast && i%2===0) || sprint || (i===15 && bar%2))
    drums(bus,'hat',t,i%4===2 ? .096 : .046);
  if (sprint && i%4===0) note(bus,'arcade',keys[0]+12,t,.085,unit*1.8);

  // 第一回合用切分低音，復仇戰增加八度跳進與分解和弦。
  if (i===0 || i===8 || i===6 || i===11 || (fast && i%4===2)) {
    const jump = i===11 ? 7 : i%4===2 ? 12 : 0;
    note(bus,'bass',bass+jump,t,.24,unit*(jump ? 2.4 : 5.5));
  }
  if (i===0 || i===7 || i===12)
    keys.forEach((key,j)=>note(bus,'keys',key,t+j*.008,.068,unit*(i ? 3.5 : 6)));
  if (fast && i%2===1)
    note(bus,'bell',keys[(i>>1)%4]+12,t,.063,unit*2.3);
  if (lead[i]) {
    const pitch = lead[i] - (idle ? 12 : 0);
    note(bus,fast ? 'arcade' : 'bell',pitch,t,.135,unit*(i%4===0 ? 5 : 3));
    note(bus,'bell',pitch,t+unit*3,.031,unit*3);
  }
  song.step++;
  song.at += unit;
}

// 提前排程短片段，讓音樂不隨畫面更新率抖動。
function scheduleMusic() {
  if (!band || document.hidden) return;
  if (band.at < audio.currentTime) band.at = audio.currentTime+.015;
  while (band.at < audio.currentTime+.20) scoreStep(band);
}
function setMusic(next) {
  cue = next;
  const style = musicOn ? cue : null;
  if (style === (band?.style ?? null)) return;
  if (band) {
    clearInterval(band.timer);
    const old = band.bus;
    old.gain.setTargetAtTime(0,audio.currentTime,.032);
    setTimeout(()=>old.disconnect(),190);
    band = null;
  }
  if (!style) return;
  const bus = audio.createGain(), {bpm,volume} = arrangements[style];
  bus.gain.value = volume;
  bus.connect(musicMix);
  band = {bus,style,step:0,at:audio.currentTime+.025,unit:15/bpm};
  scheduleMusic();
  band.timer = setInterval(scheduleMusic,55);
}
function soundLabel() {
  $('music').innerHTML = icon(musicOn ? 'music' : 'mutedMusic') + '<span>音樂'+(musicOn ? '開' : '關')+'</span>';
  $('sound').innerHTML = icon(soundOn ? 'on' : 'off') + '<span>音效'+(soundOn ? '開' : '關')+'</span>';
  $('music').setAttribute('aria-pressed',String(musicOn));
  $('sound').setAttribute('aria-pressed',String(soundOn));
}
// 換掉音效輸出，避免切回前景或快速重開音效時播出上一段的尾音。
function resetEffects() {
  if (!audio) return;
  foregroundCue = null;
  rampMix(1,.025);
  if (fxBus) {
    const old = fxBus;
    if (document.hidden) old.disconnect();
    else {
      old.gain.setTargetAtTime(0,audio.currentTime,.006);
      setTimeout(() => old.disconnect(),60);
    }
  }
  fxBus = audio.createGain();
  fxBus.connect(audio.destination);
}
// 保留配樂本身的音量和節拍，提示結束後平滑恢復。
function rampMix(level, seconds) {
  const gain = musicMix.gain, now = audio.currentTime;
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
  else {
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current,now);
  }
  gain.linearRampToValueAtTime(level,now+seconds);
}
function effectBus(priority, duration, depth=0) {
  if (!soundOn || document.hidden || $('demo').open) return null;
  const now = audio.currentTime, bus = audio.createGain();
  bus.connect(fxBus);
  if (foregroundCue && foregroundCue.until>now) {
    if (foregroundCue.priority>priority) {
      bus.gain.value = .23;
      return bus;
    }
    foregroundCue.bus.gain.setTargetAtTime(0,now,.018);
  }
  foregroundCue = {bus,priority,until:now+duration};
  rampMix(10**(-depth/20),.024);
  musicMix.gain.setTargetAtTime(1,now+duration,.085);
  return bus;
}
function play(notes, length = .10, priority=1) {
  const bus = effectBus(priority,notes.length*length);
  if (!bus) return;
  notes.forEach((frequency, i) => {
    const tone = audio.createOscillator();
    const at = audio.currentTime + i * length;
    tone.frequency.value = frequency;
    voice(tone,tone,bus,at,.085,length*1.6,.012);
  });
}
async function roundSound(isSecond) {
  if (!soundOn || document.hidden) return;
  const output = fxBus, opening = entrance.length>0;
  const clip = await roundClips[isSecond ? 1 : 0];
  // 解碼完成前若已返回首頁、重賽、略過開場或關閉音效，就不再播放。
  if (output!==fxBus || !soundOn || document.hidden || (opening && !entrance.length)) return;
  if (!clip) return play(isSecond ? [523,784,1047] : [330,494],.09);
  const bus = effectBus(4,clip.duration+.12,10);
  if (!bus) return;
  if (entrance.length) {
    const elapsed = Number(entrance[0].currentTime) || 0;
    entranceVoiceMs = Math.ceil(elapsed+(clip.duration+.12)*1000);
    for (const animation of entrance) {
      const duration = animation.effect.getTiming().duration;
      if (duration<entranceVoiceMs) animation.effect.updateTiming({duration:entranceVoiceMs});
    }
  }
  const t = audio.currentTime;
  const speaker = audio.createBufferSource(), level = audio.createGain();
  speaker.buffer = clip;
  level.gain.value = .85;
  speaker.connect(level).connect(bus);
  speaker.start(t+.08);
}
function glide(bus,at,from,to,duration,level,type='triangle') {
  const osc = audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from,at);
  osc.frequency.exponentialRampToValueAtTime(to,at+duration);
  voice(osc,osc,bus,at,level,duration,.005);
}
function chord(bus,at,pitches,length,level=.105) {
  pitches.forEach((pitch,i)=>note(bus,'arcade',pitch,at+i*.008,level,length));
}
function sparkle(bus,at,pitches,step=.055) {
  pitches.forEach((pitch,i)=>note(bus,'bell',pitch,at+i*step,.105,.34));
}
function hit(bus,at,weight=1) {
  glide(bus,at,220,67,.21,.22*weight,'sine');
  drums(bus,'hat',at,.12*weight);
}
function comboSound(count,won,personal) {
  const special = [FEVER_AT,7,10,12,15].includes(count);
  const bus = won ? effectBus(6,.78,8) : count===15 ? effectBus(5,.82,8) :
    special ? effectBus(4,.48,6) : personal ? effectBus(3,.32,4) : effectBus(3,.12,2);
  if (!bus) return;
  const t = audio.currentTime+.008;
  if (won) {
    hit(bus,t+.04,1.5);
    chord(bus,t+.12,[48,60,64,67],.72);
    chord(bus,t+.27,[67,72,76],.56,.085);
    sparkle(bus,t+.42,[84,88,91,96]);
  } else if (count===FEVER_AT) {
    glide(bus,t,230,1900,.25,.17);
    hit(bus,t+.15,1.25);
    chord(bus,t+.16,[60,67,74],.46);
    sparkle(bus,t+.23,[79,86,91]);
  } else if (count===7) {
    glide(bus,t,1150,140,.28,.15);
    [0,.075,.15].forEach(dt=>drums(bus,'snare',t+dt,.28));
    hit(bus,t+.22);
  } else if (count===10) {
    glide(bus,t,880,175,.38,.21);
    glide(bus,t+.12,415,110,.27,.18);
    sparkle(bus,t+.26,[72,79,84],.07);
  } else if (count===12) {
    glide(bus,t,390,2250,.38,.14,'sine');
    sparkle(bus,t,[72,76,79,83,86,91,95,98,95,91,86,83],.036);
  } else if (count===15) {
    hit(bus,t,1.5);
    chord(bus,t+.04,[48,55,60,64],1.05);
    chord(bus,t+.22,[64,67,72,79],.95,.085);
    sparkle(bus,t+.35,[84,91,88,96,91,100],.073);
  } else {
    const pitch = Math.min(84,66+count);
    hit(bus,t,.65);
    note(bus,'arcade',pitch,t+.014,.15,.17);
    note(bus,'bell',pitch+12,t+.038,.075,.19);
    if (personal) sparkle(bus,t+.09,[79,84,91]);
  }
}
function victorySound() {
  const bus = effectBus(7,1.94,13);
  if (!bus) return;
  const t = audio.currentTime+.01;
  sparkle(bus,t,[60,64,67,72,76,79],.09);
  hit(bus,t+.54,1.2);
  chord(bus,t+.55,[48,55,64,72],.8);
  chord(bus,t+.91,[53,60,69,77],.65,.082);
  chord(bus,t+1.26,[48,55,64,67,76],1.1,.08);
  sparkle(bus,t+1.28,[84,88,91,96],.085);
}
soundLabel();
async function toggleAudio(id) {
  try {
    if (!audio) initAudio();
    if (audio.state !== 'running') await audio.resume();
    if (id==='music') {
      musicOn = !musicOn;
      setMusic(cue);
    } else {
      soundOn = !soundOn;
      if (soundOn) play([523,784]);
      else resetEffects();
    }
    soundLabel();
  } catch {
    $(id).textContent = id==='music' ? '音樂不可用' : '音效不可用';
    $(id).disabled = true;
  }
}
if (window.AudioContext || window.webkitAudioContext) {
  $('music').onclick = () => toggleAudio('music');
  $('sound').onclick = () => toggleAudio('sound');
} else {
  for (const id of ['music','sound']) {
    $(id).disabled = true;
    $(id).title = '此瀏覽器無法播放聲音';
    $(id).style.opacity = '.45';
  }
}
document.addEventListener('visibilitychange', () => {
  if (!audio) return;
  if (document.hidden) {
    resetEffects();
    audio.suspend().catch(()=>{});
  } else if (soundOn || musicOn) audio.resume().catch(()=>{});
});

function face(id, mood) {
  $(id).dataset.mood = mood;
  $(id).setAttribute('aria-label', '樹懶' + moods[mood]);
}
function react(mood, line) {
  face('gameSloth', mood);
  $('bubble').textContent = line;
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#64fbd0','#ffb55f','#fff4bc','#65b8ff'];
  for(let i=0; i<44; i++) {
    const piece = document.createElement('i');
    piece.style.cssText = 'left:'+Math.random()*100+'%;background:'+colors[i%4]+
      ';animation-delay:'+Math.random()*.52+'s;--drift:'+(Math.random()-.5)*200+'px';
    piece.onanimationend = () => piece.remove();
    $('confetti').append(piece);
  }
}

// ---------- 20 秒限時賽 ----------
// 兩回合一樣長。樹懶第一回合邊睡邊做，第二回合認真跟你比。
const ROUND_MS = 20000;
const PACE = {
  manual: { every:3700, scale:6 },
  snap:   { every:2700, scale:16 },
};
const FEVER_AT = 5;
const winTarget = Math.floor(ROUND_MS/PACE.snap.every)+1;
const milestones = [
  { at:2, goal:'啟動連擊', line:'嗯？' },
  { at:3, goal:'點火', line:'你怎麼變快了？' },
  { at:FEVER_AT, goal:'進入狂熱', line:'等等！那是我的招！', title:'⚡ FEVER TIME' },
  { at:7, goal:'讓樹懶冒汗', line:'慢一點啦！', effect:'turbo' },
  { at:10, goal:'讓樹懶投降', line:'我投降！你繼續！', effect:'surrender', title:'🏳️ UNSTOPPABLE' },
  { at:12, goal:'解鎖彩虹閃電', line:'我後悔教你了……', effect:'rainbow', title:'🌈 彩虹閃電 ⚡' },
  { at:15, goal:'達成傳奇連擊', line:'你才是樹懶王！', effect:'legend', title:'👑 LEGENDARY' },
];
let award = '', awardUntil = 0;
function streakPanel(fresh=false) {
  const next = milestones.find(m=>m.at>combo);
  const count = next?.at ?? 15;
  const goal = next ? (combo ? '再答對 ' : '連對 ')+(next.at-combo)+' 題，'+next.goal : '👑 傳奇連擊 · 挑戰最高紀錄';
  const bars = Array.from({length:count},(_,i)=>`<i class="${i<combo?'lit':''}" style="--n:${i}"></i>`).join('');
  return `<div class="streak${fresh?' new-hit':''}"><strong class="${award?'award':''}">${award || goal}</strong><div class="meter" aria-hidden="true">${bars}</div></div>`;
}
function updateCombo() {
  const icon = combo>=15 ? '👑' : combo>=12 ? '⚡' : combo>=3 ? '🔥' : '';
  $('stepNo').innerHTML = combo>=2 ? `<span class="combo"><i>${icon}</i><b>${combo}</b> COMBO</span>` : '';
}
function celebrate() {
  const milestone = milestones.find(m=>m.at===combo);
  const personal = record.manual && me===record.manual.me+1;
  const won = me===winTarget;
  if (milestone?.effect) $('game').classList.add(milestone.effect);
  if (combo===FEVER_AT) setFever(true);
  if (won) $('game').classList.add('clinched');
  // 件數和連擊分開判定。兩者同時達標時，橫幅顯示成績，樹懶回應連擊。
  const headline = won ? (!record.manual ? '🏆 贏過樹懶！' : record.manual.me>record.manual.sloth ? '🏆 兩戰全勝！' : '🏆 復仇成功！') :
    personal ? '⚡ 已超越徒手成績！' : milestone?.title;
  const line = milestone?.line || (won ? '追不上了！你繼續！' : personal ? '這麼快就破紀錄了？' :
    me===sloth+1 && sloth && !reactionUntil ? '咦？你超車了！' : '');
  if (line) {
    react(milestone ? 'peek' : 'watch',line);
    reactionUntil = elapsed()+1200;
  }
  if (headline) {
    award = headline;
    awardUntil = elapsed()+1250;
    $('game').classList.add('burst');
  }
  if (won || combo===FEVER_AT || combo===15) confetti();
  comboSound(combo,won,personal);
  updateCombo();
}
let reactionUntil = 0;
const targetBtn = id => $('stage').querySelector('[data-id="'+id+'"]');
let mode = 'manual', second = false, deal;
let me, sloth, combo, bestCombo, fever = false, misses, taskNo, index, phase, lastAnswer = '';
let lastCompletedMs;
let popAt, popOpen, popSeen, popNo = 0, slothNext, slothPressed, lastBeep;
let running = false, startTime, pauseAt, frameId, settle, idleTimer, penaltyTimer, locked;
const record = {};
let classic = true;
// 每回合第一次進場先看玩法，重玩時不再打斷。
let briefing = false;
const briefed = {};
const BRIEF = {
  manual: { title:'玩法 · 徒手操作', rows:[
    '點訊息裡的 <span class="demo-word">橘色文字</span>',
    '<b>照畫面上方的提示</b>一步步點：<span class="demo-pill">複製</span> › <span class="demo-pill">切 App</span> › <span class="demo-pill">貼上</span>，做完算 1 件',
    '先關掉通知才能繼續。做完 6 件就贏，結束可再戰或換模式。',
  ]},
  snap: { title:'玩法 · 用 SnapBar', rows:[
    '每題先點 <span class="demo-word">橘色文字</span> 模擬反白，工具列就會出現',
    '<b>看訊息內容，選對動作</b><div class="map"><span>問問題 → <i class="demo-pill">搜尋</i></span><span>提到信 → <i class="demo-pill">找信</i></span><span>外文 → <i class="demo-pill">翻譯</i></span></div>',
    '🔥 連對 '+FEVER_AT+' 題進入<b>狂熱模式</b>，連對 10 題讓樹懶舉白旗！以完成件數排名。',
  ]},
};
function brief() {
  briefing = true;
  const {title,rows} = BRIEF[mode];
  const prefix = classic ? $('roundName').textContent+' ' : '';
  $('stage').innerHTML = '<div class="brief"><h3>'+prefix+title+'</h3><ol>'+rows.map(row=>'<li><div>'+row+'</div></li>').join('')+
    '</ol><button class="btn" data-id="start">知道了，開始 <span aria-hidden="true">→</span></button></div>';
  $('hintText').textContent = '先看玩法';
  $('stepNo').innerHTML = '';
  helper('第一件有提示，點橘色文字才開始計時。');
}

function shuffled(list) {
  const out = [...list];
  for (let i=out.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [out[i],out[j]] = [out[j],out[i]];
  }
  return out;
}
// 徒手回合照「查資料、找信、翻譯」輪流；SnapBar 回合隨機出題，同類最多連兩題。
function dealer(random) {
  const types = Object.keys(POOLS), bags = {};
  let n = 0, recent = [];
  return () => {
    let type = types[n%3];
    if (random && n) do type = types[Math.floor(Math.random()*3)]; while (type===recent[0] && type===recent[1]);
    n++;
    recent = [type,recent[0]];
    if (!bags[type]?.length) bags[type] = random ? shuffled(POOLS[type]) : [...POOLS[type]];
    return { pre:'', post:'', ...bags[type].shift(), type, ...FLOW[type] };
  };
}
function show(id, focusId) {
  resetEffects();
  setMusic(id==='game' ? (second ? 'boost' : 'manual') : 'lounge');
  for (const section of document.querySelectorAll('main section')) section.classList.toggle('hidden',section.id !== id);
  $('confetti').replaceChildren();
  leaderboard.screen(id);
  window.scrollTo(0,0);
  $(focusId).focus({preventScroll:true});
}
// 用實際排版位置計算位移，手機橫向時也會落在右側任務列。
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let entrance = [];
let entranceSize;
let entranceVoiceMs = 0;
function focusRound() {
  // 教學可直接開始。答題時只聚焦操作區，讓玩家自行用 Tab 選擇按鈕。
  (briefing ? targetBtn('start') : $('stage')).focus({preventScroll:true});
}
function closeEntrance(ready = true) {
  if (!entrance.length) return;
  for (const animation of entrance) {
    animation.onfinish = null;
    animation.cancel();
  }
  entrance = [];
  $('game').classList.remove('announcing');
  $('reveal').hidden = true;
  $('stage').inert = false;
  locked = false;
  if (ready) focusRound();
}
function announceRound() {
  if (!$('badge').animate) return focusRound();
  const still = reducedMotion.matches;
  locked = true;
  $('stage').inert = true;
  $('game').classList.add('announcing');
  const cover = $('reveal');
  const route = $('storyRoute');
  route.innerHTML = ROUTE.map((task,i) => `<span class="current">${routeMarker(task,i+1)}</span>`).join('');
  cover.hidden = false;
  cover.focus({preventScroll:true});
  const {width, height} = cover.getBoundingClientRect();
  entranceSize = {width,height};
  const badge = $('badge').getBoundingClientRect();
  const goal = $('sceneName').getBoundingClientRect();
  const zoomBadge = Math.min(width*.80/badge.width, height*.25/badge.height);
  const zoomGoal = Math.min(width*.88/goal.width, height*.21/goal.height);
  const gap = Math.min(width*.075,height*.092);
  const badgeY = (height - goal.height*zoomGoal - gap)/2;
  const goalY = (height + badge.height*zoomBadge + gap)/2;
  // 依放大後的關卡標題留白定位，橫放手機也能看清整條路線。
  const badgeTop = badgeY - badge.height*zoomBadge/2;
  route.style.top = badgeTop*(height>width ? .64 : .5)+'px';
  const timing = {duration:Math.max(still ? 1400 : 2100,entranceVoiceMs),fill:'both'};
  function fly(el, rect, y, scale, isBadge) {
    const dx = width/2 - rect.left - rect.width/2;
    const dy = y - rect.top - rect.height/2;
    const pose = (x,zoom) => 'translate('+ (dx+x) +'px,'+dy+'px) rotate('+
      (isBadge ? -3 : 0)+'deg) scale('+scale*zoom+')';
    if (still) return el.animate({transform:[pose(0,1),pose(0,1)],opacity:[1,1]},timing);
    const start = {opacity:0,transform:pose(isBadge ? -width*.18 : width*.14,.75)};
    return el.animate([
      {...start,offset:0},
      {...start,offset:isBadge ? .01 : .09,easing:'cubic-bezier(.12,.8,.25,1)'},
      {offset:isBadge ? .13 : .21,opacity:1,transform:pose(0,1.045),easing:'ease-out'},
      {offset:.26,transform:pose(0,1)},
      {offset:isBadge ? .69 : .75,transform:pose(0,1),easing:isBadge ? 'cubic-bezier(.48,0,.28,1)' : 'cubic-bezier(.46,0,.32,.76)'},
      // 徽標先就位，任務文字在下一行縮至原寬，最後才上移。
      {offset:.92,transform:'translate(0px,'+(isBadge ? 0 : rect.height*.9)+'px) rotate(0deg) scale(1)',easing:'ease-out'},
      {offset:1,opacity:1,transform:'translate(0px,0px) rotate(0deg) scale(1)'}
    ],timing);
  }
  entrance = [
    fly($('badge'),badge,badgeY,zoomBadge,true),
    fly($('sceneName'),goal,goalY,zoomGoal,false),
    route.animate(still ? {opacity:[1,1]} : [{opacity:1,offset:.6},{opacity:0,offset:.69}],timing),
    $('roundMode').animate(still ? {opacity:[0,0]} : [{opacity:0,offset:0},{opacity:0,offset:.89},{opacity:1,offset:1}],timing),
    cover.animate(still ? {opacity:[1,1]} : [{opacity:1,offset:.87},{opacity:0,offset:1}],timing)
  ];
  entrance[0].onfinish = () => closeEntrance();
}
function skipEntrance() {
  if (!entrance.length) return;
  closeEntrance();
  resetEffects();
}
$('reveal').onclick = skipEntrance;
$('reveal').onkeydown = event => { if (event.key === 'Escape') skipEntrance(); };
function refreshEntrance() {
  if (!entrance.length) return;
  // 手機網址列收合或旋轉時重新計算進場位置，避免開場被直接略過。
  closeEntrance(false);
  announceRound();
}
window.addEventListener('resize', () => {
  if (!entrance.length) return;
  const {width,height} = $('reveal').getBoundingClientRect();
  if (width!==entranceSize.width || height!==entranceSize.height) refreshEntrance();
});
reducedMotion.addEventListener('change', refreshEntrance);

function stopClock() {
  closeEntrance(false);
  running = false;
  pauseAt = null;
  cancelAnimationFrame(frameId);
  clearTimeout(settle);
  clearTimeout(idleTimer);
  clearTimeout(penaltyTimer);
}
function scoreboard() {
  const scale = Math.max(PACE[mode].scale,me,sloth);
  $('rivalTime').textContent = sloth+' 件';
  $('meCount').textContent = me+' 件';
  $('slothRunner').style.width = Math.min(100,sloth/scale*100)+'%';
  $('meRunner').style.width = Math.min(100,me/scale*100)+'%';
}
function setFever(on) {
  fever = on;
  $('stage').classList.toggle('fever',on);
  if (!on) {
    $('game').classList.remove('burst','turbo','surrender','rainbow','legend');
    award = '';
    awardUntil = 0;
    reactionUntil = 0;
  }
}
function begin(nextMode) {
  stopClock();
  entranceVoiceMs = 0;
  mode = nextMode;
  second = mode==='snap';
  me = sloth = combo = bestCombo = misses = taskNo = 0;
  lastCompletedMs = ROUND_MS;
  lastAnswer = '';
  locked = false;
  slothPressed = lastBeep = null;
  setFever(false);
  $('game').classList.remove('clinched');
  $('stepNo').textContent = '';
  deal = dealer(second);
  slothNext = PACE[mode].every;
  $('game').classList.toggle('revenge',second);
  $('chapterName').textContent = '20 秒';
  $('roundName').textContent = classic ? (second ? 'ROUND 2' : 'ROUND 1') : '單挑';
  $('roundMode').textContent = second ? (classic ? 'SnapBar 復仇' : 'SnapBar 挑戰') : '徒手挑戰';
  $('sceneName').innerHTML = second ? '這次<em>贏過樹懶</em>！' : '能做完<em>幾件事</em>？';
  $('time').textContent = (ROUND_MS/1000).toFixed(1);
  $('time').classList.remove('hurry');
  $('timeBar').firstChild.style.transform = '';
  $('stage').inert = false;
  scoreboard();
  react(second ? 'watch' : 'sleep',second ? '這次我可沒放水喔！' : '你慢慢點，我先瞇一下。');
  show('game','home');
  briefing = false;
  if (briefed[mode]) nextTask();
  else brief();
  announceRound();
  if (classic) roundSound(second);
  else play(second ? [523,784,1047] : [330,494],.09);
}
function helper(text, wrong=false) {
  $('help').textContent = text;
  $('help').classList.toggle('wrong',wrong);
}
function nextTask() {
  S = deal();
  index = 0;
  phase = 'word';
  popOpen = popSeen = false;
  // 第一件讓玩家熟悉流程，之後每件都會被打擾一次。
  popAt = !second && taskNo ? 2+Math.floor(Math.random()*(S.steps.length-2)) : -1;
  draw(true);
}
function goalId() {
  if (popOpen) return 'pop';
  if (!second) return S.steps[index].target;
  return phase==='action' ? S.sb : 'word';
}
function markTarget() {
  targetBtn(goalId())?.classList.add('target');
}
function draw(fresh=false) {
  clearTimeout(idleTimer);
  $('stage').classList.remove('miss');
  let hint;
  if (second) {
    const open = phase==='action';
    render({ app:'feed', sel:open, fresh });
    hint = open ? '點對的動作！' : '點橘色文字';
    helper(me>=winTarget ? '🏆 已贏過樹懶！繼續挑戰最高紀錄！' :
      fever ? '🔥 保持連擊！每題先選字，再點動作。' :
      '模擬已開啟自動顯示。反白文字後，工具列就會出現。');
  } else {
    const current = S.steps[index];
    render(current.view);
    if (index===popAt && !popSeen) {
      popOpen = popSeen = true;
      const [place,text,button] = POPS[popNo++ % POPS.length];
      $('stage').insertAdjacentHTML('beforeend',
        '<div class="veil" data-id="x"></div><div class="pop '+place+'"><span>'+text+'</span><button data-id="pop">'+button+'</button></div>');
      play([880,660],.06);
    }
    hint = popOpen ? '先關掉通知！' : current.hint;
    $('stepNo').innerHTML = '<span class="stars" aria-label="第 '+(index+1)+' 步，共 '+S.steps.length+' 步">'+
      S.steps.map((_,i)=>'<i aria-hidden="true" class="'+(i<index ? 'lit' : '')+'"></i>').join('')+'</span>';
    helper(taskNo ? '徒手模式：複製、切 App、貼上，一步都不能少。' : '第一件跟著提示點，之後靠自己！');
  }
  $('hintText').textContent = hint;
  // 第一件直接標出目標；之後卡住超過兩秒才提示。
  if (taskNo===0) markTarget();
  else idleTimer = setTimeout(markTarget,second ? 2600 : 2200);
  focusRound();
}
function elapsed() { return (pauseAt ?? performance.now())-startTime; }
function tick() {
  if (!running || pauseAt != null) return;
  const ms = elapsed(), left = Math.max(0,ROUND_MS-ms);
  $('time').textContent = (left/1000).toFixed(1);
  $('timeBar').firstChild.style.transform = 'scaleX('+left/ROUND_MS+')';
  if (left<=0) return finishRound();
  const beat = Math.ceil(left/1000);
  if (beat<=5) $('time').classList.add('hurry');
  if (beat<=3 && beat!==lastBeep) {
    lastBeep = beat;
    play([988],.05,2);
  }
  if (award && ms>=awardUntil) {
    award = '';
    $('game').classList.remove('burst');
    $('stage').querySelector('.streak').outerHTML = streakPanel();
  }
  if (reactionUntil && ms>=reactionUntil) {
    reactionUntil = 0;
    slothPressed = null;
    react('watch',combo>=10 ? '我後悔教你了……' : me>sloth ? '等等，你怎麼也會？' : '跟上來啊！');
  }
  if (ms>=slothNext) {
    sloth = Math.floor(ms/PACE[mode].every);
    slothNext = (sloth+1)*PACE[mode].every;
    slothPressed = ms;
    scoreboard();
    if (second) {
      if (!reactionUntil) react('press',combo>=10 ? '我投降啦！' : me>sloth ? '慢一點！慢一點！' : '我還跟得上！');
    }
    else {
      react('press',sloth===me+1 ? '不好意思，借過一下！' : '選字、點一下，第 '+sloth+' 件！');
      play([659,440],.065);
    }
  } else if (!reactionUntil && slothPressed!=null && ms-slothPressed>950) {
    slothPressed = null;
    if (second) react('watch',combo>=10 ? '我後悔教你了……' : me>sloth ? '等等，你怎麼也會？' : '跟上來啊！');
    else react('sleep',me>sloth ? '你徒手也這麼快？' : sloth>=4 ? '我先睡一下，等你。' :
      ['你還在複製貼上喔？','我已經查完了耶。','呼……再睡一下。'][sloth-1]);
  } else if (!second && slothNext-ms<700 && $('gameSloth').dataset.mood==='sleep') {
    react('peek','嗯？該我出手了。');
  }
  frameId = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', () => {
  if (!running) return;
  if (document.hidden && pauseAt == null) {
    pauseAt = performance.now();
    cancelAnimationFrame(frameId);
  } else if (!document.hidden && pauseAt != null) {
    startTime += performance.now()-pauseAt;
    pauseAt = null;
    tick();
  }
});

function miss() {
  if (running) misses++;
  play([196,147],.07);
  if (second) {
    // 點錯會中斷連對並短暫停頓，亂點比看清楚再點更慢。
    combo = 0;
    setFever(false);
    updateCombo();
    react('peek','再試一次！');
    draw();
    helper('點錯了！連對中斷，看清楚訊息再點。',true);
    locked = true;
    penaltyTimer = setTimeout(() => { locked = false; },450);
  } else {
    helper('再試一次，'+$('hintText').textContent,true);
    markTarget();
  }
  void $('stage').offsetWidth;
  $('stage').classList.add('miss');
}
function tap(id) {
  if (locked || !id || pauseAt != null) return;
  if (running && elapsed()>=ROUND_MS) return finishRound();
  if (briefing) {
    if (id==='start') {
      briefing = false;
      briefed[mode] = true;
      play([523,784],.06);
      nextTask();
    }
    return;
  }
  if (id !== goalId()) return miss();
  if (!running) {
    running = true;
    startTime = performance.now();
    tick();
  }
  if (popOpen) {
    popOpen = false;
    play([523],.05);
    draw();
  } else if (second && phase==='word') {
    phase = 'action';
    play([440],.05);
    draw();
  } else if (second || ++index===S.steps.length) {
    completeTask();
  } else {
    play([[392,440,494,523,587,659,784][index]],.06);
    draw();
  }
}
function completeTask() {
  lastCompletedMs = Math.min(ROUND_MS,Math.round(elapsed()));
  me++;
  taskNo++;
  lastAnswer = S.emoji+' '+S.answer;
  scoreboard();
  if (second) {
    combo++;
    bestCombo = Math.max(bestCombo,combo);
    celebrate();
    nextTask();
    return;
  }
  // 徒手完成後停一下看答案，時間照算。
  locked = true;
  render(S.done);
  $('hintText').textContent = '完成第 '+me+' 件！';
  $('stepNo').innerHTML = '';
  play([523,659,784],.07);
  settle = setTimeout(() => {
    locked = false;
    nextTask();
  },700);
}
function finishRound() {
  sloth = Math.floor(ROUND_MS/PACE[mode].every);
  scoreboard();
  record[mode] = { me, sloth, bestCombo, misses };
  leaderboard.finish(mode,me,misses,lastCompletedMs);
  stopClock();
  locked = true;
  setMusic(null);
  setFever(false);
  $('time').textContent = '0.0';
  $('time').classList.remove('hurry');
  $('timeBar').firstChild.style.transform = 'scaleX(0)';
  $('stage').inert = true;
  $('stage').classList.remove('miss');
  $('stage').innerHTML = '<div class="graduation timeup"><b>時間到！</b><p>你 '+me+' 件　·　樹懶 '+sloth+' 件</p></div>';
  $('hintText').textContent = me>sloth ? '你贏了樹懶！' : me===sloth ? '平手！' : '樹懶做得比較多！';
  $('stepNo').innerHTML = '';
  helper('20 秒內完成 '+me+' 件'+(misses ? '，點錯 '+misses+' 次' : ''));
  if (me>sloth) {
    react('peek',second ? '等等，那是我的招！' : '徒手也這麼快？');
    if (second) {
      const bus = effectBus(6,.94);
      if (bus) {
        const t = audio.currentTime+.01;
        [0,.11,.22,.28].forEach(dt=>drums(bus,'snare',t+dt,.22));
        hit(bus,t+.34);
        chord(bus,t+.35,[55,62,67,71],1.15);
      }
    } else play([523,659,784,1047]);
  } else {
    react(me===sloth ? 'watch' : 'smug',me===sloth ? '也太有默契了吧！' : '睡飽了，工作也做完了。');
    play([392,330,294]);
  }
  settle = setTimeout(second ? end : unlock,1600);
}
function unlock() {
  const {me:mine, sloth:rival} = record.manual;
  const win = mine>rival, tie = mine===rival;
  face('unlockSloth',win ? 'peek' : tie ? 'watch' : 'smug');
  $('quip').textContent = win ? '「你是有幾根手指啊？」' : tie ? '「你忙了半天，我還有空打盹。」' : '「你手指比我快，怎麼還是輸了？」';
  $('unlockLabel').textContent = classic ? 'ROUND 1 結束 · 徒手 20 秒' : '徒手挑戰 · 20 秒';
  $('firstTitle').textContent = win ? '徒手贏了樹懶！' : tie ? '跟樹懶打成平手！' : '輸給睡著的樹懶！';
  $('firstScore').textContent = '你 '+mine+' 件　／　樹懶 '+rival+' 件';
  $('powerName').textContent = '「偷偷告訴你，我剛才都用這個。」';
  $('rematch').textContent = '⚡ 換 SnapBar 挑戰 →';
  show('unlock','rematch');
  play([440,659,880],.085);
}
function rankFor(count) {
  if (count>=16) return '👑 SnapBar 傳奇';
  if (count>=13) return '🚀 光速手指';
  if (count>=10) return '🔥 選字高手';
  if (count>=8) return '⚡ 樹懶剋星';
  if (count>=5) return '🐾 快手新秀';
  return '🌱 選字新手';
}
function end() {
  const before = record.manual, after = record.snap;
  const win = after.me>after.sloth, tie = after.me===after.sloth;
  const rank = rankFor(after.me);
  const ratio = before?.me && after.me>before.me ? after.me/before.me : 0;
  face('storySloth',win ? 'cheer' : tie ? 'watch' : 'smug');
  $('lastWord').textContent = win ? '「我後悔教你了……」' :
    tie ? '「平手？再來一局！」' : '「再試一次，連對五題就能開狂熱！」';
  $('finale').textContent = '稱號：'+rank;
  $('resultLabel').textContent = (win ? (!before ? '🏆 贏過樹懶' : before.me>before.sloth ? '🏆 兩戰全勝' : '🏆 復仇成功') : tie ? '這場平手' : '樹懶獲勝')+' · 20 秒';
  $('againBtn').textContent = classic ? '從頭重玩' : '換徒手挑戰';
  $('verdict').innerHTML = ratio
    ? '<span class="factor">完成量是徒手的 <b>'+Number(ratio.toFixed(1))+'</b> 倍</span>'
    : '<span class="factor">用 SnapBar 完成 <b>'+after.me+'</b> 件</span>';
  $('margin').textContent = '遊戲成績 · 最高連對 '+after.bestCombo+' 題 · 樹懶 '+after.sloth+' 件';
  const most = Math.max(before?.me || 0,after.me,1);
  $('bars').innerHTML = [before,after].map((r,i) => !r ? '' :
    '<div>'+(i ? '用 SnapBar' : '徒手操作')+'<b>'+r.me+' 件</b><div class="bar" style="width:'+r.me/most*100+'%"></div></div>'
  ).join('');
  $('flash').textContent = '';
  const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0 && innerWidth<820;
  $('visit').href = $('dlBtn').href = DOWNLOAD_URL;
  $('visit').classList.toggle('hidden',!mobile);
  $('dlBtn').classList.toggle('hidden',mobile);
  $('shareBtn').classList.toggle('hidden',!mobile);
  $('verdict').tabIndex = -1;
  $('end').classList.toggle('victory',win);
  show('end','verdict');
  if (win) { confetti(); victorySound(); }
}

async function share() {
  if (navigator.share) {
    try {
      await navigator.share({ title:'SnapBar', text:'回到 Windows 試試 SnapBar 選字工具列', url:DOWNLOAD_URL });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(DOWNLOAD_URL);
    $('flash').textContent = '已複製官網連結，貼到自己的聊天室就好。';
  } catch {
    $('flash').innerHTML = '長按複製 <a href="'+DOWNLOAD_URL+'" target="_blank" rel="noopener">'+DOWNLOAD_URL+'</a>';
  }
}

// 官網的 Windows 截圖及示意結果。示範只播放一次，可自行重播。
let demoTimer;
function preview() {
  setMusic(null);
  resetEffects();
  clearTimeout(demoTimer);
  if (!$('demo').open) $('demo').showModal();
  let n = 0;
  const delays = [450,520,1040,320,670];
  function next() {
    $('frame').src = demoFrames[n];
    if (n < delays.length-1) demoTimer = setTimeout(next,delays[n++]);
  }
  next();
}
$('demo').onclose = () => { clearTimeout(demoTimer); setMusic('lounge'); };
$('closeDemo').onclick = () => $('demo').close();
$('preview').onclick = $('replay').onclick = preview;
$('stage').addEventListener('click', e => tap(e.target.closest('[data-id]')?.dataset.id));
function startRace(kind) {
  classic = kind==='classic';
  delete record.manual;
  delete record.snap;
  begin(classic ? 'manual' : kind);
}
$('practiceBtn').onclick = () => startRace('classic');
$('manualOnly').onclick = () => startRace('manual');
$('snapOnly').onclick = () => startRace('snap');
$('retryManual').onclick = () => begin('manual');
$('chooseMode').onclick = () => show('intro','practiceBtn');
$('home').onclick = () => { stopClock(); show('intro','practiceBtn'); };
$('rematch').onclick = $('retry').onclick = () => begin('snap');
$('againBtn').onclick = () => startRace(classic ? 'classic' : 'manual');
$('shareBtn').onclick = share;
$('shareBtn').onclick = share;


// 投影模式使用本機的 QR 編碼器，不把內部活動網址送給外部服務。
function openHost() {
  show('host','hostPlay');
  $('sound').classList.add('hidden');
  $('hostPlay').onclick = () => {
    $('sound').classList.remove('hidden');
    show('intro','practiceBtn');
    $('home').onclick = () => { stopClock(); openHost(); };
  };
  function edit(message) {
    $('qrForm').hidden = false;
    $('qrReady').hidden = true;
    $('qrMessage').textContent = message;
    $('gameUrl').focus({preventScroll:true});
  }
  function generate(value) {
    try {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
          /(^|\.)localhost\.?$|^127\.|^0\.0\.0\.0$|^\[::(1)?\]$/.test(url.hostname)) {
        edit('本機網址只在這台電腦有效。請使用會場可連線的 HTTP 或 HTTPS 網址。');
        return;
      }
      url.searchParams.delete('stage');
      leaderboard.host(url);
      const code = qrcode(0,'M');
      code.addData(url.href);
      code.make();
      const svg = code.createSvgTag({cellSize:8,margin:32});
      $('qr').innerHTML = svg;
      $('saveQr').href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      $('gameLink').href = $('gameLink').textContent = url.href;
      $('gameUrl').value = url.href;
      $('qrForm').hidden = true;
      $('qrReady').hidden = false;
    } catch { edit('請檢查遊戲網址，或改用較短的網址。'); }
  }
  $('editUrl').onclick = () => edit('請先用現場手機試開連結，確認網路可用。');
  $('qrForm').onsubmit = event => { event.preventDefault(); generate($('gameUrl').value); };
  generate($('gameUrl').value || location.href);
}
const demoFrames = [
  "../assets/images/demo-01.webp",
  "../assets/images/demo-02.webp",
  "../assets/images/demo-03.webp",
  "../assets/images/demo-04.webp",
  "../assets/images/demo-05.webp",
];

if (new URLSearchParams(location.search).get("stage") === "1") openHost();
else leaderboard.screen('intro');
