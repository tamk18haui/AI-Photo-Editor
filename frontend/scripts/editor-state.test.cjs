// Run from frontend: node scripts/editor-state.test.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
function load(name,imports={}) {
 const src=fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
 const compiled=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText;
 const ex={};vm.runInNewContext(compiled,{exports:ex,require:n=>{if(!(n in imports))throw Error(n);return imports[n];},TextEncoder});return ex;
}
const h=load('layouts/editor-history.ts');
const snapshot=i=>JSON.stringify({layers:[{assetId:1,x:i}],creative:[],background:{type:'transparent'},frame:'none',groupFilter:'original'});
const packed=h.packHistory(Array.from({length:30},(_,i)=>snapshot(i)),[snapshot(40)]);
assert.equal(packed.past.length,20);assert.equal(packed.past[0].layers[0].x,10);assert.equal(packed.past.at(-1).layers[0].x,29);assert.equal(packed.future.length,1);
assert.equal(h.readHistory(packed.past).length,20);assert.equal(h.readHistory([null,{},'bad']).length,0);
const large=JSON.stringify({layers:[],creative:[{value:'á'.repeat(100000)}],background:{},frame:'none'});
assert.equal(h.packHistory([large],[]).past.length,0);
let store={schemaVersion:1,objects:[{assetId:9}],n1Composition:{layers:[]},n1Editor:{}};
let active=0,max=0,fail=false;
const delay=()=>new Promise(r=>setTimeout(r,3));
const fake={get:async()=>{await delay();return{data:JSON.parse(JSON.stringify(store))};},put:async(_url,data)=>{active++;max=Math.max(max,active);try{await delay();if(fail){fail=false;throw Error('simulated');}store=JSON.parse(JSON.stringify(data));return{data:{stateVersion:1}};}finally{active--;}}};
const api=load('services/editorStateApi.ts',{'./apiClient':{apiClient:fake}}).editorStateApi;
(async()=>{
 await Promise.all([api.update(1,s=>({...s,n1Composition:{layers:[{assetId:2}]}})),api.update(1,s=>({...s,n1Editor:{ratio:'1:1'}}))]);
 assert.equal(max,1);assert.equal(store.n1Composition.layers[0].assetId,2);assert.equal(store.n1Editor.ratio,'1:1');assert.equal(store.objects[0].assetId,9);
 fail=true;const rejected=api.update(1,s=>({...s,n1Editor:{ratio:'bad'}}));const next=api.update(1,s=>({...s,n1Editor:{ratio:'4:3'}}));await assert.rejects(rejected);await next;assert.equal(store.n1Editor.ratio,'4:3');
 console.log('PASS: history cap/roundtrip, same-project save serialization, failure recovery, unrelated state preserved.');
})().catch(e=>{console.error(e);process.exitCode=1;});
