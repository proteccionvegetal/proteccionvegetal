from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from os import getenv
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright,expect

base=Path(__file__).resolve().parents[1]/'mambrinsida'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(base)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/simulacion-v2.html?movil=1&sin-intro'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce')
    ctx.route('https://**/*',lambda r:r.abort())
    errors=[]
    p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url)
    p.locator('#sim-offline').click()
    expect(p.locator('#msg')).to_contain_text('Simulador preparado',timeout=23000)
    p.close()
    ctx.set_offline(True)
    p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
    assert p.goto(url+'&reabierto=1').from_service_worker
    expect(p.locator('#start')).to_be_visible()
    p.locator('#sim-empty').click()
    p.locator('#start-data').click()
    p.locator('[data-profile="Integrante de prueba 01"]').click()
    p.locator('#round-calendar-open').click()
    expect(p.locator('#round-calendar-list [data-round-status="empty"]')).to_have_count(13)
    p.locator('#round-calendar-close').click()
    def enter(h):
        p.locator('#sim-hours').get_by_role('button',name=h,exact=True).click()
        p.locator('#next').click()
        p.locator('#treatments button').first.click()
        p.locator('#pots button').first.click()
    def pick(name,n):p.locator(f'[data-count-field={name}][data-count-value="{n}"]').click()
    enter('18:00');pick('alive',2);pick('on',2)
    p.locator('#save').click()
    p.locator('#s0').click()
    enter('20:00');pick('alive',4);pick('on',2);pick('missing',1)
    expect(p.locator('#obs-warning')).to_contain_text('antes había 3 muertos confirmados')
    p.locator('#obs-tools summary').click()
    p.locator('#obs-extra').fill('2');p.locator('#nota').fill('En la hoja se vieron dos más.')
    image=BytesIO();Image.new('RGB',(24,24),(123,178,35)).save(image,'PNG')
    p.locator('#obs-photo-file').set_input_files({'name':'campo.png','mimeType':'image/png','buffer':image.getvalue()})
    expect(p.locator('#obs-photo-status')).to_contain_text('Foto adjunta')
    p.locator('#save').click()
    expect(p.locator('#capture-context-text')).to_contain_text('Maceta 2')
    p.locator('#pot-release').click()
    p.locator('#capture-finish').click()
    p.locator('#round-review-finish').click()
    p.locator('#start-table').click();p.locator('#round-filter').select_option('D1@20:00')
    p.locator('#ledger-cards').get_by_role('button',name='Ver ficha',exact=True).first.click()
    expect(p.locator('#reading-body')).to_contain_text('2 insectos extra (fuera del conteo del ensayo)')
    expect(p.locator('#reading-body')).to_contain_text('En la hoja se vieron dos más.')
    p.get_by_role('button',name='Ver foto de la lectura').click()
    expect(p.locator('.reading-photo')).to_be_visible()
    assert p.locator('.reading-photo').evaluate('(x)=>x.naturalWidth')>0
    assert not errors,errors
    print('OK: reapertura del simulador sin red, 13 rondas, aviso, extras y foto guardada localmente.')
    b.close();server.shutdown()
