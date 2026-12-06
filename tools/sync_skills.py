"""固定提交、清单验证和冲突保护；默认只下载核验，--apply 才写入主库。"""
import argparse,datetime,hashlib,json,re,shutil,urllib.request
from pathlib import Path,PurePosixPath
REPO='qiantao18817568425-art/Cockpit_Knowledge_Galaxy'
PREFIX='cockpit-skill-suite'
TARGET=ROOT=STATE=None
SHA=lambda b:hashlib.sha256(b).hexdigest()
def fetch(url):
 request=urllib.request.Request(url,headers={'User-Agent':'T12T-Skill-Sync','Accept':'application/vnd.github+json'})
 with urllib.request.urlopen(request,timeout=60) as r:return r.read()
def safe(rel):
 p=PurePosixPath(rel)
 if p.is_absolute() or '..' in p.parts or '\\' in rel or ':' in rel:raise ValueError('Unsafe relative path')
 return p

def verify_tree(stage,expected_names):
 names={p.name for p in (stage/'skills').iterdir() if p.is_dir()}
 if len(names)!=21 or names!=expected_names:raise ValueError('Skill identity mismatch')
 for name in names:
  file=stage/'skills'/name/'SKILL.md';text=file.read_text('utf-8-sig')
  if not re.search(r'^---\s*\nname: '+re.escape(name)+r'\s*\n',text) or '\ndescription:' not in text:raise ValueError('Invalid metadata: '+name)
  for md in (stage/'skills'/name).rglob('*.md'):
   for ref in re.findall(r'\]\(([^)]+)\)',md.read_text('utf-8-sig')):
    ref=ref.split('#')[0]
    if ref and not re.match(r'^(https?|mailto|[A-Za-z]):',ref) and not (md.parent/ref).exists():raise ValueError('Missing reference '+str(md))

def main():
 global TARGET,ROOT,STATE
 ap=argparse.ArgumentParser();ap.add_argument('--target',type=Path,required=True);ap.add_argument('--audit-root',type=Path,required=True);ap.add_argument('--apply',action='store_true');ap.add_argument('--commit');ap.add_argument('--dry-run-local',type=Path);a=ap.parse_args()
 TARGET=a.target.resolve();ROOT=a.audit_root.resolve();STATE=ROOT/'SKILL同步状态.json'
 stamp=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).strftime('%Y-%m-%d_%H%M%S')
 audit=ROOT/(stamp+'_SKILL同步');audit.mkdir(parents=True,exist_ok=False);stage=audit/'download';stage.mkdir()
 expected_names={p.name for p in (TARGET/'skills').iterdir() if p.is_dir()}
 if a.dry_run_local:
  commit='local-dry-run';manifest=(a.dry_run_local/'SHA256SUMS.txt').read_bytes()
 else:
  commit=a.commit or json.loads(fetch(f'https://api.github.com/repos/{REPO}/commits/main'))['sha']
  if not re.fullmatch('[a-f0-9]{40}',commit):raise ValueError('Invalid commit SHA')
  manifest=fetch(f'https://raw.githubusercontent.com/{REPO}/{commit}/{PREFIX}/SHA256SUMS.txt')
 files={}
 for line in manifest.decode('utf-8-sig').splitlines():
  expected,rel=line.split(None,1);safe(rel)
  if rel in files or not re.fullmatch('[a-f0-9]{64}',expected):raise ValueError('Invalid manifest')
  content=(a.dry_run_local/rel).read_bytes() if a.dry_run_local else fetch(f'https://raw.githubusercontent.com/{REPO}/{commit}/{PREFIX}/{rel}')
  if SHA(content)!=expected:raise ValueError('Hash mismatch '+rel)
  dest=stage/rel;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(content);files[rel]=expected
 (stage/'SHA256SUMS.txt').write_bytes(manifest);files['SHA256SUMS.txt']=SHA(manifest)
 verify_tree(stage,expected_names)
 state=json.loads(STATE.read_text('utf-8-sig')) if STATE.exists() else None
 changes=[];conflicts=[]
 for rel,new in files.items():
  local=TARGET/rel;current=SHA(local.read_bytes()) if local.exists() else None
  if current==new:continue
  baseline=state.get('files',{}).get(rel) if state else None
  if current is not None and (baseline is None or current!=baseline):conflicts.append(rel)
  changes.append(rel)
 receipt={'repository':REPO,'commit':commit,'target':str(TARGET),'skills':21,'files':len(files),'changes':changes,'conflicts':conflicts,'applied':False,'dryRun':not a.apply,'missingLocalOnlyFilesDeleted':False}
 if conflicts:
  (audit/'receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2),'utf-8');raise RuntimeError('Local modifications; staged but not applied: '+', '.join(conflicts))
 if a.apply:
  if a.dry_run_local:raise ValueError('Local fixture may only dry run')
  backup=audit/'backup';created=[];written=[]
  try:
   for rel in changes:
    dest=TARGET/rel
    if dest.exists():copy=backup/rel;copy.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(dest,copy)
    else:created.append(dest)
    dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(stage/rel,dest);written.append(rel)
   for rel in files:
    if SHA((TARGET/rel).read_bytes())!=files[rel]:raise ValueError('Post-write mismatch '+rel)
   receipt['applied']=True
   STATE.write_text(json.dumps({'repository':REPO,'commit':commit,'files':files,'updated':stamp},ensure_ascii=False,indent=2),'utf-8')
  except Exception:
   for rel in written:
    dest=TARGET/rel;old=backup/rel
    if old.exists():shutil.copy2(old,dest)
    elif dest in created and dest.exists():dest.unlink()
   raise
 (audit/'receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2),'utf-8');print(json.dumps(receipt,ensure_ascii=False))
if __name__=='__main__':main()
