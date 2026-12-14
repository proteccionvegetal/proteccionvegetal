'use strict';
// Visual skin only. All geometry, hit testing and record handling live in croquis-3d.js.
globalThis.DalbuMaterials=Object.freeze({
 create(ctx, invalidate, width, length, roofHeight, shoulderHeight){
  const image=new Image();
  image.onload=invalidate;
  image.src='./referencias/suelo-blender.webp';
  const L=length/2,W=width/2;
  const poly=points=>{ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();};
  const fill=(points,color)=>{poly(points);ctx.fillStyle=color;ctx.fill();};
  const line=(points,color,w)=>{ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))ctx.lineTo(p.x,p.y);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();};
  const plane=(bp,x0,x1,z0,z1,y=0)=>[bp(x0,y,z0),bp(x1,y,z0),bp(x1,y,z1),bp(x0,y,z1)];
  const shift=(p,x,y)=>({x:p.x+x,y:p.y+y});
  const shadow=(p,rx,ry,color)=>{ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
  function backdrop(w,h){
    const grd=ctx.createLinearGradient(0,0,0,h);
    const dark=document.documentElement.dataset.dalTheme==='dark';
    grd.addColorStop(0,dark?'#26362f':'#eff5ed');
    grd.addColorStop(1,dark?'#16221e':'#dbe7d8');
    ctx.fillStyle=grd;ctx.fillRect(0,0,w,h);
  }
  function ground(bp,quad,scale,aerial){
    const [a,b,,d]=quad;
    for(let i=4;i>=1;i--)fill(quad.map(p=>shift(p,scale*.025*i,Math.max(.65,scale*.045*i))),'#24372a14');
    if(!aerial){
      const bottom=plane(bp,-W,W,-L,L,-.075);
      for(let i=0;i<4;i++){const j=(i+1)%4;fill([quad[i],quad[j],bottom[j],bottom[i]],i%2?'#513d31':'#67503d');}
    }
    fill(quad,'#85705a');
    if(image.complete&&image.naturalWidth){
      ctx.save();poly(quad);ctx.clip();
      ctx.transform((b.x-a.x)/image.width,(b.y-a.y)/image.width,(d.x-a.x)/image.height,(d.y-a.y)/image.height,a.x,a.y);
      ctx.drawImage(image,0,0);ctx.restore();
    }
    poly(quad);ctx.strokeStyle='#4e4433';ctx.lineWidth=.85;ctx.stroke();
  }
  function bed(bp,x,highlight,scale){
    const near=-L+.38,far=L-.38,at=(off,y=0)=>[bp(x+off,y,near),bp(x+off,y,far)];
    fill(plane(bp,x-.188,x+.188,near,far),'#51362034');
    fill(plane(bp,x-.143,x+.149,near,far),'#be986b41');
    line(at(.139),'#4d352a72',Math.max(.55,scale*.021));
    line(at(-.130),'#e8bd844f',Math.max(.60,scale*.018));
    line(at(0),'#4a3425a3',Math.max(.72,scale*.021));
    if(highlight)line(at(0,.009),'#ffce61',Math.max(1.4,scale*.027));
  }
  const rise=roofHeight-shoulderHeight; // Render silhouette, not a measured height.
  const shellY=t=>shoulderHeight+Math.sin(t)*rise;
  const shellX=t=>-Math.cos(t)*W;
  const modelArc=(bp,z)=>[bp(-W,0,z),...Array.from({length:33},(_,i)=>{const t=Math.PI*i/32;return bp(shellX(t),shellY(t),z);}),bp(W,0,z)];
  const section=(bp,t)=>[bp(shellX(t),shellY(t),-L),bp(shellX(t),shellY(t),L)];
  function frame(bp,scale,cover,front){
    const near=bp(0,0,-L).depth>bp(0,0,L).depth?-L:L;
    if(front){
      if(cover){
        // Translucent visual surfaces only, with the proportions of the reference photo.
        for(const x of [-W,W])fill([bp(x,.07,-L),bp(x,shoulderHeight,-L),bp(x,shoulderHeight,L),bp(x,.07,L)],'#8fbca94a');
        for(let j=0;j<12;j++){
          const t=Math.PI*j/12,u=Math.PI*(j+1)/12;
          const [a,b]=section(bp,t),[c,d]=section(bp,u);
          const sheen=Math.sin((j+.5)/12*Math.PI);
          fill([a,b,d,c],'rgba(226,245,237,'+(.055+sheen*.105).toFixed(3)+')');
        }
      }
      const arch=modelArc(bp,near);
      if(cover){fill(arch,'#beddd225');
        const door=[bp(-.37,0,near),bp(-.37,1.50,near),bp(.37,1.50,near),bp(.37,0,near)];
        fill(door,'#a8cbb049');line(door,'#537964a0',Math.max(.65,scale*.020));
      }
      line(arch,'#2a514a',Math.max(1.15,scale*.047));
      line(arch.map(p=>shift(p,-.18,-.43)),'#d9eee3',Math.max(.65,scale*.017));
      return;
    }
    const zs=Array.from({length:7},(_,i)=>-L+i*(length/6)).sort((a,b)=>bp(0,0,a).depth-bp(0,0,b).depth);
    for(const z of zs){
      const arch=modelArc(bp,z);
      line(arch,'#395951bc',Math.max(.85,scale*.033));
      line(arch.map(p=>shift(p,-.15,-.38)),'#dceae2d9',Math.max(.50,scale*.012));
    }
    for(const x of [-W,W])line([bp(x,.07,-L),bp(x,.07,L)],'#395951ac',Math.max(.64,scale*.023));
    for(const t of [0,Math.PI*.27,Math.PI*.5,Math.PI*.73,Math.PI]){
      const rail=section(bp,t);
      line(rail,'#395951ac',Math.max(.8,scale*.031));
      line(rail.map(p=>shift(p,0,-.40)),'#dbece0ba',Math.max(.48,scale*.012));
    }
  }
  function plantShadow(p,scale,aerial){
    const unit=scale*Math.min(.23,p.model.reach*(aerial?.44:.62));
    shadow(shift(p.ground,unit*.21,unit*.14+.2),Math.max(.85,unit),Math.max(.55,unit*(aerial?.63:.30)),'#261c1639');
  }
  return Object.freeze({backdrop,ground,bed,frame,plantShadow,plane,fill});
 }
});
