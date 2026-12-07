const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const vm=require('node:vm');const cache={};
function load(name){if(cache[name])return cache[name];const exports={};cache[name]=exports;const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/layouts',name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(code,{exports,require:n=>load(n.replace('./','')),Math,Number});return exports;}
const f=load('crop-frame'),g=load('crop-geometry');let checks=0;
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`);
for(const [w,h] of [[4000,3000],[1080,2412],[2048,2048],[640,480],[480,640]])for(const rotation of [0,90,180,270])for(const flipped of [false,true]){
 const crop={rotation,flipped},size=f.orientedSize(w,h,rotation);
 for(const aspect of [null,1,3/4,4/3,9/16,16/9])for(const handle of ['n','s','e','w','nw','ne','sw','se','move'])for(const [dx,dy] of [[0,0],[size.w*.23,size.h*.19],[-size.w*.83,-size.h*.91],[size.w*2,-size.h*2]]){
  const r=f.centeredFrame(size,aspect??size.w/size.h),r0=f.resizeFrame(r,size,'se',-r.w*.3,-r.h*.3,aspect),r1=f.resizeFrame(r0,size,handle,dx,dy,aspect);
  assert.ok(r1.x>=-1e-7&&r1.y>=-1e-7&&r1.x+r1.w<=size.w+1e-7&&r1.y+r1.h<=size.h+1e-7&&r1.w>0&&r1.h>0);
  if(aspect)near(r1.w/r1.h,aspect);if(handle==='move'){near(r0.w,r1.w);near(r0.h,r1.h);}
  const p=f.cropFromFrame(w,h,r1,crop,'free'),round=f.frameFromCrop(w,h,{...crop,...p});for(const k of ['x','y','w','h'])near(round[k],r1[k],.002);
  const a=g.cropAspect(p.cropRatio,w,h,rotation),out=g.cropOutput(w,h,a,{...crop,...p});assert.ok(Math.abs(out.width-r1.w)<1.01&&Math.abs(out.height-r1.h)<1.01);checks++;
 }
}
const size={w:1080,h:2412};const r=f.resizeFrame({x:0,y:0,...size},size,'s',0,-827,null);near(r.h,1585);near(r.w,1080);near(r.y,0);
const locked=f.centeredFrame(size,3/4);const shrunk=f.resizeFrame(locked,size,'se',-100,-100,3/4);near(shrunk.w/shrunk.h,3/4);near(shrunk.x,locked.x);near(shrunk.y,locked.y);
console.log('PASS: '+checks+' frame resize/move/rotation/flip/round-trip cases; free edge and locked corner checks.');
