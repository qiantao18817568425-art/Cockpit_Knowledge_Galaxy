import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const write=(path,text)=>writeFileSync(new URL(path,root),text);
const json=name=>JSON.parse(read('content/'+name+'.json'));
const {topics,entries}=json('report-catalog');
const cases=json('case-register').cases.filter(c=>c.reportVersions?.length);
const guides=new Map(json('field-readings').map(x=>[x.id,x]));
const mechanisms=json('domain-packs/report-mechanisms').entities.filter(x=>x.url?.startsWith('case-reports/'));
const editions=new Map(json('report-editions').map(e=>[e.file,e]));
const nodes=new Map(JSON.parse(read('docs/graph.json')).nodes.map(n=>[n.id,n.title]));
const site='https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/';
const folder='docs/case-reports/';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const labels={method:'分析方法',field_confirmed:'现场确认',evidence_reviewed:'证据已复核',root_cause_confirmed:'根因已确认',direct_failure_confirmed_trigger_open:'直接失效已确认，触发待查'};
const typeText={report:'独立报告',guide:'仅有导读',method:'机制专题',analysis:'方法与方案'};
const versions={current:'报告正文',superseded:'历史版本',supplement:'补充报告',method:'专题正文'};
const order={current:0,supplement:1,superseded:2};
const rows=cases.map(c=>({
  id:c.id.slice(5), title:c.title, status:labels[c.caseStatus], paths:c.knowledgeIds,
  finding:c.publicSummary, reports:c.reportVersions.filter(v=>!v.url.startsWith('case-reports/architecture-cases.html#'))
    .sort((a,b)=>order[a.status]-order[b.status])
})).concat(mechanisms.map(m=>({id:m.id.split(':')[1],title:m.title,status:'机制与验证',finding:m.description,
    paths:[m.id],reports:[{url:m.url,status:'method',title:m.title}]})));
const seen=new Set(), files=new Map();
const topicName=n=>n+' '+topics[Number(n)-1];
const links=(parts)=>parts.join('　');
const canonical = s=>s.replace(/<!-- report-navigation -->[\s\S]*?<!-- end-report-navigation -->\n?/g,'');
function card(row){
  const {id,title,paths,reports,status,finding}=row;
  assert.ok(/^[a-z0-9-]+$/.test(id)&&!seen.has(id)&&entries[id]&&status,'请补齐分类或状态 '+id);
  seen.add(id);
  const {topic,domains,keywords}=entries[id];
  const guide=guides.get(id);
  const chapters=guide?.chapters||entries[id].chapters;
  assert.ok(/^0[1-8]$/.test(topic)&&domains.length&&keywords.trim()&&chapters?.length&&paths.length,id);
  const type=!reports.length?'guide':reports[0].status==='method'?'method':entries[id].format||'report';
  assert.ok(type!=='guide'||guide,'缺少导读 '+id);
  assert.ok(!['report','analysis'].includes(type)||reports.filter(x=>x.status==='current').length===1,'缺少唯一当前正文 '+id);
  if(guide?.publicReport)assert.equal('case-reports/'+guide.publicReport,reports[0]?.url);
  const reading=guide?`<a href="architecture-cases.html#${id}">架构导读</a>`:'';
  const learn=chapters.map(ch=>{
    assert.match(ch,/^\d\d$/);
    return `<a href="${site}${ch}.html#case-${id}">第 ${ch} 章</a>`;
  });
  const galaxy=paths.map(p=>{
    assert.ok(nodes.has(p)&&/^[\w:-]+$/.test(p),p);
    return `<a href="../index.html#${p}">${esc(nodes.get(p))}</a>`;
  });
  const bodyLinks=reports.map(v=>{
    assert.match(v.url,/^case-reports\/[a-z0-9-]+\.html$/);
    const name=v.url.split('/')[1];
    assert.ok(!files.has(name)&&versions[v.status],name);
    const original=read('docs/'+v.url);
    let base=canonical(original);
    for(const ch of chapters) base=base.replaceAll(site+ch+'.html#field-cases"',site+ch+'.html#case-'+id+'"');
    const refs=[`<a href="index.html#${id}">报告分类</a>`,reading,...galaxy,...learn].filter(l=>l&&!base.includes(l.split('"')[1]+'"'));
    assert.ok(base.includes('</main>'),name);
    const navigation=refs.length ? `<!-- report-navigation --><p style="border-top:1px solid #bcccdc;padding:16px 0;line-height:2">${links(refs)}</p><!-- end-report-navigation -->\n`:'';
    const linked=base.replace('</main>',()=>navigation+'</main>');
    files.set(name,{original,linked});
    return `<a class="${v.status}" title="${esc(v.title)}" href="${name}">${v.status==='supplement'?'补充 · '+esc(v.title):versions[v.status]} ↗</a>`;
  });
  const terms=reports.flatMap(v=>{
    const e=editions.get(v.url.split('/')[1]);
    return e?[e.title,e.flow,e.limit,...e.evidence.flatMap(x=>x.slice(0,2)),...e.sections.map(x=>x[0])]:[];
  });
  const search=[id,...terms,'case:'+id,keywords,guide?.flow,guide?.finding,guide?.limit,guide?.check,...reports.map(v=>v.title),...paths].filter(Boolean).join(' ');
  return `<article id="${id}" data-topic="${topic}" data-type="${type}" data-status="${esc(status)}" data-domains="${esc(domains.join('|'))}" data-terms="${esc(search)}">
<div class="meta"><strong>${esc(topicName(topic))}</strong> · ${esc(domains.join(' / '))}<span>${typeText[type]}</span></div>
<h2><a href="#${id}">${esc(title)}</a></h2>
<p class="status">${esc(status)}</p><p>${esc(guide?.finding||finding)}</p>
<p class="keys">${esc(keywords)}</p><div class="links">${links([...bodyLinks,reading])}</div>
<div class="rel">图谱　${links(galaxy)}<br>学习　${links(learn)}</div></article>`;
}
const html=rows.sort((a,b)=>Number(!a.reports.length)-Number(!b.reports.length)||Number(entries[a.id]?.topic)-Number(entries[b.id]?.topic)).map(card);
assert.deepEqual([...seen].sort(),Object.keys(entries).sort(),'分类与案例或机制不一致');
for(const key of guides.keys())assert.ok(seen.has(key),'未登记导读 '+key);
const actual=readdirSync(new URL(folder,root)).filter(n=>n.endsWith('.html')&&!['index.html','architecture-cases.html'].includes(n));
assert.deepEqual([...files.keys()].sort(),actual.sort(),'目录有未登记或缺少的报告');
const options=values=>[...new Set(values)].map(item=>`<option>${esc(item)}</option>`).join('');
const stats=rows.reduce((sum,x)=>{if(!x.reports.length)sum.guide++;else if(x.reports[0].status==='method')sum.method++;else if(entries[x.id].format==='analysis')sum.analysis++;else sum.report++;return sum},{guide:0,report:0,method:0,analysis:0});
const catalog=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>问题分析报告库 · 座舱知识银河</title><link rel="stylesheet" href="catalog.css"></head>
<body><main><header><nav><a href="../">知识银河</a><a href="architecture-cases.html">架构导读</a><a href="${site}index.html">座舱架构实践 ↗</a></nav>
<h1>问题分析报告库</h1>
<p>${files.size} 份独立页面 · ${stats.report} 组案例 · ${stats.analysis} 组方法与方案 · ${stats.method} 个机制专题 · ${stats.guide} 项仅有导读</p>
<p>同组主文、历史版本和补充材料放在一起。页面数包含这些版本，不代表故障次数。下方按主主题归类，可组合检索日志标签、故障现象、案例编号和架构章节。</p></header>
<form id="filters" role="search">
<label class="search">搜索报告与导读<input type="search" id="q" placeholder="例如　仪表 黑屏、MasterClear、Keyguard" autocomplete="off"></label>
<label>主主题<select id="topic"><option value="">全部主题</option>${topics.map((t,i)=>{const code=String(i+1).padStart(2,'0'),count=rows.filter(x=>entries[x.id].topic===code).length;return `<option value="${code}">${esc(topicName(code))}（${count}）</option>`}).join('')}</select></label>
<label>运行域与模块<select id="domain"><option value="">全部运行域</option>${options(Object.values(entries).flatMap(x=>x.domains).sort())}</select></label>
<label>资料类型<select id="type"><option value="">全部类型</option>${Object.entries(typeText).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>
<label>证据状态<select id="status"><option value="">全部状态</option>${options(rows.map(x=>x.status))}</select></label>
<button type="reset">清空筛选</button></form>
<div class="count"><output aria-live="polite">共 ${rows.length} 项</output><a href="#filters">回到筛选 ↑</a></div>
<section id="list" aria-label="报告目录">${html.join('\n')}</section>
<footer><a href="#filters">回到检索 ↑</a></footer></main><script src="catalog.js"></script></body></html>\n`;
for(const [name,{original,linked}] of files)if(original!==linked)write(folder+name,linked);
write(folder+'index.html',catalog);
console.log('Catalog',stats,'HTML files',files.size);
