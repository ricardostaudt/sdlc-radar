"""Builds the site from content/. Run from anywhere: python3 tools/build.py

Reads   content/board/YYYY-MM-DD.json   one file per board review (the newest is the current board)
        content/editions/*.html         daily editions        content/weekend/*.html  retired weekend digests
        content/archive.json            title and one-line summary of every edition
Writes  docs/data/radar.json, docs/data/editions.json and a redirect page per edition in docs/editions/ and docs/weekend/
Stops with a list of problems, and writes nothing, if the content does not add up. Needs beautifulsoup4.
"""
import json,re,glob,os,sys,html
from bs4 import BeautifulSoup
ROOT=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'..'))
D=f'{ROOT}/content'; OUT=f'{ROOT}/docs'
errs=[]
SECTORS={'engineering-flow','governance','qa-testing','tooling'}; STAGES=['watch','experiment','production']
# candidates that joined the board under another title; new ones go in the item's own "aliases" list
ALIAS={'production shadow testing for agent rewrites':'shadow-testing'}
def tx(n): return re.sub(r'\s+',' ',(n.get_text(' ') if hasattr(n,'get_text') else html.unescape(str(n))).replace('\xa0',' ')).replace(' .','.').replace(' ,',',').replace(' )',')').replace('( ','(').strip()
STAGE={'production now':'production','experiment now':'experiment','watch closely':'watch'}
snaps=[]
for f in sorted(glob.glob(f'{D}/board/20*.json')):
    try: s=json.load(open(f))
    except ValueError as e: sys.exit(f'{f}: not valid JSON: {e}')
    if s['date']!=os.path.basename(f)[:10]: errs.append(f"{f}: date inside is {s['date']}")
    ids=[r['id'] for r in s['radar']]
    if len(ids)!=len(set(ids)): errs.append(f'{f}: an id is used twice')
    for r in s['radar']:
        if r['maturity'] not in STAGES: errs.append(f"{f}: {r['id']} has unknown stage {r['maturity']}")
        if r['sector'] not in SECTORS: errs.append(f"{f}: {r['id']} has unknown sector {r['sector']}")
    snaps.append(s)
cur=snaps[-1]
items={}
for s in snaps:
    for r in s['radar']: items[r['id']]=r
first={}; 
for s in snaps:
    for r in s['radar']: first.setdefault(r['id'],s['date'])
title2id=dict(ALIAS)
for s in snaps:
    for r in s['radar']:
        for t in [r['title'],*r.get('aliases',[])]: title2id[t.lower()]=r['id']
# ---- change log
log=[];prev=None;seen=set()
for s in snaps:
    now={r['id']:r for r in s['radar']}
    if prev is not None:
        for i,r in now.items():
            if i not in prev: log.append(dict(d=s['date'],id=i,t='returned' if i in seen else 'added',to=r['maturity'],why=r['why']))
            elif prev[i]['maturity']!=r['maturity']: log.append(dict(d=s['date'],id=i,t='moved',fr=prev[i]['maturity'],to=r['maturity'],why=r['why']))
        for i in prev:
            if i not in now:
                why=next((x.get('reason','').strip() for x in s.get('dropped',[]) if x.get('id')==i),'')
                if not why: errs.append(f"board {s['date']}: {i} is gone but \"dropped\" gives no reason for it")
                log.append(dict(d=s['date'],id=i,t='dropped',fr=prev[i]['maturity'],why=why))
        for x in s.get('dropped',[]):
            if x.get('id') in now or x.get('id') not in prev: errs.append(f"board {s['date']}: \"dropped\" lists {x.get('id')}, which was not dropped in this review")
        if s['mainSignal']['title']!=pm: log.append(dict(d=s['date'],t='main',title=s['mainSignal']['title']))
    seen|=set(now); prev=now; pm=s['mainSignal']['title']
# ---- editions
cards={}
for e in json.load(open(f'{D}/archive.json')):
    k=('weekend/' if e['type']=='weekend' else 'editions/')+e['date']+'.html'
    if k in cards: errs.append(f'archive.json: {k} is listed twice')
    cards[k]=(e['title'],e['summary'])
    if not os.path.exists(f'{D}/{k}'): errs.append(f'archive.json lists {k}, but the file is missing')
OKTAG={'p','ul','ol','li','h2','h3','h4','b','strong','em','i','a','code','pre','blockquote','table','thead','tbody','tr','td','th','br','span','cite'}
def clean(c,date,kind):
    for t in c.find_all(['script','style','nav','h1']): t.decompose()
    # LinkedIn drafts are email-only: never carried over
    for h in list(c.find_all('h2')):
        if h.parent is None: continue
        if tx(h).lower().startswith('linkedin'):
            p=h.parent
            if p is not c and p.find('h2') is h and len(p.find_all('h2'))==1: p.decompose()
            else:
                n=h.next_sibling
                while n is not None and getattr(n,'name',None)!='h2':
                    m=n.next_sibling; n.extract(); n=m
                h.decompose()
    for e in list(c.find_all(True)):
        if e.parent is None: continue
        st=e.get('style','') or ''; t=tx(e)
        cls=None
        if e.name=='span' and t.lower() in STAGE: cls='pill '+STAGE[t.lower()]; e.string=t
        elif e.name=='span' and 'border-radius:999px' in st: cls='bet '+t.split()[0].lower() if t else None
        elif e.name=='b' and t in('Strengthening','Weakening','New candidate'): cls='mv '+t.split()[0].lower()
        elif e.name=='div' and 'font-style:italic' in st and 'background' in st: e.name='blockquote'
        elif e.name=='div' and 'font-style:normal' in st: e.name='cite'
        elif e.name=='span' and e.find_parent('blockquote') and 'opacity' in st: e.name='cite'
        elif e.name=='p' and re.search(r'font-size:1[78]px',st): e.name='h3'
        elif e.name=='p' and ('var(--muted)' in st or 'opacity' in st) : cls='m'
        href=e.get('href')
        e.attrs={}
        if cls: e['class']=cls
        if e.name=='a' and href:
            m=re.match(r'(?:https://\w+\.github\.io/sdlc-radar)?/?(?:\.\./)?(?:editions/)?(\d{4}-\d\d-\d\d)\.html$',href)
            if m: e['href']='#edition-'+m[1]
            elif re.match(r'https://\w+\.github\.io/sdlc-radar/?$',href) or href.startswith('../index'): e['href']='#radar'
            elif href.startswith('http'): e['href']=href
            elif href.endswith('.pdf'): e['href']='weekend/'+href
    for e in list(c.find_all(True)):
        if e.name not in OKTAG: e.unwrap()
    # the bold line after a signal's title line is its headline
    for m in c.select('b.mv'):
        n=m.parent.find_next_sibling()
        if m.parent.name=='p' and n is not None and n.name=='p' and n.find('b') and tx(n.find('b'))==tx(n): n.name='h3'
    # drop masthead repeats and footers
    for p in list(c.find_all('p')):
        t=tx(p)
        if re.fullmatch(r'(AI SDLC Radar|.*View the current SDLC Radar.*|.{0,20}morning brief on AI-assisted delivery and QA|(\w+day, )?\w+ \d+, \d{4}( · \d+ min read)?|AI SDLC Radar What changed in AI.*)',t): p.decompose()
    out=''.join(str(x) for x in c.contents).strip()
    out=re.sub(r'\s*<a href="#radar"[^>]*>(<strong>)?View the current SDLC Radar(</strong>)?</a>\s*(·\s*<a[^>]*>Web edition</a>)?','',out)
    out=re.sub(r'<br/?>\s*(?=<cite)','',out); out=re.sub(r'<(p|h3|em)( [^>]*)?>\s*</\1>','',out)
    return re.sub(r'\n{2,}','\n',out)
eds=[];bodies={};ev=[];cand={}
for f in sorted(glob.glob(f'{D}/editions/20*.html'))+sorted(glob.glob(f'{D}/weekend/20*.html')):
    wk='/weekend/' in f; d=os.path.basename(f)[:-5]; key=('w' if wk else '')+d
    s=BeautifulSoup(open(f).read(),'html.parser')
    c=s.select_one('.edition-content') or s.select_one('.edition-body') or s.select_one('article') or s.main
    ti,su=cards.get(('weekend/' if wk else 'editions/')+d+'.html',('',''))
    if not ti: errs.append(f'{key}: no entry in archive.json')
    if 'linkedin draft' in tx(c).lower(): errs.append(f'{key}: contains a LinkedIn draft, which is email-only')
    mr=re.search(r'(\d+) min read',tx(c)); touched=[]
    if not wk:
        # per-signal blocks (Nov 30 onward)
        blocks={};mv={}
        for b in c.find_all('b'):
            i=title2id.get(tx(b).lower())
            if i and b.parent.name=='p' and b.find_next_sibling('b') and tx(b.find_next_sibling('b')) in('Strengthening','Weakening'):
                mv[i]=tx(b.find_next_sibling('b'))
                box=b.parent.parent; hp=b.parent.find_next_sibling('p'); q=None;src=None
                for v in box.find_all('div'):
                    if 'font-style:italic' in (v.get('style') or ''):
                        inner=v.find('div'); src=tx(inner) if inner else None
                        q=tx(BeautifulSoup(''.join(str(x) for x in v.contents if x is not inner),'html.parser')).strip('"“” ')
                blocks[i]=dict(h=tx(hp) if hp else None,q=q,s=src)
        hs=[h for h in c.find_all('h2') if tx(h)=='Radar summary']
        if hs:
            tb=hs[0].find_next('table')
            for tr in tb.find_all('tr')[1:]:
                td=[tx(x) for x in tr.find_all('td')]
                if len(td)<3: continue
                i=title2id.get(td[0].lower())
                if td[2].startswith('New candidate') and not i or (td[2].startswith('New candidate') and first.get(i,'')>d):
                    cand.setdefault(td[0],[]).append(dict(d=d,st=STAGE.get(td[1].lower()),sec=td[2].split(',')[-1].strip(' .'),on=i))
                    if not i: continue
                if not i: errs.append(f'edition {d}: "{td[0]}" is not a board title'); continue
                # Friday rows can state only a board decision (Promoted, Moved back, Added, Dropped). That is not evidence.
                way=next((w for w in('Weakening','Strengthening','New candidate') if w in td[2]),mv.get(i))
                if not way: continue
                e=dict(d=d,id=i,dir={'Weakening':'down','Strengthening':'up','New candidate':'new'}[way],**{k:v for k,v in blocks.get(i,{}).items() if v})
                if 'Candidate for' in td[2]: e['c']=1
                ev.append(e); touched.append(i)
    n=len(tx(c)); 
    bodies[key]=clean(c,d,wk)
    eds.append(dict(k=key,d=d,w=int(wk),t=ti,s=su,m=int(mr[1]) if mr else None,i=touched))
eds.sort(key=lambda e:(e['d'],e['w']),reverse=True)
ask=[]
for e in eds:
    if e['w']: continue
    b=BeautifulSoup(bodies[e['k']],'html.parser')
    for h in b.find_all('h2'):
        if tx(h)=='Ask a client today':
            p=h.find_next('p'); ask.append(dict(d=e['d'],q=tx(p)))
radar=dict(latest=max(e['d'] for e in eds if not e['w']),board=cur['date'],main=cur['mainSignal'],picture=cur['currentPicture'],
  questions=cur['topics']['consulting']['points'],
  items=[dict(id=i,title=r['title'],sector=r['sector'],summary=r['summary'],why=r['why'],refs=r['references'],on=int(any(x['id']==i for x in cur['radar']))) for i,r in items.items()],
  snaps=[dict(d=s['date'],main=s['mainSignal']['title'],st={r['id']:r['maturity'] for r in s['radar']}) for s in snaps],
  log=log,ev=ev,cand=[dict(t=k,v=v) for k,v in cand.items()],ask=ask,eds=eds)
if errs: sys.exit('Nothing written. Fix these first:\n- '+'\n- '.join(errs))
os.makedirs(f'{OUT}/data',exist_ok=True)
json.dump(radar,open(f'{OUT}/data/radar.json','w'),ensure_ascii=False,indent=0)
json.dump(bodies,open(f'{OUT}/data/editions.json','w'),ensure_ascii=False,indent=0)
for e in eds:   # keeps /editions/YYYY-MM-DD.html links from emails working
    p=f"{OUT}/{'weekend' if e['w'] else 'editions'}"; os.makedirs(p,exist_ok=True); u=f"../#edition-{e['k']}"; t=html.escape(e['t'],True); q=html.escape(e['s'],True)
    open(f"{p}/{e['d']}.html",'w').write(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>{t} | AI SDLC Radar</title><meta name="description" content="{q}"><meta property="og:title" content="{t}"><meta property="og:description" content="{q}"><meta http-equiv="refresh" content="0;url={u}"></head><body><p><a href="{u}">{t}</a></p></body></html>\n')
stale=[]
recent={e['d'] for e in [e for e in eds if not e['w']][:20]}
for r in cur['radar']:
    if not any(e['id']==r['id'] and e['d'] in recent for e in ev) and first[r['id']]<min(recent): stale.append(r['title'])
print(f"Built {len(eds)} editions, board of {cur['date']} with {len(cur['radar'])} signals.")
print('Due for review, no mention in the last 20 editions:',', '.join(stale) or 'none')
