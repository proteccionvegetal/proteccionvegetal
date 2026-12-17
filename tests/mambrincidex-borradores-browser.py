from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from os import getenv
from urllib.parse import urlparse
base=Path(__file__).resolve().parents[1]/'mambrinsida'
errors=[]
offline=False
rows=[]
claimed=0
saves=0
ts={'id':'t0','name':'Testigo'}
def route(r):
 global saves,claimed
 u=urlparse(r.request.url)
 if u.hostname=='fixture.local':
  f=base/Path(u.path).name
  if f.is_file():return r.fulfill(path=f)
  return r.fulfill(status=404)
 if not u.path.startswith('/rest/v1/rpc/'):return r.abort()
 if offline:return r.abort('internetdisconnected')
 data=r.request.post_data_json
 op=data['op'];b=data['body']
 if op=='catalog': return r.fulfill(json={'admin':False,'studies':[{'id':'tesis','label':'Ensayo','repetitions':[2]}]})
 if op=='read':return r.fulfill(json={'t':[ts],'r':rows,'rev':len(rows)+1,'profiles':['Prueba 1','Prueba 2']})
 if op=='list':return r.fulfill(json={'busy':[]})
 if op=='release':return r.fulfill(json={'released':True})
 if op=='claim':
  exists=any(all(x[k]==b[k] for k in ('day','hour','t','p')) for x in rows)
  claimed+=1
  return r.fulfill(json={'status':'saved' if exists else 'claimed'})
 if op=='save':
  saved=dict(b['payload'],version=1)
  saves+=1;rows.append(saved)
  return r.fulfill(json=saved)
 errors.append(data);return r.abort()
def start(page):
 page.goto('https://fixture.local/index.html?movil=1#equipo='+'a'*48)
 page.locator('#team-pin').fill('0000')
 page.locator('#team-connect').click()
 page.locator('#study-options button').click()
 page.get_by_role('button',name='Repetición 2',exact=True).click()
 page.locator('#start-data').click()
 page.locator('[data-profile="Prueba 1"]').click()
def capture(page,p):
 page.locator('#hour').fill('18:00')
 page.locator('#next').click()
 page.get_by_role('button',name='1. Testigo',exact=True).click()
 page.get_by_role('button',name=f'Maceta {p}',exact=True).click()
 page.locator('[data-count-field=alive][data-count-value="4"]').click()
 page.locator('[data-count-field=on][data-count-value="2"]').click()
 page.locator('[data-count-field=missing][data-count-value="1"]').click()
 page.locator('#save').click()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce')
 ctx.set_default_timeout(5000);ctx.route('**/*',route)
 page=ctx.new_page(); page.on('pageerror',lambda e:errors.append(str(e)))
 start(page)
 offline=True;page.evaluate("dispatchEvent(new Event('offline'))")
 capture(page,1)
 expect(page.locator('#capture-context-text')).to_contain_text('Maceta 2')
 assert saves==0
 page.locator('#round-pending summary').click()
 page.locator('#drafts-entry').click()
 expect(page.locator('#drafts-list')).to_contain_text('4 vivos (2 en planta)')
 assert page.evaluate("window.mambrinPendingForRound(1,'18:00').length")==1
 page.locator('#drafts-close').click()
 # Another device has already captured the first pot.
 rows.append({'id':'other','observer':'Prueba 2','t':'t0','p':1,'day':1,'hour':'18:00','b':[{'s':'alive','p':'off'}]*5,'version':1,'date':'2026-12-17T20:50:00Z'})
 offline=False;page.evaluate("dispatchEvent(new Event('online'))")
 page.wait_for_function("window.mambrinPendingForRound(1,'18:00').some(x=>x.state==='conflict')")
 assert saves==0
 # Offline draft for pot 2 survives reopening the authorized page.
 offline=True;page.evaluate("dispatchEvent(new Event('offline'))")
 page.locator('[data-count-field=alive][data-count-value="0"]').click()
 page.locator('#save').click()
 page.wait_for_function("window.mambrinPendingForRound(1,'18:00').some(x=>x.pot===2)")
 offline=False;page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));start(page)
 page.wait_for_function("window.mambrinPendingForRound(1,'18:00').some(x=>x.pot===2)")
 page.wait_for_function("window.mambrinPendingForRound(1,'18:00').every(x=>x.pot!==2)", timeout=25000)
 assert [(r['p'],r['id']) for r in rows][0]==(1,'other')
 assert saves==1 and len(rows)==2 and rows[1]['p']==2
 page.locator('#hour').fill('18:00')
 page.locator('#capture-finish').click()
 expect(page.locator('#round-review')).to_be_visible()
 expect(page.locator('#round-review-counts')).to_contain_text('2 de 5 guardadas · 0 por sincronizar · 3 sin cargar')
 expect(page.locator('#round-review-counts')).to_contain_text('1 conflicto')
 page.locator('#round-review-back').click()
 expect(page.locator('#entry')).to_be_visible()
 assert not errors,errors
 print('OK: uso móvil, corte, avance, persistencia, reconexión y conflicto sin sobrescribir.')
