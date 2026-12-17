from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from os import getenv
from io import BytesIO
from PIL import Image
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect

base=Path(__file__).resolve().parents[1]/'mambrinsida'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(base)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/index.html'
rows=[{'id':'other','observer':'Perfil ficticio','t':'t0','p':1,'day':1,'hour':'18:00','note':'NO CACHEAR NOTA DE ENSAYO','b':[{'s':'alive','p':'off'}]*5,'version':1,'date':'2026-12-17T20:50:00Z'}]
errors=[]
calls=[]
phrase='Frase de campo 2026'
def route(r):
    u=urlparse(r.request.url)
    if not u.path.startswith('/rest/v1/rpc'):return r.abort()
    if u.path.endswith('/mam_reading_photo'):return r.fulfill(status=404,json={'code':'PGRST202'})
    d=r.request.post_data_json;op=d['op'];body=d['body'];calls.append(op)
    if op=='catalog':return r.fulfill(json={'admin':False,'studies':[{'id':'tesis','label':'Ensayo ficticio','repetitions':[2]}]})
    if op=='read':return r.fulfill(json={'t':[{'id':'t0','name':'Testigo'}],'r':rows,'rev':len(rows)+1,'profiles':['Perfil ficticio','Otra persona'],'startDate':'2026-12-17','connectedProfiles':[]})
    if op=='list':return r.fulfill(json={'busy':[]})
    if op=='release':return r.fulfill(json={'released':True})
    if op=='claim':return r.fulfill(json={'status':'claimed'})
    if op=='save':
        saved=dict(body['payload'],version=1);assert '_photo' not in saved;rows.append(saved);return r.fulfill(json=saved)
    return r.abort()
def login(page,old=False):
    if not old:page.goto(url+'?movil=1#equipo='+'a'*48)
    page.locator('#team-pin').fill('0000')
    if not old:page.locator('#remember-device').check()
    page.locator('#team-connect').click()
    page.locator('#study-options button').click()
    page.get_by_role('button',name='Repetición 2',exact=True).click()
    page.locator('#start-data').click()
    page.locator('[data-profile="Perfil ficticio"]').click()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce')
 ctx.set_default_timeout(10000)
 ctx.route('https://**/*',route)
 p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
 login(p)
 p.locator('#campo-prepare').click()
 p.locator('#campo-pass').fill(phrase)
 p.locator('#campo-submit').click()
 expect(p.locator('#msg')).to_contain_text('preparada por 72 horas',timeout=23000)
 assert p.evaluate("!!navigator.serviceWorker.controller")
 assert p.evaluate("""async()=>{const keys=await caches.keys();const c=await caches.open(keys.find(k=>k.startsWith('mambrincidex-shell-campo')));
 const responses=await c.matchAll();const texts=await Promise.all(responses.map(r=>r.text()));
 return !texts.some(t=>t.includes('NO CACHEAR NOTA DE ENSAYO')||t.includes('a'.repeat(48))) }""")
 raw=p.evaluate("localStorage.getItem('mambrincidex-copia-campo-v1')")
 assert all(secret not in raw for secret in [phrase,'Perfil ficticio','a'*48,'NO CACHEAR NOTA DE ENSAYO'])
 p.close()
 ctx.set_offline(True)
 p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
 page_response=p.goto(url+'?movil=1&reapertura=1')
 assert page_response.from_service_worker
 expect(p.locator('#campo-open')).to_be_visible()
 p.locator('#campo-open').click()
 p.locator('#campo-pass').fill('Frase incorrecta 27')
 p.locator('#campo-submit').click()
 expect(p.locator('#campo-feedback')).to_contain_text('no coincide')
 p.locator('#campo-pass').fill(phrase)
 p.locator('#campo-submit').click()
 expect(p.locator('#campo-banner')).to_be_visible()
 expect(p.locator('#active-name')).to_have_text('Perfil ficticio')
 expect(p.locator('#ledger')).to_be_disabled()
 p.locator('#hour').fill('18:00')
 p.locator('#next').click()
 p.locator('#treatments button').first.click()
 expect(p.locator('#pots button').nth(0)).to_be_disabled()
 p.locator('#pots button').nth(1).click()
 p.locator('[data-count-field=alive][data-count-value="0"]').click()
 p.locator('#obs-tools summary').click()
 p.locator('#obs-extra').fill('2')
 p.locator('#nota').fill('Hay dos insectos extra.')
 image=BytesIO();Image.new('RGB',(24,24),(127,185,47)).save(image,'PNG')
 p.locator('#obs-photo-file').set_input_files({'name':'foto.png','mimeType':'image/png','buffer':image.getvalue()})
 expect(p.locator('#obs-photo-status')).to_contain_text('Foto adjunta')
 p.locator('#save').click()
 p.wait_for_function("window.mambrinPendingForRound(1,'18:00').some(x=>x.pot===2)")
 assert len(rows)==1
 p.locator('#round-pending summary').click();p.locator('#drafts-entry').click()
 expect(p.locator('#drafts-list')).to_contain_text('2 insectos extra')
 expect(p.get_by_role('link',name='Descargar foto')).to_be_visible()
 p.locator('#drafts-close').click()
 # Reconnecting doesn't impersonate a fresh authorized session or upload anything.
 ctx.set_offline(False)
 expect(p.locator('#campo-status')).to_contain_text('acceso del equipo')
 assert len(rows)==1
 p.locator('#campo-online').click()
 login(p,True)
 p.wait_for_function("window.mambrinPendingForRound(1,'18:00').length===0")
 assert len(rows)==2 and rows[-1]['observer']=='Perfil ficticio' and rows[-1]['p']==2
 assert 'extras-v1' in rows[-1]['note']
 p.locator('#capture-finish').click();p.locator('#round-review-finish').click()
 p.locator('#start-table').click()
 p.locator('#ledger-cards').locator('article').filter(has_text='Maceta 2').get_by_role('button',name='Ver ficha').click()
 p.get_by_role('button',name='Ver foto de la lectura').click();expect(p.locator('.reading-photo')).to_be_visible()
 assert not errors,errors
 assert calls.count('save')==1
 print('OK: cierre y reapertura reales con red cortada, sin caché de notas o credenciales, y sincronización tras autorizar.')
 b.close();server.shutdown()
