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
test('ticker missing transition',()=>reject('HelloBlinkerTickerP',edit('HelloBlinkerTickerP','Rate change ticker: Setting rate to 2x','Wrong transition'),/Unexpected console line/));
test('ticker missing report',()=>reject('HelloBlinkerTickerP',data('HelloBlinkerTickerP').subarray(0,-74),/Truncated|tick/));
test('scenario nonzero stopped count',()=>reject('ButtonScenario',edit('ButtonScenario','app: 0, sys: 0','app: 1, sys: 0'),/Stopped tickers/));
test('scenario wrong button response',()=>reject('ButtonScenario',edit('ButtonScenario','Long button press: Stopping app/sys tickers','Long button press: ignored'),/Unexpected console line/));
for(const c of cases.filter(c=>c.kind==='completion'))test('synthetic completion '+c.id,()=>analyze(c,Buffer.concat([SOT,Buffer.from([4])]),5));
console.log(count+' tests passed');
