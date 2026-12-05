// Isolated visual review. All API requests are fulfilled with fixtures.
import { mkdir, writeFile } from 'node:fs/promises';
const targets=await (await fetch('http://127.0.0.1:9229/json')).json();
const socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>socket.addEventListener('open',r,{once:true}));
let sequence=0;const pending=new Map();const errors=[];
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
const project={id:1,name:'Bộ ảnh mùa xuân',canvasWidth:1122,canvasHeight:1402,thumbnailUrl:'/lumina-auth-slide-1.png',createdAt:'2026-12-06T00:00:00',updatedAt:'2026-12-06T00:00:00'};
socket.addEventListener('message',async ({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p?.reject(m.error):p?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);else if(m.method==='Fetch.requestPaused'){
 const {requestId,request}=m.params;const path=new URL(request.url).pathname;let body={};
 if(path.endsWith('/state'))body={n1Editor:{activeAssetId:1},stateVersion:1};
 else if(path.includes('/assets/'))body={assetId:1,url:'/lumina-auth-slide-1.png',originalFileName:'Ảnh mẫu.png'};
 else if(path.endsWith('/versions'))body=[{versionId:1,projectId:1,label:'Ảnh gốc',createdAt:'2026-12-06T00:00:00'}];
 else if(path.endsWith('/projects'))body={items:[project],totalElements:1,totalPages:1,page:0,size:12};
 else if(path.endsWith('/projects/1'))body=project;
 await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(body)).toString('base64')});
}});
await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*/api/*'}]});
await send('Page.addScriptToEvaluateOnNewDocument',{source:"if(location.origin==='http://127.0.0.1:5175')sessionStorage.setItem('lumina_access_token','visual-review-fixture');"});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
const outputDir=`ui-review/run-${Date.now()}`;
await mkdir(outputDir,{recursive:true});
async function capture(name){await pause(800);const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${outputDir}/${name}.png`,Buffer.from(shot.data,'base64'));return evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,canvas:document.querySelector(".n1-layer-stage-shell")?.getBoundingClientRect().width})');}
const report=[];
for(const width of [1440,390,768]){
 await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
 for(const [name,path] of [['home','/'],['projects','/projects'],['editor','/editor/1'],['login','/login'],['forgot','/forgot-password'],['reset','/reset-password']]){
  await send('Page.navigate',{url:'http://127.0.0.1:5175'+path});await pause(2000);
  report.push({page:name,...await capture(`${name}-${width}`)});
  if(name==='editor'){
   await evaluate("document.querySelector('.studio-checkpoints').click()");report.push({page:'checkpoints',...await capture(`checkpoints-${width}`)});
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
   if(await evaluate("!!document.querySelector('.n1-versions-panel')"))throw Error('Escape did not close checkpoint dialog');
   for(const label of ['Ánh sáng & màu','Bộ lọc','Xóa & thay nền','Khung ảnh','Trợ lý AI']){
    await evaluate(`[...document.querySelectorAll('.lv3-rail-item')].find(b=>b.title===${JSON.stringify(label)}).click()`);
    await pause(80);
    if(await evaluate("document.querySelector('.lv3-toolbox-title h2').textContent")!==label)throw Error('Wrong tool panel: '+label);
   }
   await evaluate("[...document.querySelectorAll('.lv3-rail-item')].find(b=>b.title==='Chữ & đồ họa').click()");
   await evaluate("document.querySelector('.v42-add-text').click()");
   report.push({page:'text',...await capture(`text-${width}`)});
  }
 }
}
console.log(JSON.stringify({outputDir,report,errors},null,2));
await send('Browser.close');socket.close();
