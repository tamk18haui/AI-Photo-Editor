const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),vm=require('node:vm');
const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/layouts/creative-geometry.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const out={};vm.runInNewContext(code,{exports:out,Math,Number,JSON});
const presets={original:'none',bw:'grayscale(1)'};
assert.ok(!out.photoFilter({contrast:150},presets).includes('none'));assert.ok(out.photoFilter({contrast:150},presets).includes('contrast(150%)'));
assert.ok(out.photoFilter({brightness:0},presets).startsWith('brightness(0)'));assert.ok(out.photoFilter({preset:'bw'},presets).includes('grayscale(1)'));assert.ok(!out.photoFilter({blur:NaN,contrast:Infinity},presets).includes('NaN'));
let n=0;for(const aspect of [.5,1,1.5,2,3])for(const width of [100,300,1000])for(const brush of [1,4,50])for(const x of [0,30,80]){
 const points=[{x,y:10/aspect},{x:x+10,y:20/aspect},{x:x+15,y:30/aspect}];const g=out.makeInk(points,brush,width,aspect);const ink=out.readInk(g.value);assert.ok(ink);assert.ok(out.inkHit({...g,rotation:0},points[1],aspect,.1));assert.ok(!out.inkHit({...g,rotation:0},{x:300,y:300},aspect,.1));n++;
}
const dot=out.makeInk([{x:5,y:5}],4,500,1);assert.ok(out.readInk(dot.value));assert.ok(out.inkHit({...dot,rotation:0},{x:5,y:5},1,0));assert.equal(out.readInk('ink:bad'),null);
const b={x:.25,y:.2,width:.5,height:.6};let warp=0;for(let y=0;y<=1;y+=.02)for(let x=0;x<=1;x+=.02){assert.equal(out.warpSourceX(x,y,b,0),x);const v=out.warpSourceX(x,y,b,.38);assert.ok(v>=0&&v<=1);warp++;}assert.equal(out.warpSourceX(0,0,b,.38),0);assert.ok(out.warpSourceX(.65,.55,b,.38)>.65);
console.log(`PASS: CSS filter generation; ${n} stroke/hit tests; ${warp} face warp tests.`);
