import { createClient } from "npm:@supabase/supabase-js@2";
const origin="https://lemarscience.github.io";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
const response=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
const deny=()=>response(401,{error:"Usuario o contraseña incorrectos."});
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const encoder=new TextEncoder();
function normalize(input:string){return input.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g,".");}
async function hash(secret:string,value:string){
 const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(value))),n=>n.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async req=>{
 if(req.headers.get("Origin")!==origin)return response(403,{error:"Origen no permitido."});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return response(405,{error:"Método no permitido."});
 const url=Deno.env.get("SUPABASE_URL"),admin=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),anon=Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!admin||!anon)return response(503,{error:"El ingreso no está disponible ahora."});
 try{
  const body=await req.text();
  if(encoder.encode(body).length>1800)return deny();
  let parsed;try{parsed=JSON.parse(body);}catch{return deny();}
  const login=typeof parsed?.username==="string"?normalize(parsed.username):"";
  const password=parsed?.password;
  if(!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(login)||typeof password!=="string"||!password||encoder.encode(password).length>512)return deny();
  const network=(req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim().slice(0,80);
  const [alias_key,device_key]=await Promise.all([hash(admin,"login:alias:"+login),hash(admin,"login:network:"+network)]);
  const found=await createClient(url,admin,options).rpc("dalbu_login_lookup",{login_alias:login,alias_key,device_key});
  if(found.error)return response(503,{error:"El ingreso no está disponible ahora."});
  if(!found.data?.allowed)return response(429,{error:"Demasiados intentos. Esperá unos minutos."});
  // Unknown aliases use a non-account address on the same auth path and the same generic response.
  const email=typeof found.data.email==="string"?found.data.email:"missing-"+alias_key.slice(0,24)+"@dalbutrack.invalid";
  const {data,error}=await createClient(url,anon,options).auth.signInWithPassword({email,password});
  if(error||!data.session||typeof found.data.email!=="string")return deny();
  return response(200,{access_token:data.session.access_token,refresh_token:data.session.refresh_token});
 }catch{return response(503,{error:"No se pudo conectar. Reintentá."});}
});
