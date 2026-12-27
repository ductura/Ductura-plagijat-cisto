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

def read(path,body):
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
        else:self.reply(404,{})
    def do_POST(self):
        upload=self.path in ('/v1/upload','/v1/check')
        token=os.environ['UPLOAD_SHA' if upload else 'READ_SHA']
        digest=hashlib.sha256(self.headers.get('Authorization','').encode()).hexdigest()
        allowed=hmac.compare_digest(digest,token)
        if self.path in ('/v1/count','/v1/changes','/v1/search','/v1/article'):
            secondary=os.getenv('READ_SHA_2')
            if secondary:
                allowed |= hmac.compare_digest(digest,secondary)
        if not allowed:
            return self.reply(401,{})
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
