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
