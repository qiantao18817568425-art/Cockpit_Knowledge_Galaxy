import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const json = key => JSON.parse(read('content/'+key+'.json'));
const editions = json('report-editions');
const cases = json('case-register').cases;
const guides = json('field-readings');
const index = read('docs/case-reports/index.html');
const reader = read('docs/case-reports/architecture-cases.html');

test('一个原稿对应一份独立正文，同组补充不覆盖主文', () => {
  assert.ok(editions.length >= 45);
  const files = new Set(editions.map(e=>e.file));
  assert.equal(files.size,editions.length);
  const hashes = new Set();
  for(const {id,file,title} of editions) {
    const guide = guides.find(g=>g.id===id);
    const versions = cases.find(c=>c.id==='case:'+id).reportVersions;
    assert.equal(versions.filter(v=>v.status==='current').length,1,id);
    const version = versions.find(v=>v.url==='case-reports/'+file);
    assert.equal(version.title,title);
    assert.ok(guide.sources.some(s=>s.sourceSha256===version.sourceSha256),file);
    assert.ok(!hashes.has(version.sourceSha256),file);
    hashes.add(version.sourceSha256);
    for(const doc of [index,reader]) {
      assert.ok(doc.includes('id="'+id+'"') && doc.includes('href="'+file+'"'),file);
    }
  }
});

test('公开正文保留证据位置、判断边界及学习和诊断入口，不夹带脚本或原附件', () => {
  for(const e of editions) {
    const page = read('docs/case-reports/'+e.file);
    assert.doesNotMatch(page,/<(?:iframe|object|script|embed|img)\b|\b(?:file|data|javascript):(?:\/\/|image|text|application)|[a-z]:[\\/]Users[\\/]|[\w.-]+@[\w.-]+\.[a-z]+/i);
    assert.equal(e.locations.length,e.evidence.length);
    assert.ok(e.limit && e.flow && e.skills.length && e.checks.length);
    const anchors = [...page.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(anchors).size,anchors.length,e.file);
    for(const [,id] of page.matchAll(/ href="#([^"]+)"/g)) assert.ok(anchors.includes(id),id);
    e.evidence.forEach((row,i)=>{
      assert.ok(row.length===4 && row.every(x=>x.trim()) && e.locations[i].trim());
      assert.ok(anchors.includes('E'+String(i+1).padStart(2,'0')));
    });
    for(const ch of guides.find(g=>g.id===e.id).chapters)
      assert.ok(page.includes('/architecture/'+ch+'.html#case-'+e.id+'"'),e.file);
    for(const s of e.skills) {
      const path = 'cockpit-skill-suite/skills/'+s.name+'/SKILL.md';
      assert.ok(page.includes('/blob/main/'+path+'"') && read(path).includes(s.label),path);
    }
  }
});
