"""Private research library on Render. No public document routes."""
import os, json, time, io, re, hmac, hashlib, unicodedata, logging
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler, HTTPServer
from pypdf import PdfReader
import psycopg
from psycopg.rows import dict_row
HR='Hrčak - Portal hrvatskih znanstvenih i stručnih časopisa'
HOSTS=set('repozitorij.ijf.hr repozitorij.iarh.hr repo.imin.hr repozitorij.eizg.hr repozitorij.irmo.hr repozitorij.hgi-cgs.hr repozitorij.poljinos.hr repozitorij.pilar.hr repozitorij.ifzg.hr repozitorij.iztzg.hr podest.ipu.hr repozitorij.hazu.hr repozitorij.idi.hr repozitorij.isp.hr repozitorij.ihj.hr'.split())
CC=re.compile(r'https://creativecommons\.org/(?:licenses/by(?:-sa)?/(?:[1-4]\.0|2\.5)|publicdomain/zero/1\.0)/')
class Review(Exception):pass

def norm(s):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s.casefold().replace('đ','d')))

def validate(r,data):
    if not isinstance(r,dict) or not all(isinstance(r.get(k),str) for k in ('naslov','autori','licenca','pdf','poveznica','doi','sha256','jezik','izvor')):raise Review('metapodaci')
    if hashlib.sha256(data).hexdigest()!=r['sha256'] or not data.startswith(b'%PDF-') or b'%%EOF' not in data[-4096:]:raise Review('datoteka')
    if not CC.fullmatch(r['licenca']) or not r['autori'].strip() or len(norm(r['naslov']))<8:raise Review('licenca ili opis')
    if re.search(r'\b(retracted|withdrawn|erratum|dissertation|thesis|diplomski rad|završni rad)\b',r['naslov'],re.I):raise Review('vrsta')
    doi=r['doi'].lower()
    if doi and not re.fullmatch(r'10\.\d{4,9}/[-._;()/:a-z0-9+]{1,240}',doi):raise Review('doi')
    url=r['poveznica']
    if r['izvor']=='Hrčak' and doi and re.fullmatch(r'https://hrcak\.srce\.hr/[0-9]+',url) and re.fullmatch(r'https://hrcak\.srce\.hr/file/[0-9]+',r['pdf']):
        return HR,doi
    host=urlsplit(url).netloc
    if r['izvor']=='Dabar' and host in HOSTS and re.fullmatch('https://'+re.escape(host)+r'/object/[a-zA-Z0-9_.-]+:[0-9]+',url) and r['pdf']==url+'/FILE0':
        return 'Dabar/'+host,doi or url.split('/')[-1]
    raise Review('izvor')

logging.getLogger('pypdf').setLevel(logging.ERROR)
def connect():
    return psycopg.connect(os.environ['DATABASE_URL'],connect_timeout=12,row_factory=dict_row,prepare_threshold=None)
def extract(r,data):
    try:
        reader=PdfReader(io.BytesIO(data))
        if reader.is_encrypted or len(reader.pages)>250:raise Review('PDF')
        pages=[]
        for page in reader.pages:
            pages.append(page.extract_text() or '')
            if sum(map(len,pages))>1500000:raise Review('duzina')
        text='\n'.join(pages).strip()
    except Exception:raise Review('PDF')
    if len(text)<2000 or norm(r['naslov'])[:44] not in norm(text[:11000]):raise Review('naslov ili sken')
    if r['doi'] and norm(r['doi']) not in norm(text):raise Review('DOI')
    if not r['doi'] and not any(norm(part) in norm(text[:11000]) for part in re.findall(r'[^\W\d_]{4,}',r['autori'].split(';')[0]) if norm(part)):raise Review('autor')
    if re.search(r'creativecommons\.org/licenses/by-(?:nc|nd)|CC\s*BY[- ](?:NC|ND)|retracted article|withdrawn article',text[:3500]+' '+text[-1800:],re.I):raise Review('prava')
    return re.sub(r'\S+@\S+','',text).replace('\x00','')
def ingest(payload):
    header,data=payload.split(b'\n',1)
    if len(header)>65535 or len(data)>60000000:raise ValueError()
    r=json.loads(header)
    repo,key=validate(r,data)
    if not re.fullmatch('[a-z]{2,3}',r['jezik']):raise Review('jezik')
    doi=r['doi'].lower() or None
    with connect() as db:
        row=db.execute('SELECT hash FROM library.articles WHERE doi=%s OR url=%s LIMIT 1',(doi,r['poveznica'])).fetchone()
        if row:return 'duplicate',r['sha256'],row['hash']
    body=extract(r,data)
    digest=hashlib.sha256(body.encode()).hexdigest()
    with connect() as db:
        row=db.execute('INSERT INTO library.articles(hash,doi,source,title,authors,lang,url,license,body) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING RETURNING hash',
          (digest,doi,repo,r['naslov'],r['autori']+' · '+repo+' · izdvojeni tekst PDF-a',r['jezik'],r['poveznica'],r['licenca'],body)).fetchone()
        if row:return 'saved',r['sha256'],digest
        existing=db.execute('SELECT hash FROM library.articles WHERE hash=%s OR doi=%s LIMIT 1',(digest,doi)).fetchone()
        return 'duplicate',r['sha256'],existing['hash']

def read_neon(path,body):
    q=json.loads(body)
    with connect() as db:
        db.execute("SET LOCAL statement_timeout='8000ms'")
        if path=='/v1/count':
            return db.execute('select count(*) as count from library.articles').fetchone()
        if path=='/v1/changes':
            return db.execute("""SELECT hash,doi,source,title,authors,lang,url,license,body,imported_at::text AS stamp FROM library.articles
                WHERE (imported_at,hash)>(%s::timestamptz,%s) AND (source LIKE 'Dabar/%%' OR source LIKE 'Hrčak%%')
                ORDER BY imported_at,hash LIMIT 20""",(q.get('stamp','1970-01-01'),q.get('hash',''))).fetchall()
        if path=='/v1/search':
            query=q['q'].strip()
            if not 3<=len(query)<=240:raise ValueError()
            return db.execute("""SELECT hash,doi,source,title,authors,lang,url,license,substr(body,1,400) as excerpt
                FROM library.articles WHERE doi=lower(%s) OR to_tsvector('simple',title||' '||body) @@ plainto_tsquery('simple',%s)
                ORDER BY (doi=lower(%s)) DESC NULLS LAST, (lang='hr') DESC, hash LIMIT 12""",(query,query,query)).fetchall()
        if path=='/v1/article':
            return db.execute('SELECT hash,doi,source,title,authors,lang,url,license,body FROM library.articles WHERE hash=%s',(q['hash'],)).fetchone()
        raise ValueError()

# Private supplemental search. The existing bearer routes and their scopes stay unchanged.
import concurrent.futures, threading
import remote_index, auto_web, storage
large_index=remote_index.query

def archive_run():
    try:
        state=auto_web.run(storage.get,storage.put)
        print('archive',state.get('status'),state.get('saved'),flush=True)
    except Exception as exc:
        print('archive failure',type(exc).__name__,flush=True)

pool=concurrent.futures.ThreadPoolExecutor(max_workers=3)
def read(path,body):
    if path not in ('/v1/article','/v1/search'):return read_neon(path,body)
    obj=json.loads(body)
    if path=='/v1/article':
        row=read_neon(path,body)
        if row:return row
        h=obj['hash']
        if not re.fullmatch('[0-9a-f]{64}',h):raise ValueError()
        try:
            rows=large_index({'hash':h})
            if rows and rows[0]['hash']==h and hashlib.sha256(rows[0]['body'].encode()).hexdigest()==h:return rows[0]
        except Exception:pass
        return None
    q=obj['q'].strip()
    if not 3<=len(q)<=240:raise ValueError()
    job=pool.submit(large_index,{'q':q})
    try:primary=read_neon(path,body)
    except Exception:primary=None
    try:secondary=job.result(timeout=7.5)
    except Exception:secondary=None
    if primary is None and secondary is None:raise RuntimeError('No index available')
    selected=[]; hashes=set(); urls=set(); dois=set()
    a,b=primary or [],secondary or []
    for row in [r for r in b if r.get('match')]+a[:5]+b+a[5:]:
        u=row['url'].split('#')[0];d=(row.get('doi') or '').lower()
        if not u.startswith('https://') or u in urls or row['hash'] in hashes or (d and d in dois):continue
        selected.append(row);urls.add(u);hashes.add(row['hash'])
        if d:dois.add(d)
        if len(selected)>=12:break
    for row in selected:evidence_link(row)
    return selected

from html import escape
def sign_span(value):
    return hmac.new(os.environ['READ_SHA'].encode(),b'evidence-v1/'+value.encode(),hashlib.sha256).hexdigest()

def evidence_link(row):
    m=row.get('match')
    if not m or len(m['quote'].split())<3:return
    ticket='%s.%d.%d.%d'%(row['hash'],m['start'],m['end'],int(time.time())+86400)
    row['original_url']=row['url']
    row['url']='https://ductura-library-26358956.onrender.com/v1/evidence?ticket='+ticket+'.'+sign_span(ticket)

def view_span(ticket):
    if not re.fullmatch(r'[0-9a-f]{64}(?:\.[0-9]{1,10}){3}\.[0-9a-f]{64}',ticket):return 404,'Nevažeća poveznica.'
    value,sig=ticket.rsplit('.',1)
    if not hmac.compare_digest(sign_span(value),sig):return 404,'Nevažeća poveznica.'
    digest,start,end,until=value.split('.')
    if int(until)<=time.time():return 410,'Poveznica je istekla. Ponovite pretragu u knjižnici.'
    i,j=int(start),int(end)
    rows=large_index(dict(hash=digest,span=[i,j]))
    if not rows:return 503,'Arhiva je privremeno nedostupna. Pokušajte ponovno.'
    a=rows[0];b=a['body']
    if not 0<=i<j<=len(b) or j-i>240 or hashlib.sha256(b.encode()).hexdigest()!=digest:return 409,'Tekst nije potvrđen.'
    u=a['url']
    if urlsplit(u).scheme!='https' or not urlsplit(u).hostname:return 409,'Izvor nije potvrđen.'
    e=lambda v:escape(str(v or ''))
    page=a.get('match',{}).get('pdf_page')
    label='Otvori izvor'
    proof='Podudaranje u arhiviranom tekstu. Sadržaj vanjske stranice može se promijeniti.'
    if page:
        proof=f'Odlomak je potvrđen na stranici {int(page)} arhiviranog PDF-a uz izjednačene razmake.'
        label=f'Otvori PDF na stranici {int(page)}'
    elif a.get('html_match'):
        proof='Odlomak je potvrđen i u tekstu arhiviranog HTML-a uz izjednačene razmake. Snimljeno '+e(a.get('capture'))
    archive=a.get('pdf_sha256') or a.get('html_sha256')
    snap=str(a.get('snapshot',''))
    stamp=(' · Snimka '+e(snap)) if re.fullmatch('[0-9]{8}|[0-9]{4}-[0-9]{2}-[0-9]{2}',snap) else ''
    return 200,f"""<!doctype html><html lang="hr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Odlomak iz izvora | Ductura</title>
<style>body{{margin:6vh auto;padding:0 6%;max-width:740px;font:17px/1.55 system-ui;color:#16293c;overflow-wrap:anywhere}}section{{font:1.28em/1.65 Georgia,serif;white-space:pre-wrap;border-left:4px solid #197469;padding:12px 24px;margin:26px 0;background:#f6faf8}}mark{{background:#ffdf78;color:#151c27}}h1{{line-height:1.2;font-size:1.6em}}small,details{{color:#465764;font-size:14px}}a{{color:#065f59}}strong{{color:#126657}}</style>
<strong>DUCTURA · Izvor podudaranja</strong><h1>{e(a['title'])}</h1>
<small>{e(a.get('authors'))} · {e(a.get('license'))}{stamp}</small>
<section>{'…' if i>280 else ''}{e(b[max(0,i-280):i])}<mark>{e(b[i:j])}</mark>{e(b[j:j+280])}{'…' if j+280<len(b) else ''}</section>
<p>{proof}</p><p><a rel="noreferrer noopener" href="{e(u)}">{label} ↗</a></p>
<details><summary>Podaci za provjeru</summary><p>{e(a.get('source_url'))}</p>Raspon znakova [{i}, {j}) · SHA-256 teksta <code>{digest}</code><p>{'SHA-256 izvornika '+e(archive) if archive else ''}</p></details>
<p><small>Podudaranje samo po sebi ne dokazuje plagijat. Provjerite kontekst i navođenje izvora.</small></p></html>"""

class Service(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def setup(self):
        super().setup()
        self.connection.settimeout(45)
    def reply(self,status,data):
        raw=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','private, no-store')
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        if self.path=='/healthz':self.reply(200,{'ok':True})
        elif self.path.startswith('/v1/evidence?ticket='):
            try:status,page=view_span(self.path.partition('=')[2])
            except Exception:status,page=503,'Arhiva je privremeno nedostupna.'
            raw=page.encode()
            self.send_response(status)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
            self.send_header('X-Robots-Tag','noindex, nofollow, noarchive')
            self.send_header('Cache-Control','private, no-store')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('Content-Length',str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
        else:self.reply(404,{})
    def do_POST(self):
        if self.path=='/internal/archive':
            secret=os.getenv('KD_ARCHIVE_RUN')
            if not secret or not hmac.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+secret).encode()):return self.reply(401,{})
            if auto_web.LOCK.locked():return self.reply(202,{'status':'busy'})
            threading.Thread(target=archive_run,daemon=True).start()
            return self.reply(202,{'status':'accepted'})
        upload=self.path in ('/v1/upload','/v1/check')
        token=os.environ['UPLOAD_SHA' if upload else 'READ_SHA']
        digest=hashlib.sha256(self.headers.get('Authorization','').encode()).hexdigest()
        allowed=hmac.compare_digest(digest,token)
        if self.path in ('/v1/count','/v1/changes','/v1/search','/v1/article','/v1/archive-status'):
            secondary=os.getenv('READ_SHA_2')
            if secondary:
                allowed |= hmac.compare_digest(digest,secondary)
        if not allowed:
            return self.reply(401,{})
        if self.path=='/v1/archive-status':
            try:
                state=json.loads(storage.get(auto_web.STATE))
                return self.reply(200,dict(index_records=1008708,base_pdf=3996,base_html=1412,
                    originals=5408+state['saved'],target=100000,archive=state))
            except Exception:
                return self.reply(503,{'status':'storage_unavailable'})
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 1<=n<=(60065536 if upload else 2048):return self.reply(413,{})
            raw=self.rfile.read(n)
            if self.path=='/v1/check':
                with connect() as db:db.execute('SELECT hash FROM library.articles LIMIT 1')
                return self.reply(200,['LIBRARY','ready'])
            if upload:
                try:result=['LIBRARY',*ingest(raw)]
                except Review as e:result=['LIBRARY','review',hashlib.sha256(raw.partition(b'\n')[2]).hexdigest(),str(e)]
            else:result=read(self.path,raw)
            self.reply(200,result)
        except (ValueError,TypeError,KeyError,AttributeError):self.reply(400,{})
        except Exception as e:
            print(type(e).__name__,flush=True)
            self.reply(503,{})
if __name__=='__main__':
    HTTPServer(('0.0.0.0',int(os.getenv('PORT','10000'))),Service).serve_forever()
