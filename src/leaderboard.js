const leaderboard = (() => {
  const endpoint = 'https://kxihqwesznhpqbfxbewq.supabase.co/rest/v1/rpc/snapbar_board_v2';
  const apikey = 'sb_publishable_DH4l5O7hg8FF-7EYiazXsw_JQHm_w2f';
  const el = id => document.getElementById(id);
  const eventOf = url => {
    const event = url.searchParams.get('event');
    return /^[a-z0-9_-]{1,32}$/.test(event || '') ? event : 'summit';
  };
  const room = eventOf(new URL(location.href));
  const storageKey = 'snapbar.v1.' + room;
  const offline = location.protocol === 'file:';
  const compare = (a,b) => b.count-a.count || a.misses-b.misses || a.ms-b.ms;
  let profile, page, timer, request, rows = [], connected = false, loaded = false;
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
  function list(box,limit,detail=false) {
    box.replaceChildren();
    line(box,'strong',recordText && page==='host' ? recordText :
      '🏆 全場手速榜' + (connected ? ' · '+rows.length+' 人' : ''));
    if (!connected || !rows.length) {
      line(box,'span',offline ? '離線試玩，僅記錄個人最佳' : !loaded ? '連線中…' :
        !connected ? '暫時離線，連線後自動同步' : '誰會是第一位上榜的快手？');
      return;
    }
    for (const item of rows.slice(0,limit)) {
      const row = line(box,'span','',item.mine ? 'race-row mine' : 'race-row');
      line(row,'b',['🥇','🥈','🥉'][item.rank-1] || '#'+item.rank);
      line(row,'span',item.name+(item.mine ? '（你）' : ''));
      line(row,'b',item.count+' 件');
      if (detail) line(row,'small','失誤 '+item.misses+' 次'+(item.count ? ' · 最後一件 '+(item.ms/1000).toFixed(3)+' 秒' : ''));
    }
  }
  function render() {
    const best = profile.best;
    if (page==='host') {
      el('hostBoard').hidden = !hostReady || offline;
      list(el('hostBoard'),5);
      return;
    }
    if (page==='intro') {
      const intro = el('introBoard');
      list(intro,3);
      line(intro,'small',(best ? '最佳 '+best.count+' 件' : '你能排第幾？')+
        (offline ? '' : ' · 公開暱稱 '+profile.name+' · 改名 ›'));
    }
    if (page==='end') {
      const mine = connected && rows.find(r=>r.mine);
      let message = offline ? '離線試玩' : '等待同步';
      let retry = '再戰 SnapBar 回合';
      if (mine) {
        const behind = rows.filter(r=>r.rank>mine.rank).length;
        message = '全場第 '+mine.rank+' 名 / '+rows.length+' 人';
        if (rows.length>1) message += ' · 超越 '+Math.floor(100*behind/(rows.length-1))+'% 的對手';
        if (mine.rank>1) {
          const target = mine.rank>10 ? 10 : mine.rank>3 ? 3 : 1;
          const goal = target===10 ? '前十' : target===3 ? '前三' : '第一名';
          message += '｜再多 '+(rows[target-1].count-mine.count+1)+' 件就能拿下'+goal;
          retry = '再戰 SnapBar，拚'+goal;
        }
      }
      el('standing').textContent = message;
      el('retry').textContent = retry;
    }
    if (el('boardDialog').open) list(el('fullBoard'),rows.length,true);
  }

  async function refresh() {
    clearTimeout(timer);
    request?.abort();
    if (offline || document.hidden || !['intro','host','end'].includes(page) ||
        (page==='host' && !hostReady)) return;
    const controller = request = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),7000);
    const entry = page!=='host' && profile.pending ? {...profile.best,name:profile.name} : null;
    try {
      const res = await fetch(endpoint,{
        method:'POST', headers:{apikey,'Content-Type':'application/json'},
        body:JSON.stringify({room:page==='host' ? hostRoom : room,token:profile.token,entry,
          revision:profile.revision || ''}),
        signal:controller.signal
      });
      if (!res.ok) throw Error();
      const {rows:data,revision} = await res.json();
      if (request!==controller) return;
      if (page!=='host' && revision!==(profile.revision || '')) {
        profile.revision = revision;
        profile.pending = false;
        delete profile.best;
        save();
        if (page==='end') el('personal').textContent = '榜單已重設，請再挑戰一次';
      }
      const previous = rows[0];
      data.forEach((item,i)=>{
        item.rank = i && !compare(item,data[i-1]) ? data[i-1].rank : i+1;
      });
      rows = data;
      connected = true;
      const mine = page!=='host' && rows.find(r=>r.mine);
      if (mine && (!profile.best || compare(mine,profile.best)<0)) {
        profile.best = {count:mine.count,misses:mine.misses,ms:mine.ms};
        profile.name = mine.name;
        save();
      }
      if (entry && mine) {
        profile.pending = false;
        save();
      }
      if (page==='host' && recordText && (!rows[0] || rows[0].name!==previous?.name)) recordText = '';
      if (page==='host' && previous && rows[0] && compare(rows[0],previous)<0) {
        recordText = '👑 '+rows[0].name+' 刷新全場紀錄！';
        confetti();
        clearTimeout(recordTimer);
        recordTimer = setTimeout(()=>{ recordText=''; render(); },5000);
      }
    } catch {
      if (request===controller) connected = false;
    } finally {
      clearTimeout(timeout);
      if (request===controller && !document.hidden && ['intro','host','end'].includes(page)) {
        loaded = true;
        render();
        timer = setTimeout(refresh,page==='host' ? 3000 : 10000);
      }
    }
  }
  function screen(id) {
    if (id==='game' && page==='intro' && !profile.best) {
      // 保留首頁的首次查詢，讓快速開始的玩家也能取得清榜後的版本。
      clearTimeout(timer);
      page = id;
      return;
    }
    page = id;
    request?.abort();
    request = null;
    clearTimeout(recordTimer);
    recordText = '';
    if (page==='host' || page==='intro') {
      rows = [];
      connected = loaded = hostReady = false;
    }
    render();
    refresh();
  }
  function host(url) {
    hostRoom = eventOf(url);
    rows = [];
    connected = loaded = false;
    hostReady = true;
    render();
    refresh();
  }
  function finish(count,misses,ms) {
    const score = {count,misses,ms};
    const improved = profile.best && compare(score,profile.best)<0;
    if (!profile.best || improved) {
      profile.best = score;
      profile.pending = !offline;
      save();
    }
    el('personal').textContent = (improved ? '🎉 刷新紀錄！' : '')+
      '個人最佳 '+profile.best.count+' 件'+(count ? ' · 本局平均 '+(20/count).toFixed(2)+' 秒／件' : '');
    connected = false;
  }
  el('introBoard').onclick = el('viewBoard').onclick = () => {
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
    profile.pending = !!profile.best && !offline;
    save();
    el('nameStatus').textContent = '已在本機儲存暱稱。';
    render();
    refresh();
  };
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',refresh);
  return { screen, host, finish };
})();
