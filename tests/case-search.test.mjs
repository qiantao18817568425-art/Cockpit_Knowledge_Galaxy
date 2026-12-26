import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('published case search splits whitespace, preserves s and filters the matching menu links',()=>{
  // Test the emitted function because template escaping changes regex literals.
  const html=readFileSync(new URL('../docs/case-reports/architecture-cases.html',import.meta.url),'utf8');
  const source=html.match(/function filter\(\)\s*\{[\s\S]*?\n\}/)?.[0];
  assert.ok(source,'missing filter in the built case reader');
  const rows=['解锁后未见背光','解锁后正常','背光已开','sensor 状态','ensor 状态']
    .map(text=>({text,el:{},link:{}}));
  const query={value:''},count={},menu={querySelectorAll:()=>[]};
  const filter=runInNewContext('('+source+')',{rows,query,count,menu});
  function search(value,expected){
    query.value=value;
    filter();
    assert.deepEqual(rows.filter(r=>!r.el.hidden).map(r=>r.text),expected);
    assert.deepEqual(rows.filter(r=>!r.link.hidden).map(r=>r.text),expected);
  }
  search('  背光 \t 解锁  ',['解锁后未见背光']);
  search('SeNsOr',['sensor 状态']);
  search('解锁 sensor',[]);
  search('',rows.map(r=>r.text));
});
