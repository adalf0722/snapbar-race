// Run with node --test tests/deck.test.cjs. No network or third-party packages.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const source = ['questions.js','deck.js'].map(file=>
  readFileSync(join(__dirname,'../src',file),'utf8')).join('\n');

function page(storage=new Map()) {
  return vm.runInNewContext(source+'\n({questionBank,QUESTIONS,NOTICES,QUESTION_THEMES})',{
    location:{protocol:'file:'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  });
}

test('five topics, ten tasks per type and topic, stable unique ids',()=>{
  const {QUESTIONS,NOTICES,QUESTION_THEMES} = page();
  assert.equal(QUESTIONS.length,150);
  assert.equal(NOTICES.length,30);
  assert.equal(new Set([...QUESTIONS,...NOTICES].map(r=>r.id)).size,180);
  for (const theme of QUESTION_THEMES) {
    for (const type of ['search','mail','translate']) {
      assert.equal(QUESTIONS.filter(r=>r.theme===theme && r.type===type).length,10);
    }
  }
});

test('balanced draws, shared history across reloads and independent notice queue',()=>{
  const storage = new Map();
  const tasks = new Set(), pops = new Set();
  for (let i=0;i<10;i++) {
    const round = page(storage).questionBank.player('demo').round();
    for (let j=0;j<5;j++) {
      const group = [round.next(),round.next(),round.next()];
      assert.equal(new Set(group.map(r=>r.type)).size,3);
      group.forEach(r=>tasks.add(r.id));
    }
    for (let j=0;j<3;j++) pops.add(round.notice().id);
  }
  assert.equal(tasks.size,150);
  assert.equal(pops.size,30);
});

test('event overrides and custom-only filtering do not mutate defaults',()=>{
  const {questionBank,QUESTIONS} = page();
  const row = {...QUESTIONS[0],id:'search_demo',word:'custom'};
  const config = {items:[row,{id:'mail01',disabled:true}],custom:['search']};
  const pool = questionBank.enabled(config);
  assert.equal(pool.filter(r=>r.type==='search').length,1);
  assert.equal(pool.find(r=>r.type==='search').word,'custom');
  assert(!pool.some(r=>r.id==='mail01'));
  assert.equal(questionBank.enabled({items:[],custom:[]}).length,180);
});
