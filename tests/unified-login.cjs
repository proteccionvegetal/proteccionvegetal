const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.env.BASE_URL||'http://127.0.0.1:8744';
const vendor=`window.supabase={createClient(url,key,options){
 const storage=options.auth.storage,k=options.auth.storageKey;
 const s={user:{id:'synthetic-id'},access_token:'synthetic_access',refresh_token:'synthetic_refresh'};
 let current=storage.getItem(k)?s:null;
 return {auth:{
   onAuthStateChange(){},getSession:async()=>({data:{session:current}}),getUser:async()=>({data:{user:current?.user}}),
   setSession:async()=>{current=s;storage.setItem(k,JSON.stringify(s));return {data:{session:s}}},
   signOut:async()=>{storage.removeItem(k);current=null;return {error:null}},
   verifyOtp:async p=>p.token_hash.length===56?{data:{session:(current=s)}}:{error:new Error('invalid')},
   updateUser:async()=>({error:null})
 },rpc:async n=>({data:n==='dalbu_me'?[{username:'lemar',display_name:'Lemar',avatar_data:null}]:[],error:null}),
 from(n){return {select(){return this},then(r){r({data:n==='trial_access'?[{scope:'insecticidas'},{scope:'infectivas'}]:[],error:null});}}},
 channel(){return {on(){return this},subscribe(f){f?.('SUBSCRIBED');return this}}},removeChannel:async()=>{}
 };
}};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{for(const mobile of [false,true]){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
 page.setDefaultTimeout(8500);
 await page.route('**/dalbutrack/vendor/supabase.js',route=>route.fulfill({contentType:'application/javascript',body:vendor}));
 const routeLogin='**/functions/v1/dalbu-login';
 await page.route(routeLogin,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'}});
  const p=r.request().postDataJSON();
  assert.equal(p.username,'lemar');
  const good=p.password==='fixture only 2026';
  return r.fulfill({status:good?200:401,headers:{'Access-Control-Allow-Origin':'*'},json:good?{access_token:'abc',refresh_token:'def'}:{error:'invalid'}});
 });
 await page.goto(base+'/dalbutrack/?v=25');
 assert.equal(await page.getByText('Demostración sin datos reales.',{exact:true}).count(),0);
 const input=page.getByLabel('Usuario',{exact:true}),p=page.getByLabel('Contraseña',{exact:true});
 assert.equal(await input.getAttribute('autocomplete'),'username');assert.equal(await p.getAttribute('autocomplete'),'current-password');
 assert.equal(await page.getByRole('button',{name:'Infectivas',exact:true}).count(),0);
 await input.fill('lemar');await p.fill('bad');await page.getByRole('button',{name:'Ingresar',exact:true}).click();
 await page.getByText('Usuario o contraseña incorrectos.',{exact:true}).waitFor();
 await p.fill('fixture only 2026');await page.getByRole('button',{name:'Ingresar',exact:true}).click();
 await page.getByRole('heading',{name:'Elegí un ensayo asignado'}).waitFor();
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('dalbutrack-auth'))),false);
 await page.reload();
 await p.waitFor();await input.fill('lemar');await p.fill('fixture only 2026');
 await page.getByLabel('Mantener mi sesión en este dispositivo').check();await page.getByRole('button',{name:'Ingresar',exact:true}).click();
 await page.getByRole('heading',{name:'Elegí un ensayo asignado'}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage}).includes('fixture only 2026')),false);
 await page.reload();await page.getByRole('heading',{name:'Elegí un ensayo asignado'}).waitFor();
 await page.locator('#online-open').click();
 await page.locator('.dal-live-identity strong').filter({hasText:'Lemar'}).waitFor();
 await page.locator('#sign-out').click();
 await p.waitFor();assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('dalbutrack-auth'))),false);
 await page.getByRole('button',{name:'Tengo un código de activación'}).click();
 await page.getByLabel('Código recibido').fill('a'.repeat(56));await page.getByLabel('Nueva contraseña').fill('temporary fixture long');
 await page.getByLabel('Repetir contraseña').fill('temporary fixture long');await page.getByRole('button',{name:'Activar cuenta',exact:true}).click();
 await page.getByText('Cuenta activada. Tu usuario es lemar. Ahora ingresá con tu contraseña.',{exact:true}).waitFor();
 assert.equal(await input.inputValue(),'lemar');
 console.log((mobile?'Celular':'PC')+': ingreso único, rechazo genérico, sesión temporal/persistida, salida y código en la misma página.');
 await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
