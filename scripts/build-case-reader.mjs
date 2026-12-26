import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
const json = name => JSON.parse(readFileSync(resolve(root,'content',name+'.json'),'utf8'));
const readings = json('field-readings');
const nodes = new Map(json('architecture-taxonomy').chains.map(x=>[x.id,x.title]));
const course = 'https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/';
const groups = [...new Set(readings.map(x=>x.group))];
const esc = x => x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const tags = new Set();
const topic = slug => {
  if (!/^[a-z0-9-]+$/.test(slug) || tags.has(slug)) throw Error('Invalid slug '+slug);
  tags.add(slug);
  return slug;
};
const menu = groups.map(group=>`<section><h3>${esc(group)}</h3>${readings.filter(x=>x.group===group).map(x=>`<a href="#${topic(x.id)}">${esc(x.title)}</a>`).join('')}</section>`).join('');
function article(item) {
  const {id,title,flow,finding,group,limit,check,questions,chapters,sources} = item;
  const steps = flow.split(' → ').map(t=>`<li>${esc(t)}</li>`).join('');
  const prompts = questions.map(({node,question})=>`<li><b>${esc(nodes.get(node))}</b>${esc(question)}</li>`).join('');
  const courses = chapters.map(n=>{
    if(!/^\d\d$/.test(n))throw Error('Chapter '+n);
    return `<a href="${course}${n}.html#case-${id}">第 ${n} 章 ↗</a>`;
  }).join(' ');
  const report = item.publicReport;
  if (report && !/^[a-z0-9-]+[.]html$/.test(report)) throw Error('Invalid report filename');
  const extra=(item.additionalReports||[]).map(({file,title})=>{
    if(!/^[a-z0-9-]+[.]html$/.test(file)) throw Error('Invalid extra report '+file);
    return `<p><a href="${file}">补充阅读 · ${esc(title)} ↗</a></p>`;
  }).join('');
  const direct = report ? `<p><a href="${report}">阅读脱敏分析报告 ↗</a></p>` : '';
  const refs = sources.map(x=>`<li>${esc(x.title)} <code>${esc(x.sourceSha256)}</code></li>`).join('');
  return `<article id="${id}">
    <header><a href="#${id}">${esc(group)}</a><span>架构学习　${courses}</span></header>
    <h2>${esc(title)}</h2><p class="fact">${esc(finding)}</p>${direct}${extra}
    <ol class="flow" aria-label="阅读顺序">${steps}</ol>
    <div class="pair"><section><h3>沿架构查证</h3><ul>${prompts}</ul></section>
    <section><h3>结论边界</h3><p>${esc(limit)}</p><h3>怎样验证</h3><p>${esc(check)}</p></section></div>
    <details><summary>来源与 SHA-256 · ${sources.length} 份材料</summary><ul>${refs}</ul></details>
    <footer><a href="index.html#${id}">报告分类</a> · <a href="#top">回到检索</a> · <a href="../">知识银河</a></footer>
  </article>`;
}
const body = readings.map(article).join('\n');
const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>座舱架构案例 · 从现象追到接口</title>
<style>
*{box-sizing:border-box}[hidden]{display:none!important}html{scroll-padding-top:18px}body{background:#f5f5f5;color:#1f1f1f;margin:0;font:16px/1.7 'Segoe UI','Microsoft YaHei',sans-serif}
a{color:#0958d9;text-underline-offset:4px;text-decoration:none}a:hover{text-decoration:underline}
:focus-visible{outline:3px solid #1677ff;outline-offset:2px}
nav{position:fixed;inset:0 auto 0 0;width:clamp(272px,22vw,356px);padding:20px;background:white;border-right:1px solid #ddd;overflow:auto}
nav summary{font-weight:700;cursor:pointer}nav section{margin-top:22px}nav h3{font-size:14px;color:#595959}
nav a{display:block;font-size:14px;line-height:1.5;padding:7px 10px;color:#303030;border-left:3px solid transparent}
nav a[aria-current]{background:#e6f4ff;color:#0958d9;border-color:#1677ff}
main{margin-left:clamp(272px,22vw,356px);padding:24px clamp(18px,3vw,70px)}
.intro{padding:12px 0 24px;max-width:81em}h1,h2,h3,p,ul,ol{margin:0}
h1{font-size:clamp(25px,2.2vw,40px);line-height:1.28;letter-spacing:-.02em;margin:8px 0 12px}
.intro p{color:#595959;max-width:57em}input{width:min(100%,41em);font:inherit;border-radius:6px;padding:9px 12px;border:1px solid #aaa}
label{display:block;margin:18px 0 6px;font-weight:600}output{margin-left:12px;font-size:14px;color:#595959}
article{background:white;border:1px solid #e1e1e1;border-radius:8px;padding:clamp(18px,2.1vw,42px);margin-bottom:22px;overflow-wrap:anywhere}
article:target{border-color:#1677ff}article header,footer{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:14px;color:#595959;align-items:center;justify-content:space-between}
header span a{margin-right:8px}h2{font-size:clamp(21px,1.65vw,31px);line-height:1.4;margin:16px 0 10px}
.fact{font-size:17px;max-width:65em}.flow{display:flex;list-style:none;gap:10px 14px;flex-wrap:wrap;padding:18px 0 24px}
.flow li{color:#063c86;background:#edf6ff;border-left:3px solid #1677ff;padding:8px 15px;font-weight:600;position:relative;margin-right:14px}
.flow li:not(:last-child):after{content:'→';position:absolute;right:-22px;color:#595959}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:26px;border-top:1px solid #eee;padding-top:18px}.pair section{max-width:48em}
h3{font-size:17px;margin-bottom:6px}.pair p+h3{margin-top:18px}ul{list-style:none;padding:0}li+li{margin-top:10px}.flow li{margin-top:0}b{display:block;color:#0958d9;font-size:14px}article details{border-top:1px solid #eee;padding-top:12px;margin-top:20px;color:#595959;font-size:14px}
summary{cursor:pointer}code{display:block;font:13px/1.5 Consolas,monospace}footer{justify-content:flex-start;margin-top:14px}
@media(min-width:1800px){body{font-size:18px}.fact{font-size:20px}nav a{font-size:16px}.pair{gap:56px}.pair section{max-width:50em}}
@media(max-width:1000px){.pair{grid-template-columns:1fr;gap:18px}output{display:block;margin:6px 0}}
@media(max-width:780px){nav{position:static;width:auto;max-height:64vh;padding:14px 18px}main{margin:0;padding:12px}.flow{display:block;padding:12px 0}.flow li{margin:0 0 18px}.flow li:not(:last-child):after{content:'↓';left:12px;bottom:-22px}article header{display:block}header span{display:block;margin-top:6px}}
@media print{@page{size:A4;margin:14mm}body{font-size:10pt;background:white}nav,.intro label,input,output,footer{display:none}main{margin:0;padding:0}article{break-inside:avoid;padding:12pt;margin:0 0 12pt}.flow li,.fact{font-size:11pt}.pair{grid-template-columns:1fr 1fr}h2{font-size:16pt}article[hidden]{display:block!important}}
</style></head>
<body id="top"><nav aria-label="案例目录"><details open id="toc"><summary>架构案例目录</summary>${menu}</details></nav>
<main><div class="intro"><a href="../">知识银河</a>　/　<a href="index.html">问题分析报告库</a>　/　<a href="${course}index.html">架构学习</a><h1>座舱架构案例</h1>
<p>从屏上现象回到信号、服务和硬件。箭头标识查证顺序，因果判断见各条证据。以下为本地报告和时序图的脱敏摘述。</p>
<label for="query">查找现象、模块或关键词</label><input id="query" type="search" placeholder="解锁、背光、MML、ZIP、Keyguard…" autocomplete="off"><output id="count" aria-live="polite"></output></div>
${body}</main>
<script>
const menu=document.getElementById('toc'), query=document.getElementById('query'), count=document.getElementById('count');
const rows=[...document.querySelectorAll('article')].map(el=>({el,link:menu.querySelector('a[href="#'+el.id+'"]'),text:el.textContent.toLowerCase()}));
const compact=matchMedia('(max-width:780px)');
const layout=()=>menu.open=!compact.matches;
layout();compact.addEventListener('change',layout);
function filter(){
 const keys=query.value.trim().toLowerCase().split(/\\s+/);
 for(const r of rows)r.el.hidden=r.link.hidden=!keys.every(k=>r.text.includes(k));
 menu.querySelectorAll('section').forEach(s=>s.hidden=!s.querySelector('a:not([hidden])'));
 const n=rows.filter(r=>!r.el.hidden).length;
 count.textContent=n?'显示 '+n+' / '+rows.length+' 项':'未找到结果，试试模块名或更短的词';
}
query.oninput=filter;filter();
function follow(){
 const r=rows.find(r=>'#'+r.el.id===location.hash);
 if(!r)return;
 if(r.el.hidden){query.value='';filter()}
 if(compact.matches)menu.open=false;
 r.el.scrollIntoView();
}
window.addEventListener('hashchange',follow);
menu.addEventListener('click',e=>{if(e.target.closest('a')&&compact.matches)menu.open=false});
function mark(){
 const row=rows.find(r=>!r.el.hidden&&r.el.getBoundingClientRect().bottom>110);
 if(!row||row.link.hasAttribute('aria-current'))return;
 for(const r of rows)r.link.removeAttribute('aria-current');
 row.link.setAttribute('aria-current','location');
 if(!compact.matches){const box=row.link.getBoundingClientRect();if(box.top<0||box.bottom>innerHeight)row.link.scrollIntoView({block:'nearest'})}
}
addEventListener('scroll',mark,{passive:true});follow();mark();
</script></body></html>\n`;
writeFileSync(resolve(root,'docs/case-reports/architecture-cases.html'),page);
