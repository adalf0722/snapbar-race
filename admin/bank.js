// 編輯器只儲存目前場次的異動，內建題庫保持不變。
(() => {
  let config, revision, editing, kind = 'search', busy = false;
  const dialog = $('bank');
  const places = {top:'上方',mid:'中間',low:'下方'};
  const entry = (tag,text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const isBuiltin = row => questionBank.builtin.has(row.id);
  const rowText = row => row.text ?? row.pre+row.word+row.post;
  const status = msg => $('bankStatus').textContent = msg;
  function button(label,action) {
    const btn = entry('button',label);
    btn.type = 'button';
    btn.onclick = action;
    return btn;
  }
  function showCatalog() {
    $('catalog').hidden = false;
    $('editItem').hidden = true;
    const only = config.custom.includes(kind);
    const active = questionBank.enabled(config);
    const all = questionBank.merge(config);
    const tabs = $('bankTypes');
    tabs.replaceChildren();
    for (const [type,name] of Object.entries(QUESTION_TYPES)) {
      const tab = button(name+' '+active.filter(r=>r.type===type).length,()=>{
        kind = type;
        $('topic').value = $('bankSearch').value = '';
        $('bankRows').scrollTop = 0;
        showCatalog();
      });
      tab.setAttribute('aria-pressed',type===kind);
      tabs.append(tab);
    }
    $('topic').hidden = kind==='pop';
    $('addItem').textContent = kind==='pop' ? '＋ 新增通知' : '＋ 新增題目';
    $('customOnly').checked = only;
    $('bankCount').textContent = '本場啟用 '+active.filter(r=>r.type!=='pop').length+' 題 · '+
      active.filter(r=>r.type==='pop').length+' 則通知';
    const query = $('bankSearch').value.trim().toLowerCase();
    const shown = all.filter(r=>r.type===kind && (!$('topic').value || r.theme===$('topic').value) &&
      [rowText(r),r.answer,r.from,r.button].join(' ').toLowerCase().includes(query));
    const list = $('bankRows');
    list.replaceChildren();
    if (!shown.length) list.append(entry('p','沒有符合的內容'));
    shown.sort((a,b)=>Number(isBuiltin(a))-Number(isBuiltin(b)));
    for (const r of shown) {
      const excluded = only && isBuiltin(r);
      const row = entry('div','');
      row.className = 'bank-row';
      const copy = entry('div','');
      const origin = !isBuiltin(r) ? '自訂' : config.items.some(x=>x.id===r.id) ? '已調整' : '內建';
      copy.append(entry('small',[origin,r.theme || places[r.place],r.from,excluded ? '已排除' : r.disabled ? '已停用' : ''].filter(Boolean).join(' · ')),
        entry('strong',rowText(r)),entry('span','→ '+(r.answer || r.button)));
      const tools = entry('div','');
      tools.append(button('編輯',()=>edit(r)));
      if (!excluded) tools.append(button(r.disabled ? '啟用' : '停用',()=>save({...r,disabled:!r.disabled})));
      if (origin==='已調整') tools.append(button('還原',()=>save(r,true)));
      row.append(copy,tools);
      list.append(row);
    }
  }

  async function publish(next=null) {
    if (busy) return;
    if (next) {
      const active = questionBank.enabled(next);
      if (!active.some(r=>r.type===kind)) {
        $('customOnly').checked = config.custom.includes(kind);
        status('本類至少要保留一筆可用內容。若要只出自訂題，請先新增並啟用。');
        return;
      }
    }
    busy = true;
    dialog.inert = true;
    status(next ? '正在發布…' : '正在載入題庫…');
    try {
      const data = await questionBank.sync(endpoint,apikey,room,key,revision,next);
      config = data.config;
      revision = data.revision;
      status(next ? '已發布至 '+room+'。玩家同步後，從下一局套用。' :
        '變更只影響本場。數字為目前啟用數量，停用後可再啟用。');
      showCatalog();
    } catch (e) {
      if (config) $('customOnly').checked = config.custom.includes(kind);
      status(e.message==='Stale bank' ? '其他管理頁已更新題庫，請關閉並重開後再修改。' :
        '未能確認題庫狀態。請檢查連線及欄位，關閉後重開確認。');
    } finally {
      dialog.inert = busy = false;
    }
  }
  function save(row,restore=false) {
    const items = config.items.filter(r=>r.id!==row.id);
    if (!restore) items.push({...row,disabled:!!row.disabled});
    publish({...config,items});
  }
  function values() {
    return Object.fromEntries(new FormData($('editItem')));
  }
  function preview() {
    const r = values(), box = $('sample');
    box.replaceChildren();
    if (kind==='pop') box.append(r.text,entry('b',r.button));
    else box.append(r.from+'　',r.pre,entry('b',r.word),r.post,entry('div',r.emoji+' '+r.answer));
  }
  function edit(row) {
    editing = row;
    $('catalog').hidden = true;
    $('editItem').hidden = false;
    $('editTitle').textContent = (row ? '編輯' : '新增')+' · '+QUESTION_TYPES[kind];
    status(kind==='pop' ? '通知會在徒手模式第二題起隨機出現。' :
      '前文、橘字與後文合計最多 24 字。請讓玩家能判斷要使用哪個動作。');
    const fields = $('fields');
    fields.replaceChildren();
    const definitions = kind==='pop' ?
      [['text','通知文字',18],['button','關閉按鈕',5],['place','通知位置',places]] :
      [['theme','主題',Object.fromEntries([...QUESTION_THEMES,'活動專屬'].map(t=>[t,t]))],
        ['from','發訊人',6],['pre','前文（選填）',8],['word','橘色關鍵字',20],['post','後文（選填）',10],
        ['emoji','圖示',6],['answer','模擬答案',16]];
    for (const [name,label,limit] of definitions) {
      const select = typeof limit==='object';
      const field = entry('label',label+(select ? '' : ' · '+limit+' 字內'));
      const input = document.createElement(select ? 'select' : 'input');
      input.name = name;
      input.required = !['pre','post'].includes(name);
      if (select) for (const [value,title] of Object.entries(limit)) input.add(new Option(title,value));
      else input.maxLength = limit;
      if (row) input.value = row[name];
      else if (name==='theme') input.value = $('topic').value || '活動專屬';
      else if (name==='emoji') input.value = '💡';
      field.append(input);
      fields.append(field);
    }
    preview();
    fields.querySelector('input').focus();
  }

  $('topic').add(new Option('全部主題',''));
  for (const name of [...QUESTION_THEMES,'活動專屬']) $('topic').add(new Option(name,name));
  $('openBank').onclick = ()=>{
    $('bankTitle').textContent = '題庫管理 · '+room;
    $('catalog').hidden = $('editItem').hidden = true;
    $('topic').value = $('bankSearch').value = '';
    config = revision = null;
    kind = 'search';
    dialog.showModal();
    publish();
  };
  $('closeBank').onclick = ()=>dialog.close();
  dialog.oncancel = e=>{ if (busy) e.preventDefault(); };
  $('back').onclick = ()=>{ status('已取消編輯。'); showCatalog(); };
  $('bankSearch').oninput = $('topic').onchange = showCatalog;
  $('addItem').onclick = ()=>edit(null);
  $('customOnly').onchange = ()=>{
    const custom = config.custom.filter(t=>t!==kind);
    if ($('customOnly').checked) custom.push(kind);
    publish({...config,custom});
  };
  $('editItem').oninput = preview;
  $('editItem').onsubmit = e=>{
    e.preventDefault();
    const row = values();
    for (const k of Object.keys(row)) {
      if (/[<>\x00-\x1f]/.test(row[k])) return status('請移除角括號或控制字元。');
      if (!['pre','post'].includes(k)) {
        row[k] = row[k].trim();
        if (!row[k]) return status('必填欄位不能只輸入空白。');
      }
    }
    if (kind!=='pop' && Array.from(row.pre+row.word+row.post).length>24) return status('訊息超過 24 字，請縮短。');
    if (kind!=='pop' && /[\u3000-\u9fff\uac00-\ud7af]/.test(row.word) && Array.from(row.word).length>12)
      return status('含中日韓文字的橘字請縮短至 12 字。');
    const id = editing?.id || kind+'_'+Array.from(crypto.getRandomValues(new Uint8Array(12)),
      n=>n.toString(16).padStart(2,'0')).join('');
    if (questionBank.merge(config).some(x=>x.type===kind && x.id!==id && rowText(x)===rowText(row)))
      return status('同類已有相同內容，請修改後再發布。');
    save({...row,type:kind,id,disabled:!!editing?.disabled});
  };
})();
