const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const context = {questionSets:[]};
const html = fs.readFileSync('dist/index.html','utf8');
for (const [,file] of html.matchAll(/<script src="(questions\/[^"]+)"/g))
  vm.runInNewContext(fs.readFileSync('dist/'+file,'utf8'), context);
const sets=context.questionSets;
assert.deepEqual(sets.map(s=>Object.keys(s.slots).join(',')),['1,2,3','4,5,6','7,8,9','10,11,12,13','11,12,13']);
assert.deepEqual(sets.map(s=>s.type),['standard','standard','standard','standard','essay']);
for(const set of sets){
  for(const [lesson,bank] of Object.entries(set.slots)){
    assert.equal(bank.length,Number(lesson)<=10?2:1);
    for(const q of bank.filter(Boolean)){
      for(const k of ['term','model','example','near','miss','hint'])assert.ok(q[k]?.trim());
      assert.ok(q.points.length);
      if(set.type==='essay')assert.ok(q.prompt?.trim());
    }
  }
}
assert.deepEqual(Array.from(sets[2].slots[9],q=>q.term),['国会中心主義','住民自治']);
console.log('All 5 sets, 26 slots, and lesson 9 passed.');

// Simulate a populated long-answer slot without publishing a sample question.
const fixture=JSON.parse(JSON.stringify(sets));
fixture.at(-1).slots[11][0]={term:'test-essay',prompt:'fixture'};
const values=new Map();
const memory={
  getItem:k=>values.get(k)??null,
  setItem:(k,v)=>values.set(k,v),
  removeItem:k=>values.delete(k)
};
const logic=fs.readFileSync('dist/app.js','utf8').split('function menu(')[0];
function model(){
  return vm.runInNewContext(logic+';({all,termsAll,essaysAll,groups,lessons,mark,score})',
    {questionSets:fixture,document:{getElementById:()=>null},localStorage:memory,window:{addEventListener(){}}});
}
const m=model();
assert.deepEqual([m.termsAll.capacity,m.essaysAll.capacity,m.all.capacity],[23,3,26]);
assert.equal(m.all.items.length,m.termsAll.items.length+m.essaysAll.items.length);
const first=m.lessons[8].standard[0];
const essay=m.essaysAll.items[0];
assert.equal(essay.type,'essay');
assert.ok(m.all.items.includes(essay));
assert.ok(!m.termsAll.items.includes(essay));
m.mark(first,2);
m.mark(first,2);
m.mark(essay,2);
const restored=model();
const tally=(group)=>restored.score(group.items,group.capacity);
assert.equal(tally(restored.groups.get('terms-07-09')),'正解 1/6問');
assert.equal(tally(restored.termsAll),'正解 1/23問');
assert.equal(tally(restored.essaysAll),'正解 1/3問');
assert.equal(tally(restored.all),'正解 2/26問');
restored.mark(first,1);
assert.equal(tally(restored.all),'正解 1/26問');
console.log('Aggregates, latest grade, and persistence passed.');
