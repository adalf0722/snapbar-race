// 玩家頁和後台共用合併邏輯。所有題庫文字均視為純文字。
const questionBank = (() => {
  const defaults = [...QUESTIONS,...NOTICES];
  const builtin = new Map(defaults.map(row=>[row.id,row]));
  function merge(config) {
    const items = new Map(builtin);
    for (const row of config.items) items.set(row.id,{...builtin.get(row.id),...row});
    return [...items.values()].filter(row=>row.type);
  }
  function enabled(config) {
    return merge(config).filter(row=>!row.disabled && !(config.custom.includes(row.type) && builtin.has(row.id)));
  }
  async function sync(endpoint,apikey,room,access_key=null,expected=null,changes=null) {
    const res = await fetch(new URL('snapbar_bank',endpoint),{
      method:'POST',headers:{apikey,'Content-Type':'application/json'},
      body:JSON.stringify({room,access_key,expected,changes}),
      signal:AbortSignal.timeout(8000),cache:'no-store'
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.message || 'Network error');
    return data;
  }
  function shuffle(list) {
    const out = [...list];
    for (let i=out.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [out[i],out[j]] = [out[j],out[i]];
    }
    return out;
  }
  function player(room,endpoint,apikey) {
    const key = 'snapbar.bank.'+room;
    const offline = location.protocol==='file:';
    let rows = defaults, history = {}, loading;
    function apply(config) {
      const next = enabled(config);
      if (Object.keys(QUESTION_TYPES).every(type=>next.some(r=>r.type===type))) rows = next;
    }
    try {
      if (!offline && localStorage.getItem(key)) apply(JSON.parse(localStorage.getItem(key)));
      const saved = JSON.parse(localStorage.getItem(key+'.seen'));
      if (saved && typeof saved==='object') history = saved;
    } catch {}
    function refresh() {
      if (offline || document.hidden || loading) return;
      loading = sync(endpoint,apikey,room).then(({config})=>{
        apply(config);
        localStorage.setItem(key,JSON.stringify(config));
      }).catch(()=>{}).finally(()=>{loading=null;});
    }
    function round() {
      const pools = {};
      for (const kind of Object.keys(QUESTION_TYPES)) {
        const pool = rows.filter(row=>row.type===kind);
        const seen = Array.isArray(history[kind]) ? history[kind] : [];
        history[kind] = seen.filter(id=>pool.some(row=>row.id===id));
        pools[kind] = {pool,bag:shuffle(pool.filter(r=>!history[kind].includes(r.id))),played:new Set()};
      }
      let types = [];
      function draw(kind) {
        const {pool,bag,played} = pools[kind];
        if (!bag.length) {
          const previous = history[kind].at(-1);
          // 跨過一輪題庫時，這局已經出現的題目排到最後。
          bag.push(...shuffle(pool).sort((a,b)=>Number(played.has(b.id))-Number(played.has(a.id))));
          if (bag.length>1 && bag.at(-1).id===previous) bag.unshift(bag.pop());
          history[kind] = [];
        }
        const row = bag.pop();
        played.add(row.id);
        history[kind].push(row.id);
        try { localStorage.setItem(key+'.seen',JSON.stringify(history)); } catch {}
        return row;
      }
      return {
        next() {
          if (!types.length) types = shuffle(['search','mail','translate']);
          return draw(types.pop());
        },
        notice:()=>draw('pop')
      };
    }
    return {refresh,round};
  }
  return {builtin,merge,enabled,sync,player};
})();
