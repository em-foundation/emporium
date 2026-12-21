#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { register } = require('./register-hardware.cjs');
const { portRecord, validateConfig, resolveInventory } = require('./discover-hardware.cjs');

const ports = [
  portRecord('/dev/serial/by-id/mock-jlink-if00','/dev/ttyACM0',{
    ID_USB_VENDOR_ID:'1366',ID_USB_MODEL_ID:'1069',ID_USB_SERIAL_SHORT:'001234567890',ID_USB_MODEL:'J-Link',ID_USB_INTERFACE_NUM:'00'}),
  portRecord('/dev/serial/by-id/mock-jlink-if02','/dev/ttyACM1',{
    ID_USB_VENDOR_ID:'1366',ID_USB_MODEL_ID:'1069',ID_USB_SERIAL_SHORT:'001234567890',ID_USB_MODEL:'J-Link',ID_USB_INTERFACE_NUM:'02'}),
  portRecord('/dev/serial/by-id/mock-xds-if00','/dev/ttyACM2',{
    ID_USB_VENDOR_ID:'0451',ID_USB_MODEL_ID:'bef3',ID_USB_SERIAL_SHORT:'L400ABCD',ID_USB_MODEL:'XDS110',ID_USB_INTERFACE_NUM:'00'})
];
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'register-hardware-test-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  return path.join(dir,'hardware-boards.json');
}
function answers(...values) {
  return async () => {
    assert.ok(values.length, 'Unexpected extra prompt');
    return values.shift();
  };
}
const quiet = () => {};
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));

test('create registry from actual discovery fields, with compatible board selection', async t => {
  const file=fixture(t), log=[];
  const record=await register(file,answers('1','2','1','nRF54 DK onboard J-Link','yes'),s=>log.push(s),()=>ports);
  assert.deepEqual(record,{
    board:'nordic.nrf54://NRF54L15_DK',probeType:'jlink',probeSerial:'1234567890',
    usbId:'1366:1069',consoleInterface:'00',physicalProbeModel:'nRF54 DK onboard J-Link'
  });
  assert.deepEqual(read(file),{schemaVersion:1,boards:[record]});
  assert.equal(fs.statSync(file).mode & 0o777,0o600);
  assert.equal(resolveInventory(ports,validateConfig(read(file)))[0].status,'FOUND');
  assert.ok(!log.some(s=>s.includes('LP_EM_CC2340R5')));
});
test('append another probe without altering original registration or extra fields', async t => {
  const file=fixture(t);
  await register(file,answers('1','1','1','','y'),quiet,()=>ports);
  const old=read(file); old.note='preserve this'; fs.writeFileSync(file,JSON.stringify(old));
  const record=await register(file,answers('1','1','1','external XDS110','y'),quiet,()=>ports);
  assert.equal(record.board,'ti.cc23xx://LP_EM_CC2340R5');
  assert.equal(record.probeSerial,'L400ABCD');
  assert.deepEqual(read(file),{...old,boards:[...old.boards,record]});
  const noMore=await register(file,answers(),quiet,()=>ports);
  assert.equal(noMore,null);
});
test('cancel at any selection or final confirmation without creating a registry', async t => {
  const file=fixture(t);
  for (const a of [[''],['1',''],['1','1',''],['1','1','1','','n']]) {
    assert.equal(await register(file,answers(...a),quiet,()=>ports),null);
    assert.ok(!fs.existsSync(file));
  }
});
test('validate invalid menu input then select another UART',async t=>{
  const file=fixture(t);
  const record=await register(file,answers('0','1','99','1','2','','yes'),quiet,()=>ports);
  assert.equal(record.consoleInterface,'02');
});
test('reject ambiguous console identity without writing',async t=>{
  const file=fixture(t);
  await assert.rejects(register(file,answers('1','1','1',''),quiet,()=>[ports[0],ports[0]]),/ambiguous/);
  assert.ok(!fs.existsSync(file));
});
test('refuse if probe disappears or console path changes before save',async t=>{
  const file=fixture(t);
  for(const updated of [[],[{...ports[0],resolvedPort:'/dev/ttyACM9'},ports[1]]]){
    let count=0;
    await assert.rejects(register(file,answers('1','1','1','','y'),quiet,()=>count++?updated:ports),/missing|changed/);
    assert.ok(!fs.existsSync(file));
    assert.ok(!fs.existsSync(file+'.lock'));
  }
});
test('refuse to overwrite concurrent changes or invalid registry',async t=>{
  const file=fixture(t);
  const ask=answers('1','1','1','','y');
  const changed=JSON.stringify({schemaVersion:1,boards:[],note:'external edit'});
  await assert.rejects(register(file,async q=>{
    const a=await ask(q);
    if(q.startsWith('Save')) fs.writeFileSync(file,changed);
    return a;
  },quiet,()=>ports),/Registry changed/);
  assert.equal(fs.readFileSync(file,'utf8'),changed);
  fs.writeFileSync(file,'invalid json');
  await assert.rejects(register(file,answers(),quiet,()=>ports),SyntaxError);
  assert.equal(fs.readFileSync(file,'utf8'),'invalid json');
});
