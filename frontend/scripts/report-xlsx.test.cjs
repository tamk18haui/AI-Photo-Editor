// Run from frontend: node scripts/report-xlsx.test.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript');
const src=fs.readFileSync(path.join(__dirname,'../src/pages/report-xlsx.ts'),'utf8');
const out=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText;
const ex={};vm.runInNewContext(out,{exports:ex,TextEncoder,Uint8Array,DataView,Number,Math});
const b=Buffer.from(ex.makeWorkbook([{name:'Tổng hợp',rows:[['Chỉ tiêu','Giá trị'],['Tiếng Việt & < >',42],['=1+1',7]]},{name:'AI',rows:[['Tên','Giá trị'],['Làm nét',2]]}]));
let pos=0;const files={};while(b.readUInt32LE(pos)===0x04034b50){const n=b.readUInt16LE(pos+26),e=b.readUInt16LE(pos+28),size=b.readUInt32LE(pos+18);const name=b.subarray(pos+30,pos+30+n).toString();const start=pos+30+n+e;files[name]=b.subarray(start,start+size).toString();pos=start+size;}
assert.equal(b.readUInt32LE(pos),0x02014b50);assert.equal(b.readUInt32LE(b.length-22),0x06054b50);
assert.ok(files['xl/workbook.xml'].includes('Tổng hợp'));assert.ok(files['xl/worksheets/sheet1.xml'].includes('Tiếng Việt &amp; &lt; &gt;'));assert.ok(files['xl/worksheets/sheet1.xml'].includes('<v>42</v>'));assert.ok(files['xl/worksheets/sheet1.xml'].includes('=1+1'));assert.ok(!files['xl/worksheets/sheet1.xml'].includes('<f>'));assert.ok(files['xl/worksheets/sheet2.xml'].includes('Làm nét'));
console.log('PASS: XLSX structure, Vietnamese, number cells, safe inline strings, multiple sheets.');
