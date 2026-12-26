// Only the editorial public data is an input. Never read private HTML, assets or logs here.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = name=>readFileSync(new URL(name,import.meta.url),'utf8');
const data = name=>JSON.parse(read('../content/'+name+'.json'));
const editions=data('report-editions');
const cases=data('case-register').cases;
const guides=data('field-readings');
const catalog=data('report-catalog');
const titles=new Map(data('architecture-taxonomy').chains.map(c=>[c.id,c.title]));
const style=read('./report-edition.css');
const base='https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(href,text)=>`<a href="${esc(href)}">${esc(text)}</a>`;
const pad=i=>String(i+1).padStart(2,'0');
const join=xs=>xs.join('');
const seen=new Set();
function table({heading,legend,cols,rows},i){
  assert.ok(rows.length && rows.every(row=>row.length===cols.length));
  return `<section id="set-${pad(i)}"><h3>${esc(heading)}</h3><p>${esc(legend)}</p>
  <div class="scroll" role="region" aria-label="${esc(heading)}" tabindex="0"><table><thead><tr>${join(cols.map(x=>`<th scope="col">${esc(x)}</th>`))}</tr></thead>
  <tbody>${join(rows.map(row=>`<tr>${join(row.map(x=>`<td>${esc(x)}</td>`))}</tr>`))}</tbody></table></div></section>`;
}
for(const e of editions){
  const {id,file,title,kind,finding,flow,limit,keywords,evidence,sections,checks,tables=[],related=[],scope,method}=e;
  const record=cases.find(x=>x.id==='case:'+id);
  const guide=guides.find(x=>x.id===id);
  const entry=catalog.entries[id];
  assert.ok(entry&&guide&&record&&/^[a-z0-9-]+\.html$/.test(file)&&!seen.has(file),file);
  assert.equal(e.locations.length,evidence.length,file);
  const version=record.reportVersions.find(v=>v.url==='case-reports/'+file);
  assert.ok(version && version.title===title && evidence.length>=3 && checks.length>=2 && sections.length>=2,file);
  seen.add(file);
  const topics=entry.topic+' '+catalog.topics[Number(entry.topic)-1];
  const more=record.reportVersions.filter(v=>v!==version).map(v=>link(v.url.slice(13),v.title));
  for(const ref of related){
    assert.ok(/^[a-z0-9-]+\.html$/.test(ref.file));
    more.push(link(ref.file,ref.title));
  }
  const graph=record.knowledgeIds.map(k=>{
    assert.ok(titles.has(k),k);
    return link('../index.html#'+k,titles.get(k));
  });
  const lessons=guide.chapters.map(c=>link(base+c+'.html#case-'+id,'第 '+c+' 章 ↗'));
  const evidenceLinks=join(evidence.map(([name],i)=>link('#E'+pad(i),'E'+pad(i)+' '+name)));
  const menu=[['brief','结论与范围'],['flow','架构与观察点'],['evidence','逐项核证'],['analysis','分析与判别'],...(tables.length?[['data','数据与对照']]:[]),['verify','验证与协查'],['links','关联阅读']];
  const skills=e.skills.map(s=>{
    assert.match(s.name,/^[a-z0-9-]+$/);
    const path='cockpit-skill-suite/skills/'+s.name+'/SKILL.md';
    assert.ok(read('../'+path).includes(s.label),path);
    return link('https://github.com/qiantao18817568425-art/Cockpit_Knowledge_Galaxy/blob/main/'+path,s.label+' ↗');
  });
  const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · 座舱问题分析报告库</title>
<style>${style}</style></head>
<body id="top"><div class="layout"><aside><a class="home" href="index.html#${id}">← 报告分类</a><p>${esc(topics)}</p>
<nav aria-label="本页目录">${join(menu.map(([k,v],i)=>link('#'+k,pad(i)+'　'+v)))}</nav>
<nav class="sides" aria-label="同案资料">${link('architecture-cases.html#'+id,'架构导读')}${join(more)}</nav></aside>
<main><header id="brief"><div class="kicker">${esc(kind)}　/　脱敏公开版　/　${esc(id)}</div>
<h1>${esc(title)}</h1><p class="lead">${esc(finding)}</p>
<div class="limit"><strong>判断边界</strong>${esc(limit)}</div>
<p class="scope">${esc(scope)}</p></header>
<section id="flow"><h2>架构与观察点</h2>
<ol class="route">${join(flow.split(/\s*→\s*/).map((v,i)=>`<li><b>${pad(i)}</b>${esc(v)}</li>`))}</ol>
<p class="note">连线表示核查顺序。具体因果关系以同一运行周期的证据为准。</p>
<p>${esc(method)}</p><div class="chips">${join(graph)}</div></section>
<section id="evidence"><h2>逐项核证 <small>${evidence.length} 项</small></h2>
<p class="note">位置与检索词用于在受控材料中复查。下列是脱敏转述，E 编号只在本页有效。</p>
<nav class="chips" id="jumps" aria-label="证据定位">${evidenceLinks}</nav>
${join(evidence.map(([where,term,observation,boundary],i)=>`<article id="E${pad(i)}"><h3><a href="#E${pad(i)}">E${pad(i)}</a> ${esc(where)}</h3>
<div class="term">原稿定位　${esc(e.locations[i])}<br>查找　<code>${esc(term)}</code></div><p>${esc(observation)}</p><p class="edge">${esc(boundary)}</p>
<a class="back" href="#jumps">回到证据索引 ↑</a></article>`))}</section>
<section id="analysis"><h2>分析与判别</h2>${join(sections.map(([h,v],i)=>`<h3 id="part-${pad(i)}">${esc(h)}</h3><p>${esc(v)}</p>`))}</section>
${tables.length?`<section id="data"><h2>数据与对照</h2><nav class="chips">${join(tables.map((v,i)=>link('#set-'+pad(i),v.heading)))}</nav>${join(tables.map(table))}</section>`:''}
<section id="verify"><h2>验证与协查</h2><p class="note">以下是建议的验证动作和验收条件，执行结果需另附记录。</p>
${join(checks.map(([who,action,accept],i)=>`<article><h3>${pad(i)}　${esc(who)}</h3><p>${esc(action)}</p><p class="accept"><b>判据</b>　${esc(accept)}</p></article>`))}</section>
<section id="links"><h2>关联阅读</h2><p class="note">可在分类页组合检索</p><p class="words">${esc(keywords)}</p>
<div class="chips">${link('architecture-cases.html#'+id,'架构导读')}${join(lessons)}</div>
${more.length?`<h3>相关材料</h3><div class="chips">${join(more)}</div>`:''}
<h3>公开诊断技能</h3><div class="chips">${join(skills)}</div>\n<p class="note">依据归档材料整理。原始日志、内部标识、现场图片与私有附件不随页分发。资料版本和来源记录见架构导读。${esc(e.note||'')}</p>
<footer>${link('index.html#'+id,'返回报告分类')}　${link('#top','回到顶部 ↑')}</footer></section>
</main></div></body></html>\n`;
  writeFileSync(new URL('../docs/case-reports/'+file,import.meta.url),html);
}
console.log('Rebuilt',seen.size,'public report editions');
