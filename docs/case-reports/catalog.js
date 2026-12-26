const filters = document.getElementById('filters');
const controls = ['q','topic','domain','type','status'].map(id=>document.getElementById(id));
const result = document.querySelector('output');
const items = Array.from(document.querySelectorAll('article'), el => ({
  el, text: (el.textContent + ' ' + el.dataset.terms).toLowerCase().replace(/\s+/g,' '),
  domains: el.dataset.domains.split('|')
}));
function match(item, words, topic, domain, type, status) {
  const data=item.el.dataset;
  return (!topic||topic===data.topic) && (!domain||item.domains.includes(domain)) &&
    (!type||type===data.type) && (!status||status===data.status) &&
    words.every(word=>item.text.includes(word));
}
function filter(){
  const [query,topic,domain,type,status]=controls.map(ctrl=>ctrl.value);
  const words=query.trim().toLowerCase().split(/\s+/);
  let n=0;
  for(const item of items){
    item.el.hidden=!match(item,words,topic,domain,type,status);
    if(!item.el.hidden)n++;
  }
  result.textContent=n?'显示 '+n+' / '+items.length+' 项':'没有找到匹配项，请减少关键词或清空筛选条件。';
}
function reveal(){
  const target=items.find(x=>'#'+x.el.id===location.hash)?.el;
  if(!target)return;
  if(target.hidden){filters.reset();filter()}
  target.scrollIntoView();
}
filters.addEventListener('submit',e=>{e.preventDefault();filter()});
filters.addEventListener('input',filter);
filters.addEventListener('change',filter);
filters.addEventListener('reset',()=>queueMicrotask(filter));
window.addEventListener('hashchange',reveal);
filter();
reveal();
