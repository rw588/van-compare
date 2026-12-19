// Run with: node tests/check.js
const assert = require('assert');
const { VANS, mpgMid } = require('../js/data.js');
const { LAYOUTS, evaluate } = require('../js/layouts.js');
let n = 0;
for (const v of VANS) {
  assert(v.loadL < v.extL && v.loadW < v.extW && v.loadH < v.extH && v.arch < v.loadW, v.id);
  assert(v.extL - v.wb - v.foh > 500, v.id + ' rear overhang');
  assert(mpgMid(v) > 30 && mpgMid(v) < 60, v.id);
  for (const l of LAYOUTS) for (const height of [1400,1550,1650,1780,1800,1900,2100])
    for (const sleepers of [1,2]) for (const lining of [0,25,60]) {
      const e = evaluate(v, l, { height, sleepers, lining, pop:false });
      const id = `${v.id}/${l.id}/${height}/${sleepers}/${lining}`;
      for (const set of [e.plan.night, e.plan.day]) {
        for (const r of set) {
          assert(r.x >= -1 && r.y >= -1 && r.x+r.w <= e.b.W+1 && r.y+r.l <= e.b.L+1 && r.w > 0 && r.l > 0, id+' outside bay: '+r.label);
        }
        for (let i=0;i<set.length;i++) for (let j=i+1;j<set.length;j++) {
          const a=set[i], c=set[j];
          const ox=Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x), oy=Math.min(a.y+a.l,c.y+c.l)-Math.max(a.y,c.y);
          assert(!(ox>1 && oy>1), `${id} overlap: ${a.label} / ${c.label}`);
        }
      }
      assert((e.spare < 0) === (e.length === 'no'), id);
      n++;
    }
}
const s = { height:1800, sleepers:2, lining:25, pop:false };
const st = (v,l,o={}) => evaluate(VANS.find(x=>x.id===v), LAYOUTS.find(x=>x.id===l), {...s,...o}).status;
assert.equal(st('berlingo-m','boot'),'no');      // 1767 mm bay, 1800 mm person
assert.equal(st('dispatch-m','boot'),'ok');
assert.equal(st('dispatch-m','solo'),'no');      // single bed, two people
assert.equal(st('custom-l1','trans'),'no');
assert.equal(st('custom-l1','trans',{height:1600}),'tight');
console.log(`${n} combinations checked, no overlaps or overhangs`);
for (const v of VANS) console.log(v.short.padEnd(12), LAYOUTS.map(l=>{const e=evaluate(v,l,s);return (e.status+' '+e.reason).padEnd(30)}).join(''));
