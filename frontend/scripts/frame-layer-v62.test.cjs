// Run from frontend: node scripts/frame-layer-v62.test.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');
const old=require.extensions['.ts'];require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {frameId,migrateFrame,setFrameLayer}=require('../src/layouts/frame-layer.ts');
const {drawFrameLayer}=require('../src/layouts/frame-layer-render.ts');
const {FRAME_PRESETS}=require('../src/layouts/editor-presets.ts');
const {applyEditableCommands}=require('../src/features/gemini/editorToolAdapter.ts');
const photo={id:'photo',z:1},text={id:'text',kind:'text',value:'Hi',z:2},legacy={id:'old',kind:'sticker',value:'x'};
const initial=[text,legacy];let count=0;
for(const preset of FRAME_PRESETS.filter(x=>x.id!=='none')){
 const next=migrateFrame([photo],initial,preset.id);assert.equal(next.length,3);const f=next[2];assert.equal(frameId(f),preset.id);assert.ok(f.z>4);assert.equal(migrateFrame([photo],next,preset.id),next);assert.equal(initial.length,2);
 const moved=next.map(l=>l.id===f.id?{...l,z:0}:l);const changed=setFrameLayer([photo],moved,'gold');assert.equal(changed[2].z,0);assert.equal(frameId(changed[2]),'gold');assert.equal(setFrameLayer([photo],changed,'none').length,2);
 assert.throws(()=>setFrameLayer([photo],moved.map(l=>l.id===f.id?{...l,locked:true}:l),'none'));
 assert.equal(frameId(JSON.parse(JSON.stringify(f))),preset.id);
 let depth=0;let draws=0;const ctx=new Proxy({},{get:(t,k)=>k==='save'?()=>depth++:k==='restore'?()=>depth--:()=>draws++,set:()=>true});
 drawFrameLayer(ctx,preset.id,1080,1440);assert.equal(depth,0);assert.ok(draws>0);count++;
}
const comp={layers:[photo],creative:[text],frame:'simple',background:{type:'transparent',color:'#fff',url:'',assetId:null},groupFilter:'original'};
let next=applyEditableCommands(comp,[{executor:'FRONTEND',tool:'SET_FRAME',arguments:{frame:'film'}}],null);assert.equal(next.frame,'none');assert.equal(frameId(next.creative[1]),'film');assert.equal(comp.frame,'simple');assert.equal(comp.creative.length,1);
next=applyEditableCommands(next,[{executor:'FRONTEND',tool:'SET_FRAME',arguments:{frame:'none'}}],null);assert.equal(next.creative.length,1);
require.extensions['.ts']=old;console.log(`PASS: ${count} frame presets; migration, rank, replacement, lock, serialization, render and Gemini adapter.`);
