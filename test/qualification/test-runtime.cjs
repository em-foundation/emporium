#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {cases,fixtures,analyze,decode,SOT}=require('./qualify-runtime.cjs');
const dir=process.argv[2];if(!dir)throw Error('Usage: node test-runtime.cjs <fixture directory>');
let count=0;
function test(name,fn){fn();console.log('PASS '+name);count++;}
function data(id){return fs.readFileSync(path.join(dir,id+'.bin'));}
function config(id){return cases.find(c=>c.id===id);}
for(const c of fixtures)test('fixture '+c.id,()=>analyze(c,data(c.id),5));
function reject(id,bytes,reason){assert.throws(()=>analyze(config(id),bytes,5),reason);}
function edit(id,a,b){const s=data(id);const i=s.indexOf(a);assert(i>=0);return Buffer.concat([s.subarray(0,i),Buffer.from(b),s.subarray(i+Buffer.byteLength(a))]);}
test('malformed SOT',()=>reject('HelloP',data('HelloP').subarray(1),/SOT/));
test('missing EOT',()=>reject('HelloP',data('HelloP').subarray(0,-1),/EOT/));
test('trailing data after EOT',()=>reject('HelloP',Buffer.concat([data('HelloP'),Buffer.from('x')]),/after EOT/));
test('wrong hello',()=>reject('HelloP',edit('HelloP','hello world','hello earth'),/Hello output/));
test('truncated binary',()=>assert.throws(()=>decode(Buffer.concat([SOT,Buffer.from([0x82,3])])),/Truncated/));
test('binary EOT payload is not EOT',()=>{const d=decode(Buffer.concat([SOT,Buffer.from([0x81,4,4])]));assert(d.eot);assert.deepEqual(d.records,[{type:'binary',width:1,value:4}]);});
test('binary CRLF expansion',()=>assert.deepEqual(decode(Buffer.concat([SOT,Buffer.from([0x82,13,13,10,4])])).records,[{type:'binary',width:2,value:0x0d0a}]));
test('wrong debug record',()=>{const b=data('DebugP');b[17]^=1;reject('DebugP',b,/Debug records/);});
test('unexpected debug EOT',()=>reject('DebugP',Buffer.concat([data('DebugP'),Buffer.from([4])]),/EOT/));
test('bad active CRC',()=>reject('ActiveRunnerP',edit('ActiveRunnerP','fcaf','0000'),/CoreMark CRCs/));
test('bad sleepy CRC',()=>reject('SleepyRunnerP',edit('SleepyRunnerP','72be','72bf'),/Sleepy CRCs/));
test('bad hello counter',()=>reject('HelloBlinkerP',edit('HelloBlinkerP','world 25','world 24'),/Hello counter/));
test('strict timing tolerance',()=>assert.throws(()=>analyze(config('HelloBlinkerP'),data('HelloBlinkerP'),1),/Timing interval/));
test('ticker firmware error',()=>reject('HelloBlinkerTickerP',edit('HelloBlinkerTickerP','errors: 0','errors: 1'),/reported errors/));
test('ticker missing transition',()=>reject('HelloBlinkerTickerP',edit('HelloBlinkerTickerP','Rate change ticker: Setting rate to 2x','Wrong transition'),/Missing\/malformed tick|Unexpected console line/));
test('ticker missing report',()=>reject('HelloBlinkerTickerP',data('HelloBlinkerTickerP').subarray(0,-74),/Truncated|tick/i));
test('scenario nonzero stopped count',()=>reject('ButtonScenario',edit('ButtonScenario','app: 0, sys: 0','app: 1, sys: 0'),/Stopped tickers/));
test('scenario wrong button response',()=>reject('ButtonScenario',edit('ButtonScenario','Long button press: Stopping app/sys tickers','Long button press: ignored'),/Unexpected console line/));
for(const c of cases.filter(c=>c.kind==='completion'))test('synthetic completion '+c.id,()=>analyze(c,Buffer.concat([SOT,Buffer.from([4])]),5));

 // Reconstruct GC's two observed nRF54 captures from the pasted text.
 // SOT is supplied here for the strict shared verifier; hardware captures
 // without SOT are handled independently by qualify-hardware.cjs.
function alignedCapture(id,rows,changes){
 const lines=[id==='HelloBlinkerTickerP'?'Ex02_HelloBlinkerTickerP program startup':'Ex03_HelloBlinkerTickerButtonP program startup'];
 const button=id==='HelloBlinkerTickerButtonP';
 const bounds={1:[1,2],2:[3,5],4:[6,10]};
 let rate=1;
 const status=()=>{
  if(button)lines.push('Button effects:','... short press (>10 ms): cycle through rates (1,2,4,8x)','... long press (>2 s): stop led tickers');
  lines.push('Current rate '+rate+'x','... should print every ~5s','... app ticks should be '+bounds[rate][0]+'..'+(bounds[rate][0]+1),'... sys ticks should be '+bounds[rate][1]+'..'+(bounds[rate][1]+1));
 };
 status();
 for(let i=0;i<=rows.length;i++){
  if(changes.includes(i)){
   rate*=2;lines.push('Rate change ticker: Setting rate to '+rate+'x');status();
  }
  if(i===rows.length)break;
  const [stamp,app,sys]=rows[i];
  const flags=(v,min)=>v<min||v>min+1?'*':'';
  lines.push('0T00:'+stamp+' Print tick {rate: '+rate+'x, ticks: {app: '+app+flags(app,bounds[rate][0])+', sys: '+sys+flags(sys,bounds[rate][1])+'}, errors: 0}');
 }
 return Buffer.concat([SOT,Buffer.from('\r\n'+lines.join('\r\n')+'\r\n')]);
}
const aligned02=[
 ['06:45.008',1,0],['06:50.008',1,3],['06:55.000',2,2],['07:00.016',2,3],
 ['07:05.008',3,5],['07:10.008',3,5],['07:15.016',4,5],['07:20.008',3,5],
 ['07:25.008',3,5],['07:30.016',4,5],['07:35.008',3,5],['07:40.008',3,5],
 ['07:45.016',4,5],['07:50.008',3,5],['07:55.008',3,5]];
const aligned03=[
 ['08:00.016',1,1],['08:05.008',3,5],['08:10.008',3,5],['08:15.016',4,5],
 ['08:20.008',3,5],['08:25.008',3,5],['08:30.016',4,5],['08:35.008',3,5],
 ['08:40.008',3,5],['08:45.016',4,5],['08:50.008',3,5],['08:55.008',3,5],
 ['09:00.016',4,5],['09:05.008',6,10],['09:10.008',7,10]];
test('nRF54 observed Ex02 aligned transition after four reports',()=>{
 const m=analyze(config('HelloBlinkerTickerP'),alignedCapture('HelloBlinkerTickerP',aligned02,[4]),5).metrics;
 assert.deepEqual(m.automaticTransitionBoundariesMs,[420000]);
 assert.equal(m.ticks.length,15);assert.equal(m.errors,0);
});
test('nRF54 observed Ex03 aligned transitions after one and thirteen reports',()=>{
 const m=analyze(config('HelloBlinkerTickerButtonP'),alignedCapture('HelloBlinkerTickerButtonP',aligned03,[1,13]),5).metrics;
 assert.deepEqual(m.automaticTransitionBoundariesMs,[480000,540000]);
 assert.equal(m.ticks.length,15);assert.equal(m.errors,0);
});
test('rate change may precede co-scheduled print',()=>{
 const rows=aligned02.map(r=>[...r]);rows[3]=['07:00.016',2,3];
 const m=analyze(config('HelloBlinkerTickerP'),alignedCapture('HelloBlinkerTickerP',rows,[3]),5).metrics;
 assert.equal(m.ticks[3].rate,2);assert.deepEqual(m.automaticTransitionBoundariesMs,[420000]);
});
test('rate change may precede first print at minute boundary',()=>{
 const rows=aligned03.map(r=>[...r]);
 const m=analyze(config('HelloBlinkerTickerButtonP'),alignedCapture('HelloBlinkerTickerButtonP',rows,[0,13]),5).metrics;
 assert.equal(m.ticks[0].rate,2);assert.deepEqual(m.automaticTransitionBoundariesMs,[480000,540000]);
});
test('reject misplaced transition with otherwise valid rate/count/status',()=>{
 const rows=aligned02.map(r=>[...r]);rows[3]=['07:00.016',1,2];rows[4]=['07:05.008',1,2];
 reject('HelloBlinkerTickerP',alignedCapture('HelloBlinkerTickerP',rows,[5]),/Rate transition not adjacent/);
});
test('reject missing aligned report',()=>{
 const rows=aligned02.map(r=>[...r]);rows[6]=['07:20.008',4,5];
 reject('HelloBlinkerTickerP',alignedCapture('HelloBlinkerTickerP',rows,[4]),/Missing or duplicate aligned print slot/);
});
test('reject missing automatic transition even with valid stable counts',()=>{
 const rows=aligned02.map(r=>[r[0],2,3]);
 reject('HelloBlinkerTickerP',alignedCapture('HelloBlinkerTickerP',rows,[]),/Missing, duplicate or misplaced automatic rate transition/);
});
test('reject incorrect stable counts after aligned transition',()=>{
 const rows=aligned02.map(r=>[...r]);rows[7]=['07:20.008',1,5];
 reject('HelloBlinkerTickerP',alignedCapture('HelloBlinkerTickerP',rows,[4]),/Stable tick count/);
});

console.log(count+' tests passed');
