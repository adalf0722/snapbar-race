'use strict';
const $ = id => document.getElementById(id);
const endpoint = 'https://kxihqwesznhpqbfxbewq.supabase.co/rest/v1/rpc/snapbar_control';
const apikey = 'sb_publishable_DH4l5O7hg8FF-7EYiazXsw_JQHm_w2f';
let key = '', room = 'summit', rows = [], pending, active;
let sort = 'place', direction = 1;
let boards = {}, mode = 'snap';
const labels = {manual:'徒手榜',snap:'SnapBar 榜',gain:'效率提升榜',all:'徒手與 SnapBar 兩榜'};

function logout() {
  $('bank').close();
  active?.abort();
  active = pending = null;
  key = '';
  room = 'summit';
  rows = [];
  boards = {};
  $('pairs').replaceChildren();
  $('confirm').close();
  $('login').reset();
  $('login').hidden = false;
  $('dashboard').hidden = $('logout').hidden = true;
  $('dashboard').inert = $('login').inert = false;
  $('scores').replaceChildren();
  $('events').replaceChildren();
  $('status').textContent = '';
  $('key').focus();
}

async function run(action='read',target=room,expected='',kind='all') {
  if (active) return;
  const controller = active = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),12000);
  $('dashboard').inert = $('login').inert = true;
  $('status').textContent = '處理中…';
  try {
    const response = await fetch(endpoint,{
      method:'POST', signal:controller.signal, cache:'no-store',
      headers:{ apikey,'Content-Type':'application/json' },
      body:JSON.stringify({access_key:key,room:target,action,expected,kind})
    });
    const result = await response.json();
    if (active!==controller) return;
    if (response.status===401 || response.status===403) {
      logout();
      $('status').textContent = '管理金鑰無效，請重新輸入。';
      return;
    }
    if (!response.ok) {
      $('events').value = room;
      $('status').textContent = result.message==='Stale board' ?
        '成績已變動，未刪除。請重新整理再核對。' : '操作未完成，請重新整理。';
      return;
    }
    if (room!==target || action==='clear') $('search').value = '';
    room = target;
    boards = result.boards;
    $('events').replaceChildren(...result.rooms.map(r=>new Option(r.code+'（'+r.size+' 人）',r.code)));
    $('events').value = room;
    $('title').textContent = room+' · '+result.rooms.find(r=>r.code===room).size+' 人';
    $('play').href = '/?event='+room;
    $('stage').href = '/?stage=1&event='+room;
    $('clearAll').disabled = !boards.manual && !boards.snap;
    $('login').hidden = true;
    $('dashboard').hidden = $('logout').hidden = false;
    $('code').value = '';
    $('status').textContent = ({remove:'已刪除該筆成績',clear:'已清空本場成績',create:'已開啟場次'})[action] ||
      '更新於 '+new Date().toLocaleTimeString('zh-TW');
    render();
  } catch {
    if (active===controller) {
      $('events').value = room;
      $('status').textContent = '無法確認結果，請檢查連線並重新整理。';
    }
  } finally {
    clearTimeout(timeout);
    if (active===controller) {
      active = null;
      $('dashboard').inert = $('login').inert = false;
    }
  }
}

function render() {
  const gain = mode==='gain';
  rows = boards[mode] || [];
  for (const btn of $('modes').children) {
    const kind = btn.dataset.kind;
    btn.setAttribute('aria-pressed',kind===mode);
    btn.textContent = labels[kind]+' '+(boards[kind]?.length || 0);
  }
  $('runs').hidden = $('clear').hidden = gain;
  $('gains').hidden = !gain;
  $('clear').disabled = !rows.length;
  $('clear').textContent = '清空'+labels[mode];
  $('info').textContent = gain ? '差值為 SnapBar 最佳件數減徒手最佳件數。要移除異常成績，請到對應模式刪除，這裡會自動重算。' :
    '點欄名可排序。平均秒數為 20 秒除以完成件數，請核對成績再刪除。';
  const filter = $('search').value.trim().toLowerCase();
  const visible = rows.filter(r=>r.nickname.toLowerCase().includes(filter))
    .sort((a,b)=>direction*(a[sort]-b[sort]));
  $('scores').replaceChildren();
  $('pairs').replaceChildren();
  for (const r of visible) {
    if (gain) {
      const tr = $('pairs').insertRow();
      for (const v of [r.place,r.nickname,(r.pieces>0 ? '+' : '')+r.pieces,r.manual,r.snap]) tr.insertCell().textContent = v;
      continue;
    }
    const tr = $('scores').insertRow();
    for (const value of [r.place,r.nickname,r.pieces,r.pieces ? (20/r.pieces).toFixed(2) : '—',
      r.mistakes,r.pieces ? (r.last_ms/1000).toFixed(3)+' 秒' : '—']) {
      tr.insertCell().textContent = value;
    }
    const button = document.createElement('button');
    button.textContent = '刪除';
    button.className = 'danger';
    button.onclick = ()=>confirmAction(r);
    tr.insertCell().append(button);
  }
  $('empty').textContent = visible.length ? '' : rows.length ? '沒有符合的暱稱' : '這場還沒有成績';
  for (const button of document.querySelectorAll('[data-sort]')) {
    button.parentElement.setAttribute('aria-sort',button.dataset.sort!==sort ? 'none' :
      direction===1 ? 'ascending' : 'descending');
  }
}

function confirmAction(row,kind=mode) {
  const scope = kind==='all' ? [...(boards.manual || []),...(boards.snap || [])] : rows;
  pending = row ? {action:'remove',expected:row.id,kind} :
    {action:'clear',expected:scope.map(r=>r.id).sort().join(','),kind};
  $('question').textContent = row ? '刪除'+labels[kind]+'這筆成績？' : '清空「'+room+'」'+labels[kind]+'？';
  $('detail').textContent = (row ?
    room+' · '+row.nickname+' · '+row.pieces+' 件 · 失誤 '+row.mistakes+' 次 · '+row.last_ms+' 毫秒。' :
    '將刪除'+labels[kind]+'全部 '+scope.length+' 筆成績，包含搜尋未顯示的玩家。場次與網址會保留。')+
    '效率榜會同步重算，此操作無法復原。';
  $('check').hidden = !!row;
  $('typed').value = '';
  $('accept').disabled = !row;
  $('accept').textContent = row ? '確認刪除' : '確認清空';
  $('confirm').showModal();
  (row ? $('cancel') : $('typed')).focus();
}

$('typed').oninput = ()=>$('accept').disabled = $('typed').value!==room;
$('cancel').onclick = ()=>$('confirm').close();
$('verify').onsubmit = e=>{
  e.preventDefault();
  if (!pending || (pending.action==='clear' && $('typed').value!==room)) return;
  $('confirm').close();
  run(pending.action,room,pending.expected,pending.kind);
  pending = null;
};
$('login').onsubmit = e=>{
  e.preventDefault();
  key = $('key').value.trim();
  $('key').value = '';
  run();
};
$('create').onsubmit = e=>{
  e.preventDefault();
  run('create',$('code').value);
};
$('events').onchange = ()=>run('read',$('events').value);
$('logout').onclick = logout;
$('reload').onclick = ()=>run();
$('clear').onclick = ()=>confirmAction(null);
$('clearAll').onclick = ()=>confirmAction(null,'all');
for (const btn of $('modes').children) btn.onclick = ()=>{
  mode = btn.dataset.kind;
  sort = 'place';
  direction = 1;
  render();
};
$('search').oninput = render;
for (const button of document.querySelectorAll('[data-sort]')) {
  button.onclick = ()=>{
    direction = button.dataset.sort===sort ? -direction : 1;
    sort = button.dataset.sort;
    render();
  };
}
window.addEventListener('pagehide',logout);
