const leaderboard = (() => {
  const endpoint = 'https://kxihqwesznhpqbfxbewq.supabase.co/rest/v1/rpc/snapbar_race';
  const apikey = 'sb_publishable_DH4l5O7hg8FF-7EYiazXsw_JQHm_w2f';
  const el = id => document.getElementById(id);
  const eventOf = url => {
    const event = url.searchParams.get('event');
    return /^[a-z0-9_-]{1,32}$/.test(event || '') ? event : 'summit';
  };
  const room = eventOf(new URL(location.href));
  const deck = questionBank.player(room,endpoint,apikey);
  const storageKey = 'snapbar.dual.' + room;
  const offline = location.protocol === 'file:';
  const compare = (a,b) => b.count-a.count || a.misses-b.misses || a.ms-b.ms;
  let profile, page, timer, request, boards = {}, selected = 'snap', connected = false, loaded = false;
  let hostRoom = room, hostReady = false, recordText = '', recordTimer;
  try { profile = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  if (!profile?.token) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const token = Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    const animal = ['快手樹懶','閃電水獺','疾風柴犬','飛天企鵝'][bytes[0]%4];
    profile = { token, name:animal+token.slice(-4).toUpperCase() };
  }
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify(profile)); } catch {}
  }
  save();

  function line(parent,tag,value,cls='') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = value;
    parent.append(node);
    return node;
  }
  const labels = {manual:'徒手',snap:'SnapBar',gain:'效率提升'};
  const modes = ['manual','snap'];
  const pages = ['intro','host','unlock','end'];
  const best = kind => profile[kind]?.best;
  const score = kind => best(kind) ? best(kind).count+' 件' : '未挑戰';
  function comparison() {
    const m = best('manual')?.count, s = best('snap')?.count;
    return '徒手 '+score('manual')+' · SnapBar '+score('snap')+
      (m && s ? ' · '+(s-m>0 ? '+' : '')+(s-m)+' 件' : '');
  }
  function list(box,kind,limit,detail=false) {
    const rows = boards[kind] || [];
    box.replaceChildren();
    line(box,'strong',labels[kind]+'榜'+(connected ? ' · '+rows.length+' 人' : ''));
    if (!connected || !rows.length) {
      line(box,'span',offline ? '離線試玩，僅記錄個人最佳' : !loaded ? '連線中…' :
        !connected ? '暫時離線，連線後自動同步' : kind==='gain' ? '兩種挑戰各完成至少一件就能上榜' : '等你搶下第一名！');
      return;
    }
    for (const item of rows.slice(0,limit)) {
      const row = line(box,'span','',item.mine && page!=='host' ? 'race-row mine' : 'race-row');
      line(row,'b',['🥇','🥈','🥉'][item.place-1] || '#'+item.place);
      line(row,'span',item.nickname+(item.mine && page!=='host' ? '（你）' : ''));
      line(row,'b',(kind==='gain' && item.pieces>0 ? '+' : '')+item.pieces+' 件');
      if (detail) line(row,'small',kind==='gain' ? '徒手 '+item.manual+' → SnapBar '+item.snap+' 件' :
        '失誤 '+item.mistakes+' 次'+(item.pieces ? ' · 最後一件 '+(item.last_ms/1000).toFixed(3)+' 秒' : ''));
    }
  }
  function projection() {
    const panel = el('hostBoard');
    panel.hidden = !hostReady || offline;
    panel.replaceChildren();
    if (panel.hidden) return;
    const pairs = boards.gain || [];
    const sum = k=>pairs.reduce((n,r)=>n+r[k],0);
    const stat = pairs.length ? 'SnapBar 完成量是徒手的 '+(sum('snap')/sum('manual')).toFixed(2)+' 倍 · '+pairs.length+' 人雙榜' :
      '兩種挑戰各完成一件，解鎖效率比較';
    line(panel,'strong',recordText || (connected ? stat : '全場手速挑戰'),'stat');
    for (const kind of modes) list(line(panel,'div','','lane-list'),kind,5);
  }
  function result(kind) {
    const manual = kind==='manual';
    const rows = boards[kind] || [];
    const mine = connected && rows.find(r=>r.mine);
    let message = offline ? '離線試玩' : !best(kind) ? '此榜已重設，請再挑戰一次' : '等待同步';
    let retry = manual ? '再戰徒手' : '再戰 SnapBar 回合';
    if (mine) {
      const behind = rows.filter(r=>r.place>mine.place).length;
      message = labels[kind]+'榜第 '+mine.place+' 名 / '+rows.length+' 人';
      if (rows.length>1) message += ' · 超越 '+Math.floor(100*behind/(rows.length-1))+'% 的對手';
      if (mine.place>1) {
        const target = mine.place>10 ? 10 : mine.place>3 ? 3 : 1;
        const goal = target===10 ? '前十' : target===3 ? '前三' : '第一名';
        message += '｜再多 '+(rows[target-1].pieces-mine.pieces+1)+' 件拚'+goal;
        retry = '再戰'+labels[kind]+'，拚'+goal;
      }
    }
    const gain = connected && boards.gain?.find(r=>r.mine);
    if (gain) message += ' · 效率榜第 '+gain.place+' 名';
    el(manual ? 'manualPersonal' : 'personal').textContent = '最佳｜'+comparison();
    el(manual ? 'manualStanding' : 'standing').textContent = message;
    el(manual ? 'retryManual' : 'retry').textContent = retry;
  }
  function render() {
    if (page==='host') return projection();
    if (page==='intro') {
      const intro = el('introBoard');
      intro.replaceChildren();
      line(intro,'strong','🏆 全場排行榜　›');
      line(intro,'span',best('snap') || best('manual') ? comparison() :
        connected ? '徒手 '+(boards.manual?.length || 0)+' 人 · SnapBar '+(boards.snap?.length || 0)+' 人' : '你的手速能排第幾？');
      if (connected && (boards.manual || boards.snap)) {
        line(intro,'span','🏅 領先成績　'+modes.map(k=>labels[k]+' '+(boards[k] ? boards[k][0].pieces+' 件' : '待挑戰')).join(' · '),'leaders');
      }
      line(intro,'small',offline ? '僅記本機' : '公開暱稱 '+profile.name+' · 改名');
    }
    if (page==='unlock' || page==='end') result(page==='unlock' ? 'manual' : 'snap');
    if (el('boardDialog').open) {
      for (const btn of el('boardTabs').children) btn.setAttribute('aria-pressed',btn.dataset.board===selected);
      el('boardRules').textContent = selected==='gain' ? '兩種最佳成績都至少一件才上榜。用 SnapBar 最佳件數減徒手最佳件數，同差值並列。' :
        '同件數先比失誤少，再比最後一件完成得早。';
      el('myBests').textContent = '個人最佳｜'+comparison();
      list(el('fullBoard'),selected,Infinity,true);
    }
  }

  async function refresh() {
    clearTimeout(timer);
    if (offline || document.hidden || !pages.includes(page) || (page==='host' && !hostReady)) return;
    request?.abort();
    const controller = request = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),7000);
    const host = page==='host';
    if (!host) deck.refresh();
    const entries = {};
    for (const kind of modes) {
      const state = profile[kind];
      if (!host && state?.pending) entries[kind] = {...state.best,name:profile.name,revision:state.revision || ''};
    }
    try {
      const res = await fetch(endpoint,{
        method:'POST', headers:{apikey,'Content-Type':'application/json'},
        body:JSON.stringify({room:host ? hostRoom : room,token:profile.token,entries}),
        signal:controller.signal
      });
      if (!res.ok) throw Error();
      const {boards:data,versions} = await res.json();
      if (request!==controller) return;
      for (const kind of modes) {
        const rows = data[kind] || [];
        if (host) {
          const prev = boards[kind]?.[0], first = rows[0];
          if (prev && first && (first.pieces>prev.pieces || (first.pieces===prev.pieces &&
              (first.mistakes<prev.mistakes || (first.mistakes===prev.mistakes && first.last_ms<prev.last_ms))))) {
            recordText = '👑 '+first.nickname+' 刷新'+labels[kind]+'榜紀錄！';
            confetti();
            clearTimeout(recordTimer);
            recordTimer = setTimeout(()=>{ recordText=''; render(); },5000);
          } else if (prev && !first) recordText = '';
          continue;
        }
        const state = profile[kind] ||= {};
        if (versions[kind] !== (state.revision || '')) {
          state.revision = versions[kind];
          state.pending = false;
          delete state.best;
        }
        const mine = rows.find(r=>r.mine);
        if (mine) {
          const score = {count:mine.pieces,misses:mine.mistakes,ms:mine.last_ms};
          if (!state.best || compare(score,state.best)<=0) {
            state.best = score;
            if (entries[kind]) state.pending = false;
          }
        }
      }
      if (!host) save();
      boards = data;
      connected = true;
    } catch {
      if (request===controller) connected = false;
    } finally {
      clearTimeout(timeout);
      if (request===controller && !document.hidden && pages.includes(page)) {
        loaded = true;
        render();
        timer = setTimeout(refresh,page==='host' ? 3000 : 10000);
      }
    }
  }
  function screen(id) {
    clearTimeout(timer);
    if (id==='game' && page!=='host') {
      // 讓剛送出的上一局成績完成同步，遊戲中不輪詢。
      page = id;
      return;
    }
    page = id;
    request?.abort();
    request = null;
    clearTimeout(recordTimer);
    recordText = '';
    if (page==='host' || page==='intro') {
      boards = {};
      connected = loaded = hostReady = false;
    }
    render();
    refresh();
  }
  function host(url) {
    hostRoom = eventOf(url);
    boards = {};
    connected = loaded = false;
    recordText = '';
    hostReady = true;
    render();
    refresh();
  }
  function finish(kind,count,misses,ms) {
    const score = {count,misses,ms};
    const state = profile[kind] ||= {};
    const improved = state.best && compare(score,state.best)<0;
    if (!state.best || improved) {
      state.best = score;
      state.pending = !offline;
      save();
    }
    el(kind==='manual' ? 'manualPace' : 'snapPace').textContent =
      (improved ? '🎉 刷新紀錄！' : '')+(count ? '本局平均 '+(20/count).toFixed(2)+' 秒／件' : '本局未完成任務');
    connected = false;
  }
  for (const btn of el('boardTabs').children) btn.onclick = ()=>{
    selected = btn.dataset.board;
    el('fullBoard').scrollTop = 0;
    render();
  };
  el('manualBoard').onclick = el('introBoard').onclick = el('viewBoard').onclick = () => {
    selected = page==='unlock' ? 'manual' : 'snap';
    el('nickname').value = profile.name;
    el('boardDialog').showModal();
    render();
    refresh();
  };
  el('closeBoard').onclick = ()=>el('boardDialog').close();
  el('rename').onsubmit = e => {
    e.preventDefault();
    const name = el('nickname').value.trim();
    if (!/^[A-Za-z0-9一-鿿_-]{1,10}$/.test(name)) {
      el('nameStatus').textContent = '請輸入 1～10 個中英文字、數字、底線或短橫線。';
      return;
    }
    profile.name = name;
    for (const kind of modes) if (best(kind)) profile[kind].pending = !offline;
    save();
    el('nameStatus').textContent = '已在本機儲存暱稱。';
    render();
    refresh();
  };
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',refresh);
  return { screen, host, finish, deck };
})();
