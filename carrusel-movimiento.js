/* Motion applied to the original cover pixels, not to the carousel or its content. */
(() => {
  "use strict";
  const photos = document.querySelector(".carrusel-fotos");
  if (!photos) return;
  const slides = [...photos.querySelectorAll(".carrusel-foto")];
  const intro = document.querySelector(".intro-pv");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.className = "carrusel-movimiento";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", {alpha:false, antialias:false,
    powerPreference:"low-power", preserveDrawingBuffer:false});
  if (!gl) return;
  const vertex = `
    attribute vec2 a_position;
    varying vec2 uv;
    void main(){ gl_Position=vec4(a_position,0.,1.); uv=a_position*.5+.5; }
  `;
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D photo;
    uniform vec2 size, origin;
    uniform float elapsed, slide;
    const vec2 dimensions=vec2(1983.,793.);
    vec3 pixel(vec2 p){return texture2D(photo,p/dimensions).rgb;}
    float oval(vec2 p, vec2 center, vec2 radius) {
      return 1.-smoothstep(.67,1.,length((p-center)/radius));
    }
    float distanceSegment(vec2 p,vec2 a,vec2 b) {
      vec2 d=b-a;
      return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
    }
    void metric(vec2 p,vec2 a,vec2 b,inout float edge,inout bool inside) {
      edge=min(edge,distanceSegment(p,a,b));
      if((a.y>p.y)!=(b.y>p.y)) {
        if(p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
      }
    }
    float bug(vec2 p, float legPad) {
      if(p.x<1286. || p.x>1825. || p.y<143. || p.y>493.) return 0.;
      float edge=500.;
      bool inside=false;
      metric(p,vec2(1298.,359.),vec2(1367.,354.),edge,inside);
      metric(p,vec2(1367.,354.),vec2(1378.,346.),edge,inside);
      metric(p,vec2(1378.,346.),vec2(1378.,326.),edge,inside);
      metric(p,vec2(1378.,326.),vec2(1398.,310.),edge,inside);
      metric(p,vec2(1398.,310.),vec2(1418.,273.),edge,inside);
      metric(p,vec2(1418.,273.),vec2(1453.,235.),edge,inside);
      metric(p,vec2(1453.,235.),vec2(1493.,205.),edge,inside);
      metric(p,vec2(1493.,205.),vec2(1534.,183.),edge,inside);
      metric(p,vec2(1534.,183.),vec2(1571.,168.),edge,inside);
      metric(p,vec2(1571.,168.),vec2(1616.,159.),edge,inside);
      metric(p,vec2(1616.,159.),vec2(1668.,162.),edge,inside);
      metric(p,vec2(1668.,162.),vec2(1704.,177.),edge,inside);
      metric(p,vec2(1704.,177.),vec2(1746.,205.),edge,inside);
      metric(p,vec2(1746.,205.),vec2(1774.,244.),edge,inside);
      metric(p,vec2(1774.,244.),vec2(1791.,289.),edge,inside);
      metric(p,vec2(1791.,289.),vec2(1799.,320.),edge,inside);
      metric(p,vec2(1799.,320.),vec2(1801.,334.),edge,inside);
      metric(p,vec2(1801.,334.),vec2(1780.,342.),edge,inside);
      metric(p,vec2(1780.,342.),vec2(1795.,354.),edge,inside);
      metric(p,vec2(1795.,354.),vec2(1794.,370.),edge,inside);
      metric(p,vec2(1794.,370.),vec2(1750.,369.),edge,inside);
      metric(p,vec2(1750.,369.),vec2(1720.,351.),edge,inside);
      metric(p,vec2(1720.,351.),vec2(1683.,355.),edge,inside);
      metric(p,vec2(1683.,355.),vec2(1668.,371.),edge,inside);
      metric(p,vec2(1668.,371.),vec2(1647.,369.),edge,inside);
      metric(p,vec2(1647.,369.),vec2(1632.,355.),edge,inside);
      metric(p,vec2(1632.,355.),vec2(1593.,368.),edge,inside);
      metric(p,vec2(1593.,368.),vec2(1605.,391.),edge,inside);
      metric(p,vec2(1605.,391.),vec2(1622.,412.),edge,inside);
      metric(p,vec2(1622.,412.),vec2(1647.,468.),edge,inside);
      metric(p,vec2(1647.,468.),vec2(1635.,470.),edge,inside);
      metric(p,vec2(1635.,470.),vec2(1612.,440.),edge,inside);
      metric(p,vec2(1612.,440.),vec2(1593.,407.),edge,inside);
      metric(p,vec2(1593.,407.),vec2(1569.,380.),edge,inside);
      metric(p,vec2(1569.,380.),vec2(1548.,362.),edge,inside);
      metric(p,vec2(1548.,362.),vec2(1521.,350.),edge,inside);
      metric(p,vec2(1521.,350.),vec2(1514.,378.),edge,inside);
      metric(p,vec2(1514.,378.),vec2(1497.,391.),edge,inside);
      metric(p,vec2(1497.,391.),vec2(1476.,422.),edge,inside);
      metric(p,vec2(1476.,422.),vec2(1432.,474.),edge,inside);
      metric(p,vec2(1432.,474.),vec2(1420.,470.),edge,inside);
      metric(p,vec2(1420.,470.),vec2(1437.,438.),edge,inside);
      metric(p,vec2(1437.,438.),vec2(1463.,411.),edge,inside);
      metric(p,vec2(1463.,411.),vec2(1482.,381.),edge,inside);
      metric(p,vec2(1482.,381.),vec2(1476.,367.),edge,inside);
      metric(p,vec2(1476.,367.),vec2(1451.,383.),edge,inside);
      metric(p,vec2(1451.,383.),vec2(1435.,393.),edge,inside);
      metric(p,vec2(1435.,393.),vec2(1420.,415.),edge,inside);
      metric(p,vec2(1420.,415.),vec2(1409.,416.),edge,inside);
      metric(p,vec2(1409.,416.),vec2(1406.,397.),edge,inside);
      metric(p,vec2(1406.,397.),vec2(1398.,399.),edge,inside);
      metric(p,vec2(1398.,399.),vec2(1397.,424.),edge,inside);
      metric(p,vec2(1397.,424.),vec2(1381.,443.),edge,inside);
      metric(p,vec2(1381.,443.),vec2(1354.,452.),edge,inside);
      metric(p,vec2(1354.,452.),vec2(1340.,464.),edge,inside);
      metric(p,vec2(1340.,464.),vec2(1335.,457.),edge,inside);
      metric(p,vec2(1335.,457.),vec2(1352.,443.),edge,inside);
      metric(p,vec2(1352.,443.),vec2(1373.,430.),edge,inside);
      metric(p,vec2(1373.,430.),vec2(1380.,413.),edge,inside);
      metric(p,vec2(1380.,413.),vec2(1388.,389.),edge,inside);
      metric(p,vec2(1388.,389.),vec2(1375.,381.),edge,inside);
      metric(p,vec2(1375.,381.),vec2(1354.,398.),edge,inside);
      metric(p,vec2(1354.,398.),vec2(1350.,394.),edge,inside);
      metric(p,vec2(1350.,394.),vec2(1363.,381.),edge,inside);
      metric(p,vec2(1363.,381.),vec2(1375.,373.),edge,inside);
      metric(p,vec2(1375.,373.),vec2(1368.,362.),edge,inside);
      metric(p,vec2(1368.,362.),vec2(1335.,365.),edge,inside);
      metric(p,vec2(1335.,365.),vec2(1300.,370.),edge,inside);
      metric(p,vec2(1300.,370.),vec2(1298.,359.),edge,inside);
      return smoothstep(-legPad,1.2,inside?edge:-edge);
    }
    vec3 walking(vec2 p, float t) {
      float go=smoothstep(.15,3.2,t);
      float pulse=sin(t*13.5)*smoothstep(.12,.42,t)*(1.-smoothstep(2.7,3.2,t));
      vec2 shift=vec2(-67.,12.)*go+vec2(0.,pulse*1.8);
      vec2 q=p-shift;
      // Slightly offset the left and right legs on alternating footfalls.
      float stepper=sin((q.x-1380.)/24.+t*13.5)*smoothstep(358.,434.,q.y);
      q+=vec2(7.,-2.)*stepper*abs(pulse);
      float old=bug(p,3.);
      float moving=bug(q,1.8);
      // Paint the exposed strip from adjacent pixels, preserving the leaf-edge height.
      vec2 fill=p+vec2(148.,-35.);
      float rim=smoothstep(385.,436.,p.y);
      fill=mix(fill,p+vec2(94.,-16.),rim);
      // Sample only beyond the traced silhouette, including the gaps around the legs.
      vec2 lowLegSource=p+vec2(-186.,42.);
      float useNearLeaf=(1.-smoothstep(1615.,1710.,p.x))*smoothstep(342.,398.,p.y);
      vec3 replacement=mix(pixel(fill),pixel(lowLegSource),useNearLeaf);
      float exposed=old*(1.-moving)*smoothstep(0.,.12,go);
      return mix(mix(pixel(p),replacement,exposed),pixel(q),moving);
    }
    vec3 lesion(vec3 base, vec2 p, vec2 c, vec2 r, float tilt, float growth) {
      vec2 d=p-c;
      mat2 rotation=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt));
      float m=length((rotation*d)/r);
      if(m>=1.1) return base;
      vec3 green=pixel(p+vec2(75.,39.));
      float g=mix(.29,1.,growth);
      vec3 grown=pixel(c+d/g);
      vec3 under=mix(green,base,smoothstep(.77,1.05,m));
      vec3 changed=mix(under,grown,1.-smoothstep(.76,1.04,m/g));
      return mix(changed,base,smoothstep(.90,1.,growth));
    }
    vec3 spotting(vec2 p,float t) {
      vec3 color=pixel(p);
      color=lesion(color,p,vec2(1387.,354.),vec2(49.,29.),-.76,smoothstep(.25,2.7,t));
      color=lesion(color,p,vec2(1638.,297.),vec2(106.,42.),-.79,smoothstep(.06,3.3,t));
      color=lesion(color,p,vec2(1588.,559.),vec2(101.,44.),-.74,smoothstep(.43,3.6,t));
      color=lesion(color,p,vec2(1250.,474.),vec2(31.,17.),-.86,smoothstep(.77,3.8,t));
      return color;
    }
    vec3 trap(vec2 p,float t) {
      // Lift the real card by using an almost rigid interior, tapering the
      // displacement into both forearms while leaving the head and stake fixed.
      float rise=smoothstep(.18,1.7,t);
      float settle=smoothstep(2.45,3.82,t);
      float movement=rise*(1.-settle*.14);
      float panel=smoothstep(1220.,1256.,p.x)*(1.-smoothstep(1400.,1444.,p.x))
        *smoothstep(211.,251.,p.y)*(1.-smoothstep(566.,613.,p.y));
      float upper=oval(p,vec2(1345.,209.),vec2(117.,99.));
      float lower=oval(p,vec2(1406.,585.),vec2(125.,91.));
      float forearms=max(.52*oval(p,vec2(1446.,283.),vec2(125.,118.)),
        .55*oval(p,vec2(1500.,622.),vec2(120.,65.)));
      float mask=max(panel,max(upper,max(lower,forearms)));
      float tremor=sin((t-1.2)*5.)*2.2*rise*(1.-settle);
      vec2 q=p+mask*vec2(-4.*movement+tremor*(p.y-235.)/342.,27.*movement);
      return pixel(q);
    }
    void main() {
      vec2 p=origin+vec2(uv.x,1.-uv.y)*size;
      vec3 result;
      if(slide<.5) result=walking(p,elapsed);
      else if(slide<1.5) result=spotting(p,elapsed);
      else result=trap(p,elapsed);
      gl_FragColor=vec4(result,1.);
    }
  `;
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }
  const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) return;
  const program = gl.createProgram();
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(["size","origin","elapsed","slide"].map(
    key => [key, gl.getUniformLocation(program,key)]));
  const textures = new Map();
  function canvasTexture(img) {
    if (textures.has(img)) return textures.get(img);
    if (!img.complete || img.naturalWidth !== 1983 || img.naturalHeight !== 793) return null;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    } catch {
      gl.deleteTexture(texture);
      textures.set(img,null);
      return null;
    }
    if (gl.getError() !== gl.NO_ERROR) {
      gl.deleteTexture(texture);
      textures.set(img,null);
      return null;
    }
    textures.set(img,texture);
    return texture;
  }
  Object.assign(canvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%",
    pointerEvents:"none",zIndex:"2",visibility:"hidden"});
  photos.append(canvas);
  let visible = !("IntersectionObserver" in window), request = 0, prior = 0, elapsed = 0;
  let active = -1, lost = false, duration = 3.85;
  const stop = () => {cancelAnimationFrame(request); request=0;};
  function sync() {
    stop();
    prior=0;
    const next = slides.findIndex(img => img.classList.contains("foto-activa"));
    if (next !== active) {
      active=next;
      elapsed=0;
      canvas.style.visibility="hidden";
    }
    if (lost || reduced.matches) {canvas.style.visibility="hidden";return;}
    if (next >= 0 && next < 3 && visible && !document.hidden && (!intro || intro.hidden)) request=requestAnimationFrame(draw);
  }
  function axis(value, missing) {
    if (value?.endsWith("%")) return parseFloat(value)*missing/100;
    if (value?.endsWith("px")) return parseFloat(value);
    if (value === "left" || value === "top") return 0;
    if (value === "right" || value === "bottom") return missing;
    return missing*.5;
  }
  function draw(now) {
    request=0;
    const img=slides[active];
    const style=getComputedStyle(img);
    if (+style.opacity < .97) {request=requestAnimationFrame(draw);return;}
    const texture=canvasTexture(img);
    const width=photos.clientWidth,height=photos.clientHeight;
    if (!width || !height || !texture) return;
    const dpr=Math.min(devicePixelRatio || 1, 1.5, 1650/width);
    const w=Math.max(1,Math.round(width*dpr)), h=Math.max(1,Math.round(height*dpr));
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);
    }
    const scale=Math.max(width/img.naturalWidth,height/img.naturalHeight);
    const [x,y]=style.objectPosition.trim().split(/\s+/);
    gl.uniform2f(uniforms.size,width/scale,height/scale);
    gl.uniform2f(uniforms.origin,-axis(x,width-img.naturalWidth*scale)/scale,
      -axis(y,height-img.naturalHeight*scale)/scale);
    if (prior) elapsed+=Math.min(.15,(now-prior)/1000);
    prior=now;
    gl.uniform1f(uniforms.elapsed,Math.min(duration,elapsed));
    gl.uniform1f(uniforms.slide,active);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    canvas.style.opacity=style.opacity;
    canvas.style.visibility="visible";
    if (elapsed<duration) request=requestAnimationFrame(draw);
  }
  const observer = new MutationObserver(sync);
  observer.observe(photos,{subtree:true,attributeFilter:["class"]});
  if (intro) observer.observe(intro,{attributeFilter:["hidden"]});
  if ("IntersectionObserver" in window) new IntersectionObserver(entries => {
    visible=entries.some(entry=>entry.isIntersecting);sync();
  }).observe(photos);
  if ("ResizeObserver" in window) new ResizeObserver(sync).observe(photos);
  slides.forEach(img=>img.addEventListener("load",sync));
  reduced.addEventListener?.("change",sync);
  document.addEventListener("visibilitychange",sync);
  canvas.addEventListener("webglcontextlost",()=>{lost=true;sync();});
  sync();
})();