export function referenceAction(url=''){
  const none={previewType:'none',canLoad:false,canDownload:false,externalUrl:''};
  if(typeof url!=='string'||!url.trim())return none;
  let parsed;
  try{parsed=new URL(url,globalThis.location?.href||'https://example.invalid/')}catch{return none}
  if(!['http:','https:'].includes(parsed.protocol))return none;
  const path=parsed.pathname;
  const pdf=/\.pdf$/i.test(path);
  const attachment=path.includes('/releases/download/')||(!pdf&&path.includes('/raw-files/'));
  const caseReport=path.includes('/case-reports/')&&/\.html$/i.test(path);
  return{previewType:attachment?'none':pdf?'pdf':'article',canLoad:!attachment,canDownload:attachment||pdf||caseReport,externalUrl:parsed.href};
}

// The citation title is often a label without the original file extension.
export function downloadName(externalUrl,title){
  const ext=new URL(externalUrl).pathname.match(/\.[a-z0-9]+$/i)?.[0]||'';
  const safe=String(title||'').replace(/[\\/:*?"<>|\x00-\x1f]+/g,'-').trim();
  const base=ext&&safe.toLowerCase().endsWith(ext.toLowerCase())?safe.slice(0,-ext.length):safe;
  return (Array.from(base).slice(0,60).join('')||'原始资料')+ext;
}

export function markdownDownloadSpec(title,content){
  const safe=String(title||'座舱知识').replace(/[\\/:*?"<>|：]+/g,'-').replace(/\s+/g,' ').trim().replace(/-+/g,'-');
  return{filename:`${safe||'座舱知识'}-专题总结.md`,type:'text/markdown;charset=utf-8',content:String(content||'')};
}
