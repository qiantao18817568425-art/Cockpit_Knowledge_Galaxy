import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const get=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const root='docs/case-reports/';
const index=get(root+'index.html');
const catalog=JSON.parse(get('content/report-catalog.json'));
const articles=[...index.matchAll(/<article id="([^"]+)"([^>]*)>([\s\S]*?)<\/article>/g)];
test('catalog accounts for every publication and preserves each return path',()=>{
  assert.equal(catalog.topics.length,8);
  assert.deepEqual(articles.map(m=>m[1]).sort(),Object.keys(catalog.entries).sort());
  const pages=[], guides=get(root+'architecture-cases.html');
  const nodes=new Set(JSON.parse(get('docs/graph.json')).nodes.map(n=>n.id));
  for(const [,id,attrs,body] of articles){
    const reports=[...body.matchAll(/href="([a-z0-9-]+\.html)"/g)].map(m=>m[1]);
    assert.equal(!reports.length,attrs.includes('data-type="guide"'),id);
    if(body.includes('architecture-cases.html#'))assert.ok(guides.includes('id="'+id+'"')&&guides.includes('index.html#'+id+'"'));
    for(const label of body.matchAll(/href="\.\.\/index\.html#([^"]+)"/g))assert.ok(nodes.has(label[1]),label[1]);
    for(const path of reports){
      const html=get(root+path);
      assert.ok(html.includes('href="index.html#'+id+'"'),path);
      assert.ok(html.includes('href="../index.html#'),path);
      assert.ok(html.includes('.html#case-'+id+'"'),path);
      assert.ok(body.includes('.html#case-'+id+'"'),id);
      pages.push(path);
    }
  }
  assert.deepEqual(pages.sort(),readdirSync(new URL('../'+root,import.meta.url)).filter(p=>p.endsWith('.html')&&!['index.html','architecture-cases.html'].includes(p)).sort());
});
test('filter combines words with subject, domain, type and evidence',()=>{
  const match=runInNewContext('('+get(root+'catalog.js').match(/function match\([\s\S]*?\n\}/)[0]+')');
  const rows=articles.map(([,id,attrs,body])=>{
    const dataset=Object.fromEntries([...attrs.matchAll(/data-([a-z]+)="([^"]+)"/g)].map(m=>[m[1],m[2]]));
    return {id,el:{dataset},domains:dataset.domains.split('|'),text:(body.replace(/<[^>]*>/g,'')+' '+dataset.terms).toLowerCase()};
  });
  const search=(query,...args)=>rows.filter(r=>match(r,query.toLowerCase().split(/\s+/),...args)).map(r=>r.id);
  assert.ok(search('MasterClear 擦除','02','Android','report').includes('reset-request'));
  assert.ok(search('仪表 黑屏','03','Yocto','report').includes('cluster-video'));
  assert.ok(!search('VP1','','','guide').includes('cluster-video'));
  assert.ok(search('PSI','','','method').includes('android-lmkd-pressure'));
  assert.equal(search('','01','Android','','现场确认').includes('reset-request'),false);
});
test('reset report retains the evidence cards and resolves local fragments',()=>{
  const html=get(root+'reset-request.html');
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(let n=1;n<=22;n++)assert.ok(ids.includes('E'+String(n).padStart(2,'0')));
  for(const [,id] of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(id),id);
  assert.doesNotMatch(html,/<(?:script|iframe|object|embed)\b|(?:file|data|javascript):|\b[A-Z]:[\\/]|feishu\.cn/i);
});
