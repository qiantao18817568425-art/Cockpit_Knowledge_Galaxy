import test from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {downloadName,markdownDownloadSpec,referenceAction} from '../docs/reader-actions.js';

test('PDF references can be loaded in place and downloaded',()=>{
  const action=referenceAction('https://example.com/raw-files/manual.pdf');
  assert.equal(action.previewType,'pdf');
  assert.equal(action.canLoad,true);
  assert.equal(action.canDownload,true);
});

test('article references load in place and keep an external fallback',()=>{
  const action=referenceAction('https://example.com/architecture/14.html#power');
  assert.equal(action.previewType,'article');
  assert.equal(action.canLoad,true);
  assert.equal(action.canDownload,false);
  assert.equal(action.externalUrl,'https://example.com/architecture/14.html#power');
});

test('published case reports can be loaded and downloaded',()=>{
  const action=referenceAction('https://example.com/case-reports/mt8676-root-cause.html');
  assert.equal(action.previewType,'article');
  assert.equal(action.canLoad,true);
  assert.equal(action.canDownload,true);
});

test('markdown download uses a safe topic filename and UTF-8 content',()=>{
  const spec=markdownDownloadSpec('电源/休眠：STR','## 内容');
  assert.equal(spec.filename,'电源-休眠-STR-专题总结.md');
  assert.equal(spec.type,'text/markdown;charset=utf-8');
  assert.equal(spec.content,'## 内容');
});

test('empty, invalid and executable references have no actions',()=>{
  for(const url of [undefined,null,'','   ','http://','javascript:alert(1)','file:///test']){
    assert.deepEqual(referenceAction(url),{previewType:'none',canLoad:false,canDownload:false,externalUrl:''});
  }
});

test('catalog attachments offer downloads and only inline PDFs are previewed',async()=>{
  const {documents}=JSON.parse(await readFile(new URL('../docs/raw-sources.json',import.meta.url),'utf8'));
  for(const item of documents){
    const action=referenceAction(item.downloadUrl);
    assert.ok(action.canDownload,item.name);
    assert.equal(action.externalUrl,item.downloadUrl);
    const preview=item.format==='PDF'&&!item.downloadUrl.includes('/releases/download/');
    assert.equal(action.canLoad,preview,item.name);
    assert.equal(action.previewType,preview?'pdf':'none',item.name);
  }
});

test('downloaded references preserve their real file extensions',()=>{
  assert.equal(downloadName('https://example.com/case-reports/a.html#s','案例/分析'),'案例-分析.html');
  assert.equal(downloadName('https://example.com/raw-files/a.zip?v=3','示例.ZIP'),'示例.zip');
  assert.equal(downloadName('https://example.com/raw-files/a.pdf',''),'原始资料.pdf');
});
