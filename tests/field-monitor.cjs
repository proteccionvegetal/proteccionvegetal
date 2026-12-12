const {chromium}=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert=require('node:assert/strict');
const stats=require('../dalbutrack/field-stats');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{
 for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile});
  page.setDefaultTimeout(7000);page.on('pageerror',e=>console.error(e));const requests=[];page.on('request',r=>{if(r.url().includes('supabase.co'))requests.push(r.url())});
  await page.goto('http://127.0.0.1:8739/dalbutrack/?v=23');
  const entry=page.locator('#demo-trials [data-trial="infectivas"]');
  await (mobile?entry.tap():entry.click());
  const frame=page.frameLocator('iframe[title="Croquis 3D de Infectivas"]');
  const open=frame.getByRole('button',{name:'Monitoreo y evaluación final'});
  await (mobile?open.tap():open.click());
  const cards=frame.locator('#field-cards');
  await cards.getByText('784',{exact:true}).waitFor();
  await frame.locator('#field-block').selectOption('1');
  await frame.locator('#field-row').selectOption('1');
  await cards.getByText('28',{exact:true}).waitFor();
  const p=(i)=>frame.locator('#field-map button').nth(i-1);
  await p(1).click();await frame.locator('#field-date').fill('2026-12-12');
  await frame.locator('#field-phenology').selectOption('R3');
  await frame.locator('#field-status').selectOption('symptoms');
  await frame.locator('#field-severity').fill('50');
  await frame.locator('#field-next').click();
  await frame.locator('#field-position').filter({hasText:'B1 · H1 · P2'}).waitFor();
  await cards.getByText('1 / 1',{exact:true}).waitFor();
  await frame.locator('#field-status').selectOption('clear');
  await frame.getByRole('button',{name:'Guardar',exact:true}).click();
  await cards.getByText('1 / 2',{exact:true}).waitFor();
  await cards.getByText('25 %',{exact:true}).waitFor();
  await p(3).click();
  await frame.locator('#field-status').selectOption('not_assessable');
  await frame.getByRole('button',{name:'Guardar',exact:true}).click();
  await frame.locator('#field-save-status').filter({hasText:'Registro guardado.'}).waitFor();
  await cards.getByText('1 / 2',{exact:true}).waitFor();
  assert.equal(await p(3).getAttribute('data-tone'),'not_assessable');
  await frame.locator('#field-map-filter').selectOption('pending');
  assert.equal(await frame.locator('#field-map button').count(),25);
  await frame.locator('#field-map-filter').selectOption('all');
  await p(4).click();
  await frame.getByRole('button',{name:'Hallazgos',exact:true}).click();
  await frame.locator('#field-category').selectOption('plaga');
  await frame.locator('#field-label').fill('Observación de prueba');
  await frame.locator('#field-notes').fill('Marcas en la hoja, sin diagnosticar');
  await frame.locator('#field-photo').setInputFiles({name:'demo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALUlEQVR4nGOUS9FgoCVgoqnpoxaMWjBqwagFoxaMWjBqwagFoxaMWjBqARUBAJyJAOpPXrYeAAAAAElFTkSuQmCC','base64')});
  await frame.getByRole('button',{name:'Guardar',exact:true}).click();
  await frame.locator('#field-save-status').filter({hasText:'Registro guardado.'}).waitFor();
  await frame.locator('#field-history img').waitFor();
  await frame.getByText('Marcas en la hoja, sin diagnosticar',{exact:true}).waitFor();
  await frame.getByRole('button',{name:'Evaluación final',exact:true}).click();
  await cards.getByText('1 / 2',{exact:true}).waitFor();
  assert.deepEqual(requests,[]);
  console.log((mobile?'mobile':'desktop')+': maps 784/28; 1/2 incidence; severity 25%; non-assessable; finding with photo independent of outcome; zero Supabase requests');
  await page.close();
 }
 }finally{await browser.close();}
})();
