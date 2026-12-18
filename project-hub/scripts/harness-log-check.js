const assert = require('node:assert/strict');

function validate(h, old) {
 const cats=['prd','qa','progress'];
 assert.ok(h && Array.isArray(h.records) && h.records.length,'missing harness change log');
 const seen=new Map();
 for(const x of h.records) {
  assert.ok(cats.includes(x.category),'unknown category');
  for(const k of ['id','action','date','actor','before','after','basis','version','state','proof']) {
   assert.ok(typeof x[k]==='string' && x[k].trim(), 'missing '+k);
  }
  assert.ok(!seen.has(x.id),'duplicate log ID '+x.id);
  assert.ok(Array.isArray(x.ids) && x.ids.length && x.ids.every(i=>typeof i==='string' && i.trim()) && new Set(x.ids).size===x.ids.length,'missing or duplicate affected ID');
  if(x.category==='qa' && x.action.includes('退出')) assert.match(x.basis+x.proof,/替代|覆盖缺口/,'withdrawn test lacks replacement or coverage note');
  seen.set(x.id,x);
 }
 for(const c of cats) assert.ok(h.records.some(x=>x.category===c),'missing category '+c);
 if(old) for(const x of old.records) assert.deepEqual(seen.get(x.id),x,'previous log altered or removed: '+x.id);
 return {records:h.records.length, categories:cats.length};
}
module.exports = {validate};
if(require.main===module){
 const h=require('../assets/harness-qa-fixture');
 const out=validate(h);
 const wrong=JSON.parse(JSON.stringify(h)); wrong.records[0].proof='';
 assert.throws(()=>validate(wrong),/missing proof/);
 const lost=JSON.parse(JSON.stringify(h)); lost.records.shift();
 assert.throws(()=>validate(lost,h));
 const overwritten=JSON.parse(JSON.stringify(h)); overwritten.records[0].after+='!';
 assert.throws(()=>validate(overwritten,h),/previous log altered/);
 const duplicate=structuredClone(h); duplicate.records.push(duplicate.records[0]);
 assert.throws(()=>validate(duplicate),/duplicate log ID/);
 const empty=structuredClone(h); empty.records[0].ids=[];
 assert.throws(()=>validate(empty),/affected ID/);
 const withdrawal=structuredClone(h);
 withdrawal.records.find(x=>x.category==='qa').action='退出';
 assert.throws(()=>validate(withdrawal),/withdrawn test/);
 assert.equal(validate(h,{records:h.records.slice(0,-1)}).records,12);
 console.log(JSON.stringify({...out, negativeChecks:6}));
}
