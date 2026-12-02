#!/usr/bin/env python3
"""Local-only game host and documented WeRead gateway adapter. No credential persistence."""
import argparse, hashlib, http.cookies, json, os, secrets, ssl, threading, time, urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
BASE=Path(__file__).resolve().parent
GATEWAY='https://i.weread.qq.com/api/agent/gateway'
VERSION='1.0.6'
SESSIONS={}; LOCK=threading.Lock(); TTL=4*3600
class SyncError(Exception): pass

def gateway(key, api, **params):
    for attempt in range(3):
        try:
            return gateway_once(key, api, **params)
        except SyncError as error:
            if not getattr(error, "retryable", False) or attempt == 2:
                raise
            time.sleep(attempt + 1)

def gateway_once(key, api, **params):
    payload=json.dumps({'api_name':api,'skill_version':VERSION,**params}).encode()
    req=urllib.request.Request(GATEWAY,payload,{'Content-Type':'application/json','Authorization':'Bearer '+key},method='POST')
    context=ssl.create_default_context(cafile='/etc/ssl/cert.pem') if Path('/etc/ssl/cert.pem').exists() else ssl.create_default_context()
    try:
        with urllib.request.urlopen(req,context=context,timeout=30) as res:
            data=json.load(res)
    except urllib.error.HTTPError as e:
        if e.code in (401,403):raise SyncError('授权无效或已过期，请在官方页面重新获取 API Key。')
        if e.code==429:raise SyncError('微信读书请求较频繁，请稍后再同步。')
        error=SyncError(f'微信读书接口返回 HTTP {e.code}（{api}）。这不代表 API Key 无效，请稍后重试。')
        error.status=e.code
        error.retryable=e.code in (500,502,503,504)
        raise error
    except (OSError,ValueError):raise SyncError('暂时无法连接微信读书，请检查网络后重试。')
    if not isinstance(data,dict):raise SyncError('官方返回的数据格式无法识别，本次未覆盖本地收藏。')
    if data.get('errcode',0) not in (0,None):raise SyncError('微信读书未接受本次请求，请检查授权后重试。')
    # The documented gateway reports trimmed business fields. A data envelope is unwrapped only if present.
    return data['data'] if isinstance(data.get('data'),dict) else data

def shelf_entries(shelf):
    if not isinstance(shelf.get('books'),list) or not isinstance(shelf.get('albums',[]),list):
        raise SyncError('书架字段缺失，保留原有书架。')
    books=[]
    for b in shelf['books']:
        if isinstance(b,dict) and b.get('bookId') is not None:
            books.append({'key':'weread:'+str(b['bookId']),'sourceBookId':str(b['bookId']),'title':str(b.get('title') or '未命名书籍'),'author':str(b.get('author') or ''),'kind':'book','cover':str(b.get('cover') or ''),'readerLink':b.get('readerLink') or b.get('deepLink') or ''})
    for a in shelf.get('albums',[]):
        b=a.get('albumInfo',{})
        if b.get('albumId') is not None:
            books.append({'key':'weread:album:'+str(b['albumId']),'sourceBookId':str(b['albumId']),'title':str(b.get('name') or '未命名有声书'),'author':str(b.get('authorName') or ''),'kind':'album','cover':str(b.get('cover') or '')})
    if shelf.get('mp'):
        books.append({'key':'weread:articles','sourceBookId':'articles','title':'文章收藏','author':'','kind':'articles'})
    return list({b['key']:b for b in books}.values())

def sync_reader(key, call=gateway, progress=lambda *_:None):
    """Fetch shelf + notebook cursor pages, then user's highlights (never popular highlights)."""
    shelf=call(key,'/shelf/sync');books=shelf_entries(shelf)
    notebooks={};cursor=None;seen=set()
    for page in range(500):
        params={'count':100}
        if cursor is not None:params['lastSort']=cursor
        data=call(key,'/user/notebooks',**params)
        rows=data.get('books')
        if not isinstance(rows,list):raise SyncError('笔记列表字段缺失，本次没有覆盖本地数据。')
        for item in rows:
            if item.get('bookId') is not None:notebooks[str(item['bookId'])]=item
        progress('正在读取笔记目录',len(notebooks),None)
        if not data.get('hasMore'):break
        nxt=rows[-1].get('sort') if rows else None
        if nxt is None or str(nxt) in seen:raise SyncError('笔记分页游标没有推进，已停止以避免重复读取。')
        seen.add(str(nxt));cursor=nxt
    else:raise SyncError('笔记目录超过单次同步范围，原有数据已保留。')
    failed=[];quotes=[];byid={b['sourceBookId']:b for b in books if b['kind']=='book'}
    # A highlighted book need not still be on the shelf. Its highlights are available without inventing a shelf item.
    for i,(bookid,item) in enumerate(notebooks.items()):
        progress('正在同步你的高亮',i,len(notebooks))
        if item.get('noteCount')==0:continue
        try:
            data=call(key,'/book/bookmarklist',bookId=bookid)
        except SyncError as error:
            if getattr(error,'status',None)!=499:raise
            failed.append({'bookId':bookid,'title':str((item.get('book') or byid.get(bookid,{})).get('title') or bookid),'status':499})
            continue
        if not isinstance(data.get('updated'),list):raise SyncError('单本书高亮字段缺失，本次没有覆盖本地数据。')
        chapters={str(c.get('chapterUid')):str(c.get('title') or '') for c in data.get('chapters',[])}
        b=item.get('book') or data.get('book') or byid.get(bookid,{})
        for h in data['updated']:
            if h.get('type') is not None and str(h['type'])!='1':continue
            text=h.get('markText')
            if not isinstance(text,str) or not text.strip():continue
            hid=str(h.get('bookmarkId') or hashlib.sha256((bookid+'\0'+text+'\0'+str(h.get('range',''))).encode()).hexdigest())
            quotes.append({'id':'weread:'+bookid+':'+hid,'content':text,'bookTitle':str(b.get('title') or ''),'author':str(b.get('author') or ''),'source':'weread','sourceBookId':bookid,'sourceHighlightId':hid,'chapter':chapters.get(str(h.get('chapterUid')),''),'highlightedAt':h.get('createTime'),'range':h.get('range'),'attributionStatus':'platform_imported'})
    quotes=list({q['id']:q for q in quotes}.values())
    return {'books':books,'quotes':quotes,'failedBooks':failed,'partial':bool(failed),'syncedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'shelfCounts':{'books':len(shelf['books']),'albums':len(shelf.get('albums',[])),'articles':int(bool(shelf.get('mp')))}}

def job(session):
    try:
        def report(text,n,total):
            with LOCK:session['job'].update(message=text,done=n,total=total)
        result=sync_reader(session['key'],progress=report)
        with LOCK:session['job'].update(state='done',result=result,message='同步完成')
    except Exception as e:
        # Never serialize arbitrary upstream errors, tokens, headers, or traceback to the client.
        msg=str(e) if isinstance(e,SyncError) else '同步暂时未完成，已有书架和高亮已保留。'
        with LOCK:session['job'].update(state='error',message=msg)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**k):super().__init__(*a,directory=str(BASE),**k)
    def log_message(self,fmt,*args):pass
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');super().end_headers()
    def guard(self,mutation=False):
        expected=f'127.0.0.1:{self.server.server_port}'
        if self.headers.get('Host')!=expected:return False
        if mutation and (self.headers.get('Origin')!='http://'+expected or self.headers.get('X-Library-Request')!='1'):return False
        return True
    def reply(self,value,status=200,cookie=None):
        payload=json.dumps(value,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store')
        if cookie:self.send_header('Set-Cookie',cookie)
        self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
    def session(self):
        cookie=http.cookies.SimpleCookie()
        try:cookie.load(self.headers.get('Cookie',''))
        except http.cookies.CookieError:return None
        sid=cookie.get('library_session');sid=sid.value if sid else ''
        with LOCK:
            # Cleanup expired sessions, including credential material, on every lookup.
            for k,s in list(SESSIONS.items()):
                if time.time()-s['created']>TTL:SESSIONS.pop(k,None)
            return SESSIONS.get(sid)
    def do_GET(self):
        if not self.guard():return self.reply({'error':'只允许从本机游戏地址访问。'},403)
        if self.path=='/api/reader/status':
            s=self.session();return self.reply({'connected':bool(s),'profileId':s['profileId'] if s else None,'officialUrl':'https://weread.qq.com/r/weread-skills'})
        if self.path=='/api/reader/sync':
            s=self.session()
            if not s:return self.reply({'error':'请先连接微信读书。'},401)
            return self.reply(s.get('job') or {'state':'idle'})
        # Only serve intentional frontend assets, not Python source, docs, or local credentials.
        if self.path.split('?')[0] not in ('/','/index.html','/game.js','/story.js','/reader.js','/counter-view.js','/avatar.js','/guests.js','/book-appearance.js','/manifest.webmanifest','/assets/app-icon.svg','/manifest.webmanifest','/assets/app-icon.svg','/hospitality.js','/expansion.js','/assets/library-bar-front.png','/assets/library-bar-front-v2.png','/assets/library-owner.png','/favicon.ico'):return self.reply({'error':'不存在'},404)
        if self.path=='/favicon.ico':self.send_response(204);self.end_headers();return
        super().do_GET()
    def do_POST(self):
        if not self.guard(True):return self.reply({'error':'请求来源不匹配。'},403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=8192:raise ValueError()
            body=json.loads(self.rfile.read(n))
            if not isinstance(body,dict):raise ValueError()
        except (ValueError,TypeError):return self.reply({'error':'请求格式不正确。'},400)
        if self.path=='/api/reader/connect':
            key=body.get('key','')
            if not isinstance(key,str) or not key.startswith('wrk-') or not 12<=len(key)<=1024:return self.reply({'error':'请填写官方页面提供的 API Key。'},400)
            try:shelf_entries(gateway(key,'/shelf/sync'))
            except SyncError as e:return self.reply({'error':str(e)},400)
            sid=secrets.token_urlsafe(32);profile=hashlib.sha256(key.encode()).hexdigest()[:24]
            old=self.session()
            with LOCK:
                # Replacing a connection discards the prior session's key.
                if old:
                    for k,v in list(SESSIONS.items()):
                        if v is old:SESSIONS.pop(k,None)
                SESSIONS[sid]={'key':key,'profileId':profile,'created':time.time(),'job':None}
            return self.reply({'connected':True,'profileId':profile},cookie=f'library_session={sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age={TTL}')
        s=self.session()
        if not s:return self.reply({'error':'连接已过期，请重新授权。'},401)
        if self.path=='/api/reader/sync':
            with LOCK:
                if s.get('job',{} ) and s['job'].get('state')=='running':return self.reply({'state':'running'})
                s['job']={'state':'running','message':'正在连接微信读书','done':0,'total':None}
            threading.Thread(target=job,args=(s,),daemon=True).start();return self.reply({'state':'running'})
        if self.path=='/api/reader/disconnect':
            with LOCK:
                for k,v in list(SESSIONS.items()):
                    if v is s:SESSIONS.pop(k,None)
                s['key']=''
            return self.reply({'connected':False},cookie='library_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
        self.reply({'error':'不存在'},404)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=5173);args=parser.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    print(f'图书馆酒吧：http://127.0.0.1:{args.port} （Key只保留在内存，关闭服务即断开）',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:SESSIONS.clear();server.server_close()
