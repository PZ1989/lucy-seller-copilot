import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeSnapshots,summarizeDaily,change,dateOffset} from '../lib/store-intelligence.ts';
test('compares exact equal windows, excludes counter resets and incomplete listings',()=>{
 const rows=[['a','2026-11-25',10],['a','2026-12-02',20],['a','2026-12-09',25],['b','2026-11-25',20],['b','2026-12-02',10],['b','2026-12-09',30],['c','2026-12-09',50]].map(([listing_id,captured_at,views])=>({listing_id,captured_at,views,title:listing_id,num_favorers:null}));
 const r=summarizeSnapshots(rows,7,'2026-12-09');
 assert.equal(r.items.length,1);assert.equal(r.current,5);assert.equal(r.previous,10);assert.equal(r.delta,-50);
 assert.equal(summarizeSnapshots(rows,7,'2026-12-09',true).current,null);
});
test('daily metrics exclude incomplete periods and missing ad metrics',()=>{
 const rows=Array.from({length:14},(_,i)=>({date:dateOffset('2026-12-09',-i),revenue:10,orders:2,visits:20,adSpend:null,adRevenue:null}));
 const r=summarizeDaily(rows,7,'2026-12-09');
 assert.equal(r.current.revenue,70);assert.equal(r.current.conversion,10);assert.equal(r.current.roas,null);assert.equal(r.previous.orders,14);
 assert.equal(summarizeDaily(rows.slice(1),7,'2026-12-09').current,null);assert.equal(change(10,0),null);
});
