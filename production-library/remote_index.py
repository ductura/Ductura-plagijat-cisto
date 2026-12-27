"""Private, read-only inverted index in Neon Storage. Index queries never leave Render."""
import concurrent.futures as cf,functools,hashlib,html,json,re,struct,unicodedata,zlib
from urllib.parse import quote,urlsplit
from storage import get
ROOT='web-v1/index/'
POOL=cf.ThreadPoolExecutor(max_workers=10)

@functools.lru_cache(maxsize=6)
def header(name):
 data=get(ROOT+name)
 if name.endswith('.z'):return zlib.decompress(data)
 if name.endswith('.json'):return json.loads(data)
 return data

def bucket(word):
 h=2166136261
 for b in word.encode():h=((h^b)*16777619)&0xffffffff
 return h&1048575

def tokens(text):
 text=''.join(c for c in unicodedata.normalize('NFD',text.lower()) if unicodedata.category(c)!='Mn')
 return re.findall(r'[^\W_]+',text)

def part(prefix,start,end):
 parts=[]
 while start<end:
  n,lo=divmod(start,24000000);hi=min(24000000,end-n*24000000)
  parts.append(get(ROOT+prefix+str(n)+'.bin',lo,hi-1))
  start=n*24000000+hi
 return b''.join(parts)

def numbers(raw):
 x=n=shift=0
 for b in raw:
  n|=(b&127)<<shift
  if b&128:shift+=7
  else:
   x+=n;yield x;n=shift=0

def match_ids(words):
 head=header('head.bin')
 bounds=[struct.unpack_from('<II',head,4*bucket(t)) for t in set(words)]
 bounds.sort(key=lambda t:t[1]-t[0])
 if not bounds or bounds[0][0]==bounds[0][1]:return []
 tasks=[POOL.submit(part,'p',a,b) for a,b in bounds[:6] if b-a<400000 or (a,b)==bounds[0]]
 first=tasks[0].result()
 ids=set(numbers(first))
 for task in tasks[1:]:ids.intersection_update(numbers(task.result()))
 return sorted(ids)[:16]

def by_hash(h):
 if not re.fullmatch('[a-f0-9]{64}',h):return []
 raw=bytes.fromhex(h);k=int(h[:3],16)
 left,right=struct.unpack_from('<II',header('hashdir.bin'),k*4)
 if left==right:return []
 data=get(ROOT+'hash.bin',left*36,right*36-1)
 return [struct.unpack_from('<I',data,i+32)[0] for i in range(0,len(data),36) if data[i:i+32]==raw]

@functools.lru_cache(maxsize=32)
def load_row(idx):
 x,size=struct.unpack_from('<II',header('offsets.z'),8*idx)
 if not size:return
 off=x&33554431
 raw=get(ROOT+'d%d.bin'%(x>>25),off,off+size-1)
 row=json.loads(zlib.decompress(raw))
 if hashlib.sha256(row['body'].encode()).hexdigest()!=row['hash']:raise ValueError('integrity')
 return row

def proof(a,q):
 loc=header('evidence.json').get(a['hash'])
 needle=' '.join(q.split())
 if not loc:return
 off,n=loc
 info=json.loads(zlib.decompress(part('e',off,off+n)))
 if 'pages' in info:
  a.update(pdf_url=info['pdf_url'],pdf_sha256=info['pdf_sha256'])
  pages=[i for i,p in enumerate(info['pages'],1) if needle in ' '.join(p.split())]
  if len(pages)==1 and len(needle.split())>=5:
   a['match']['pdf_page']=pages[0];a['url']=info['pdf_url']+'#page='+str(pages[0])
 else:
  a.update(html_sha256=info['html_sha256'],capture=info['capture'],html_match=needle in ' '.join(info['body'].split()))

@functools.lru_cache(maxsize=1)
def supplement():
 rows=json.loads(header('supplement.z'))
 return [r for r in rows if hashlib.sha256(r['body'].encode()).hexdigest()==r['hash']]

def query(payload):
 h=payload.get('hash');q=payload.get('q','').strip()
 words=list(dict.fromkeys(tokens(q)))[:14]
 if not h and not words:return []
 offsets=POOL.submit(header,'offsets.z')
 ids=by_hash(h) if h else match_ids(words)
 try:
  extra=[r for r in supplement() if r['hash']==h or (not h and (q in r['body'] or set(words).issubset(tokens(r['title']+' '+r['body']))))]
 except Exception:extra=[]
 if not ids and not extra:return []
 offsets.result()
 hits=[]
 for original in extra+list(POOL.map(load_row,ids)):
  if not original:continue
  a=original.copy();b=a.pop('body');a.update(archive='neon-storage-v1',archived_text=True,source_url=a['url'])
  if h:
   if h!=a['hash']:continue
   a['body']=b
   if 'span' not in payload:return [a]
   i,j=payload['span']
   if not 0<=i<j<=len(b) or j-i>240:return []
   q=b[i:j]
  else:i=b.find(q);j=i+len(q)
  if i>=0:
   a['match']=dict(start=i,end=j,quote=q,unit='unicode-codepoint')
   if len(q.split())>=3:
    if '#' not in a['url'] and not urlsplit(a['url']).path.lower().endswith('.pdf'):
     a['url']+='#:~:text='+quote(q,safe='').replace('-','%2D')
    try:
     proof(a,q)
     if h and not a.get('html_sha256'):recent(a,q)
    except Exception as exc:print('proof',type(exc).__name__,flush=True)
  elif not set(words).issubset(tokens(a['title']+' '+b+' '+str(a['authors']))):continue
  at=max(0,i-100);a['excerpt']=b[at:at+420];hits.append(a)
 hits.sort(key=lambda a:('match' not in a,a['lang']!='hr',q.lower() not in a['title'].lower(),len(a['title'])))
 return hits[:10]

def recent(a,q):
 if 'wikipedia.org/' not in a['source_url'] or a['lang']!='hr':return
 import auto_web
 from html.parser import HTMLParser
 row=auto_web.lookup(get,a['hash'])
 if not row:return
 meta,raw=row
 class Plain(HTMLParser):
  def __init__(self):
   super().__init__();self.words=[];self.skip=0
  def handle_starttag(self,k,attrs):
   if k in ('script','style','template','noscript'):self.skip+=1
  def handle_endtag(self,k):
   if k in ('script','style','template','noscript'):self.skip=max(0,self.skip-1)
  def handle_data(self,v):
   if not self.skip:self.words.append(v)
 p=Plain();p.feed(raw.decode());p.close()
 a.update(html_sha256=meta['original_sha256'],capture=meta.get('capture') or meta.get('downloaded_utc'),
          html_match=' '.join(q.split()) in ' '.join(' '.join(p.words).split()))
