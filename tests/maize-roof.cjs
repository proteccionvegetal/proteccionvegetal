const assert=require('node:assert/strict'),m=require('../dalbutrack/croquis-3d');
let cases=0;
for(const stage of Object.keys(m.STAGE_MODELS).filter(x=>x!=='SEMILLA')) for(let r=1;r<=7;r++)for(const measured of [null,23,180,370,999.9])for(const compact of [true,false]){
 const x=m.rowX(r),model=m.displayModel(stage,compact,measured,x);
 assert(model.height < m.roofY(Math.abs(x)+1.28*model.reach),[stage,r,measured,compact]);cases++;
}
assert.equal(m.parseStageRows([{block:4,row:7,plant:28,stage:'R6',heightCm:350}]).get(784).heightCm,350);
assert(m.displayModel('R6',false,350,m.rowX(7)).scaled);
assert.equal(m.displayModel(null,false).seed,true);
console.log(cases+' plant/roof checks; observed height is unchanged.');
for(const code of Object.keys(m.STAGE_MODELS))for(const cm of [null,30,180,260,450])for(const compact of [true,false]){
 const left=m.displayModel(code,compact,cm,m.rowX(1));
 const middle=m.displayModel(code,compact,cm,m.rowX(4));
 const right=m.displayModel(code,compact,cm,m.rowX(7));
 assert.deepEqual(left,middle);assert.deepEqual(right,middle);
}
const front=m.sceneBlocks(0);
assert.equal(front.length,4);
assert.equal(new Set(front.map(t=>t.z)).size,1);
assert(front.every((b,i)=>i===0||b.x-front[i-1].x>=m.WIDTH));
console.log('Same visual size on all rows, four front blocks in one row.');
const {CAMERAS,cameraPoint,zoomPan}=m;
for(const name of ['front','rear','left','right']){
 const {yaw,pitch}=CAMERAS[name];assert.equal(pitch,0);
 const bottom=cameraPoint(2,0,1,yaw,pitch);
 const top=cameraPoint(2,m.ROOF_HEIGHT,1,yaw,pitch);
 assert.equal(bottom.y-top.y,m.ROOF_HEIGHT);
 const depth=name==='front'||name==='rear'?[2,0,6]:[7,0,1];
 const hiddenAxis=cameraPoint(...depth,yaw,pitch);
 assert(Math.abs(bottom.x-hiddenAxis.x)<1e-9);
 assert.equal(bottom.y,hiddenAxis.y);
}
const a={x:640,y:100},middle={x:450,y:215},pan={x:50,y:-12};
const next=zoomPan(pan,a,middle,2);
assert.equal(next.x+middle.x+(a.x-middle.x-pan.x)*2,a.x);
assert.equal(next.y+middle.y+(a.y-middle.y-pan.y)*2,a.y);
assert.notEqual(cameraPoint(4,0,0,0,.5,40).x,cameraPoint(4,0,10,0,.5,40).x);
console.log('True orthographic elevations, perspective falloff, cursor-anchored zoom.');
