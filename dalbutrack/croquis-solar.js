'use strict';
(() => {
const rad=Math.PI/180,deg=1/rad;
// CEV FCA-UNNE, Corrientes. Orientation estimated from the north-up view:
// along the doors to the right is ESE; towards the front path is SSW.
const LAT=-27.474090,LON=-58.783045,TZ=-3,AXIS=15*rad;
function position(date,minute,lat=LAT,lon=LON,tz=TZ){
 const day=new Date(date+'T00:00:00Z'),y=day.getUTCFullYear(),y0=Date.UTC(y,0,1);
 const n=(day.getTime()-y0)/86400000,span=(Date.UTC(y+1,0,1)-y0)/86400000;
 const a=2*Math.PI/span*(n+(minute/60-12)/24),c=Math.cos,s=Math.sin;
 const eq=229.18*(.000075+.001868*c(a)-.032077*s(a)-.014615*c(2*a)-.040849*s(2*a));
 const d=.006918-.399912*c(a)+.070257*s(a)-.006758*c(2*a)+.000907*s(2*a)-.002697*c(3*a)+.00148*s(3*a);
 const h=((minute+eq+4*lon-60*tz)/4-180)*rad,f=lat*rad;
 const north=c(f)*s(d)-s(f)*c(d)*c(h),east=-c(d)*s(h),up=s(f)*s(d)+c(f)*c(d)*c(h);
 const az=(Math.atan2(east,north)*deg+360)%360,alt=Math.asin(Math.max(-1,Math.min(1,up)))*deg;
 return {az,alt,x:east*c(AXIS)-north*s(AXIS),z:-east*s(AXIS)-north*c(AXIS),up};
}
if(typeof module!=='undefined'&&module.exports)module.exports={position};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);
const btn=$('view-solar'),dialog=$('solar-dialog'),date=$('solar-date'),hour=$('solar-hour'),enabled=$('solar-enabled'),play=$('solar-play');
date.value=new Date(Date.now()+TZ*3600000).toISOString().slice(0,10);
date.min='2000-01-01';date.max='2100-12-31';
let sim=null,timer=null,shown=false;
const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function update(){
 if(!date.value||!date.validity.valid)return;
 const m=Number(hour.value),p=position(date.value,m);
 if(!sim||sim.date!==date.value){
  const path=[];
  for(let i=0;i<1440;i+=10){const sun=position(date.value,i);if(sun.alt>0)path.push(sun);}
  sim={date:date.value,path};
 }
 sim={...sim,p,shade:p.alt>1};
 const status=p.alt>0?'Azimut '+Math.round(p.az)+'° · altura '+Math.round(p.alt)+'°':'Sol bajo el horizonte';
 $('solar-time').textContent=time(m);$('solar-reading').textContent=status;
 $('solar-badge').textContent=time(m)+' · '+status;
 $('solar-badge').hidden=!(shown&&enabled.checked);
 btn.setAttribute('aria-pressed',String(shown&&enabled.checked));
 dispatchEvent(new Event('dalbu:solar'));
}
btn.addEventListener('click',()=>{shown=true;dialog.showModal();update();});
hour.addEventListener('input',update);date.addEventListener('input',update);enabled.addEventListener('change',update);
function stop(){if(timer)clearInterval(timer);timer=null;play.textContent='Reproducir día';}
play.addEventListener('click',()=>{
 if(timer){stop();return;}
 enabled.checked=true;hour.value='360';dialog.close();update();play.textContent='Pausar';
 timer=setInterval(()=>{const next=Number(hour.value)+20;if(next>1320){stop();return;}hour.value=String(next);update();},140);
});
function poly(ctx,points,color,edge){
 if(!points.length)return;
 ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const v of points.slice(1))ctx.lineTo(v.x,v.y);
 ctx.closePath();ctx.fillStyle=color;ctx.fill();
 if(edge){ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke();}
}
const rect=(p,o,y,dx=0,dz=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>p(o.x+a*o.w/2+dx,y,o.z+b*o.d/2+dz));
function shade(ctx,project,o,simulation,alpha){
 const s=simulation.p;if(!simulation.shade)return;
 const k=Math.min(o.h/s.up,20/Math.hypot(s.x,s.z));
 const start=rect(project,o,.008),end=rect(project,o,.008,-s.x*k,-s.z*k);
 // Ground-plane convex hull, rendered once per object to keep constant opacity.
 const points=[...start,...end].sort((a,b)=>a.x-b.x||a.y-b.y);
 const cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
 function half(pts){const out=[];for(const p of pts){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}out.pop();return out;}
 poly(ctx,[...half(points),...half([...points].reverse())],'rgba(8,28,30,'+alpha+')');
}
function grounds(ctx,p,buildings,s){
 for(const o of buildings)poly(ctx,rect(p,{...o,w:o.w+1,d:o.d+1.2},-.10),'#9a9780');
 if(s?.shade)for(const o of buildings)shade(ctx,p,o,s,.29);
}
function building(ctx,p,o){
 const b=rect(p,o,0),t=rect(p,o,o.h), ridge=[p(o.x,o.h+.65,o.z-o.d/2),p(o.x,o.h+.65,o.z+o.d/2)];
 const faces=t.map((q,i)=>{const j=(i+1)%4;return {v:[b[i],b[j],t[j],q],color:i%2?'#b7ad96':'#cec2aa'};});
 faces.push({v:[t[0],t[3],ridge[1],ridge[0]],color:o.roof},{v:[ridge[0],ridge[1],t[2],t[1]],color:o.roof},{v:[t[0],t[1],ridge[0]],color:'#b7ad96'},{v:[t[2],t[3],ridge[1]],color:'#b7ad96'});
 faces.sort((a,b)=>a.v.reduce((s,v)=>s+v.depth,0)/a.v.length-b.v.reduce((s,v)=>s+v.depth,0)/b.v.length);
 for(const f of faces)poly(ctx,f.v,f.color,'#534d3980');
}
function overlay(ctx,p,s,r,o){
 const sun=a=>p(o.x+a.x*r,Math.max(0,a.up)*r,o.z+a.z*r);
 ctx.save();ctx.lineWidth=1.6;ctx.strokeStyle='#edb934';ctx.setLineDash([4,5]);ctx.beginPath();
 s.path.forEach((a,i)=>{const v=sun(a);if(i)ctx.lineTo(v.x,v.y);else ctx.moveTo(v.x,v.y);});
 ctx.stroke();ctx.setLineDash([]);
 if(s.p.alt>0){
  const v=sun(s.p);ctx.beginPath();ctx.arc(v.x,v.y,7,0,2*Math.PI);ctx.fillStyle='#ffd674';ctx.fill();ctx.strokeStyle='#825708';ctx.stroke();
 }
 const v=p(o.x-Math.sin(AXIS)*r*.6,.04,o.z-Math.cos(AXIS)*r*.6),u=p(o.x,.04,o.z);
 ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(v.x,v.y);ctx.strokeStyle='#f2f9eb';ctx.stroke();
 ctx.font='800 13px system-ui';ctx.strokeStyle='#163a31';ctx.lineWidth=3;ctx.strokeText('N',v.x+4,v.y);ctx.fillStyle='#fff';ctx.fillText('N',v.x+4,v.y);ctx.restore();
}
globalThis.DalbuSolar={current:()=>shown&&enabled.checked?sim:null,shade,grounds,building,overlay};
update();
})();
