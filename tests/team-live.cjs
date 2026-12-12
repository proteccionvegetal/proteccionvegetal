const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.env.BASE_URL||'http://127.0.0.1:8741';
const mock=`window.supabase={createClient(){
 const self='3911bbdb-942d-4ff5-a05f-a3d52d2b9389';
 const other='06b2e74f-ea9e-43a5-b072-9f5253048262';
 const id='3da762ce-062f-4bbd-8b9b-6f77752257f1';
 const now=new Date().toISOString();
 const good=(data)=>({data,error:null});
 const db={
  auth:{onAuthStateChange(){},signInWithPassword:async()=>good({session:{user:{id:self}}}),signOut:async()=>{document.body.dataset.signedOut='yes';return good({});}},
  rpc:async (n,args)=>{if(n==='dalbu_device_profile')return good([{login_id:'fixture@example.test',display_name:'Perfil de prueba',scopes:['insecticidas','infectivas']}]);if(n==='dalbu_session_pulse')return good(id);
    if(n==='dalbu_session_leave'){document.body.dataset.left=args.p_session;return good(true);}
    if(n==='dalbu_presence_now')return good([{user_id:self,display_name:'Perfil de prueba'},{user_id:other,display_name:'Compañera en línea'}]);
    if(n==='dalbu_session_history')return good([{display_name:'Perfil de prueba',started_at:now,ended_at:now,duration_seconds:85,exit_kind:'estimated'}]);
    if(n==='dalbu_audit_recent')return good([{display_name:'Compañera en línea',action:'UPDATE',table_name:'dalbu_plant_materials',record_key:'B1/H1/G1',occurred_at:now}]);
    if(n==='dalbu_chat_can_read')return good(true);
    if(n==='dalbu_chat_send')return good({id,scope:args.chat_scope,author_id:self,body:args.message_text,created_at:now});
    return good([]);
  },
  from(name){let scope='insecticidas';return {select(){return this},eq(k,v){if(k==='scope')scope=v;return this},order(){return this},limit(){return this},
    maybeSingle:async()=>good({scope}),then(resolve){resolve(good(name==='trial_access'?[{scope:'insecticidas'},{scope:'infectivas'}]:[]));}
  }},
  channel(){return {on(){return this;},subscribe(fn){fn?.('SUBSCRIBED');return this;}};},
  removeChannel:async()=>{}
 };return db;
}};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox'],headless:true});
 try{for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   let vendorCalls=0;await page.route('**/dalbutrack/vendor/supabase.js',route=>{vendorCalls++;return route.fulfill({contentType:'application/javascript',body:mock});});
   await page.goto(base+'/dalbutrack/?v=24');
   await page.getByRole('button',{name:'Insecticidas',exact:true}).click();
   await page.getByRole('heading',{name:'Panel de campo',exact:true}).waitFor();
   assert.equal(await page.locator('.dal-live-identity').count(),0);
   assert.equal(vendorCalls,0);
   await page.goto(base+'/dalbutrack/?v=24&private=1#equipo='+('f'.repeat(64)));
   await page.locator('[data-trial="insecticidas"]').click();
   await page.locator('#linked-profile-button').click();
   await page.locator('#online-password').fill('fixture-password');
   await page.locator('#online-signin').click();
   await page.locator('.masthead .dal-live-identity strong').filter({hasText:'Perfil de prueba'}).waitFor();
   await page.locator('.dal-live-open').filter({hasText:'Equipo'}).click();
   const panel=page.getByRole('dialog',{name:'Equipo y actividad'});
   await panel.getByText('Compañera en línea',{exact:true}).waitFor();
   await panel.getByRole('button',{name:'Cambios',exact:true}).click();
   await panel.getByText('Referencia: B1/H1/G1').waitFor();
   await panel.getByRole('button',{name:'Sesiones',exact:true}).click();
   await panel.getByText(/salida estimada.*1 min/).waitFor();
   await panel.getByRole('button',{name:'Chat',exact:true}).click();
   await panel.getByLabel('Mensaje privado para el equipo').fill('<b>Prueba segura</b>');
   await panel.getByRole('button',{name:'Enviar',exact:true}).click();
   await panel.getByText('<b>Prueba segura</b>',{exact:true}).waitFor();
   assert.equal(await panel.locator('li p b').count(),0);
   await panel.getByRole('button',{name:'Cerrar',exact:true}).click();
   await page.locator('#online-switch').click();
   await page.locator('#online-scope').selectOption('infectivas');
   await page.locator('#online-open').click();
   const sketch=page.locator('#infectivas-sketch');
   await sketch.locator('.dal-live-identity strong').filter({hasText:'Perfil de prueba'}).waitFor();
   await sketch.getByRole('button',{name:'Salir',exact:true}).click();
   await page.locator('body[data-signed-out="yes"][data-left]').waitFor({state:'attached'});
   assert.deepEqual(errors,[]);
   console.log((mobile?'móvil':'PC')+': demo sin equipo; identidad autenticada; presencia, cambios, sesiones y chat; salida registrada desde croquis');
 await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
