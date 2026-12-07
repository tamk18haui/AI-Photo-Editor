// Run from frontend: node scripts/crop-geometry.test.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const vm=require('node:vm');const ts=require('typescript');
const src=fs.readFileSync(path.join(__dirname,'../src/layouts/crop-geometry.ts'),'utf8');
const compiled=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText;
const exportsObject={};vm.runInNewContext(compiled,{exports:exportsObject,Math,Number});
const g=exportsObject;
const sizes=(v,w,h)=>{assert.equal(v.width,w);assert.equal(v.height,h)};
sizes(g.cropOutput(4000,3000,1,{}),3000,3000);
sizes(g.cropOutput(3000,4000,g.cropAspect('Tự do',3000,4000,90),{rotation:90}),4000,3000);
sizes(g.cropOutput(4000,3000,1,{cropZoom:2}),1500,1500);
const p=g.cropGeometry(4000,3000,1,1,{cropZoom:2});
assert.equal(g.moveCrop({},p,100,0).cropX,0);assert.equal(g.moveCrop({},p,-100,0).cropX,1);
assert.ok(g.moveCrop({flipped:true},p,.1,0).cropX>.5);
let count=0;
for(const angle of [0,30,90,135,180,270])for(const x of [0,.5,1])for(const y of [0,.5,1])for(const flip of [false,true]){
  const c=g.cropGeometry(4000,3000,1.6,1,{rotation:angle,cropX:x,cropY:y,cropZoom:1.5});
  for(const px of [-.8,.8])for(const py of [-.5,.5]){
    assert.ok(Math.abs((Math.cos(c.angle)*px+Math.sin(c.angle)*py)*(flip?-1:1)-c.offsetX)<=c.drawWidth/2+1e-8);
    assert.ok(Math.abs(-Math.sin(c.angle)*px+Math.cos(c.angle)*py-c.offsetY)<=c.drawHeight/2+1e-8);count++;
  }
}
console.log('PASS: '+count+' crop corner checks, native dimensions and drag/flip checks.');
