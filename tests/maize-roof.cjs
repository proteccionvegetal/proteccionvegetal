const assert=require('node:assert/strict'),m=require('../dalbutrack/croquis-3d');
let cases=0;
for(const stage of Object.keys(m.STAGE_MODELS).filter(x=>x!=='SEMILLA')) for(let r=1;r<=7;r++)for(const measured of [null,23,180,370,999.9])for(const compact of [true,false]){
 const x=m.rowX(r),model=m.displayModel(stage,compact,measured,x);
 assert(model.height < m.roofY(Math.abs(x)+1.45*model.reach),[stage,r,measured,compact]);cases++;
}
assert.equal(m.parseStageRows([{block:4,row:7,plant:28,stage:'R6',heightCm:350}]).get(784).heightCm,350);
assert(m.displayModel('R6',false,350,m.rowX(7)).scaled);
assert.equal(m.displayModel(null,false).seed,true);
console.log(cases+' plant/roof checks; observed height is unchanged.');
