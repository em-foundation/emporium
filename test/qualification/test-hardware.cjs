#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readProbeProvenance, readProgrammerVersion, args, boardSelectionMode, selectBoards, selectCaseIds } = require('./qualify-hardware.cjs');
const { portRecord, validateConfig, resolveInventory } = require('./discover-hardware.cjs');

test('J-Link firmware build and software version are distinct', () => {
  const log = [
    'SEGGER J-Link Commander V9.82 (Compiled Sep 30 2026 12:56:42)',
    'DLL version V9.82, compiled Sep 30 2026 12:55:58',
    'Firmware: J-Link OB-nRF5340-NordicSemi compiled Jun 11 2026 13:12:28',
    'Hardware version: V1.00', 'S/N: 1234567890'
  ].join('\n');
  const p=readProbeProvenance('jlink',log,'Nordic DK onboard J-Link');
  assert.equal(p.physicalProbeModel,'Nordic DK onboard J-Link');
  assert.equal(p.reportedModel,'J-Link OB-nRF5340-NordicSemi');
  assert.equal(p.firmwareBuild,'Jun 11 2026 13:12:28');
  assert.equal(p.firmwareVersion,null);
  assert.equal(p.programmerSoftwareVersion,'9.82');
  assert.equal(p.dllVersion,'9.82');
  assert.equal(p.hardwareVersion,'V1.00');
  assert.equal(readProgrammerVersion('jlink',log),'9.82');
});

test('XDS110 firmware version is not the DSLite version', () => {
  const log='Device Name:   XDS110 Embed with CMSIS-DAP\r\nVersion:       3.0.0.38\r\nSerial Num:    L400ABCD\r\nMode:          Runtime\r\n';
  const p=readProbeProvenance('xds110',log,'External LaunchPad');
  assert.equal(p.reportedModel,'XDS110 Embed with CMSIS-DAP');
  assert.equal(p.firmwareVersion,'3.0.0.38');
  assert.equal(p.programmerSoftwareVersion,null);
  assert.equal(readProgrammerVersion('xds110','DSLite version 12.1.0'),'12.1.0');
  assert.equal(readProgrammerVersion('xds110',log),null);
  assert.equal(readProbeProvenance('jlink','').firmwareBuild,null);
});

test('registration associates UART by probe serial, not USB model', () => {
  const rec=validateConfig({schemaVersion:1,boards:[
    {board:'nordic.nrf52://NRF52_DK',probeType:'jlink',probeSerial:'1234567890',usbId:'1366:1061',consoleInterface:'00',physicalProbeModel:'Nordic DK'},
    {board:'ti.cc23xx://LP_EM_CC2340R5',probeType:'xds110',probeSerial:'L400ABCD',usbId:'0451:bef3',consoleInterface:'00'}
  ]});
  const port=(type,n,iface,serial,vendor,product,model)=>portRecord('/dev/serial/by-id/mock-'+type+'-if'+iface,'/dev/ttyACM'+n,
    {ID_USB_VENDOR_ID:vendor,ID_USB_MODEL_ID:product,ID_USB_SERIAL_SHORT:serial,ID_USB_MODEL:model,ID_USB_INTERFACE_NUM:iface});
  const ports=[
    port('jlink',0,'00','001234567890','1366','1061','J-Link'),
    port('jlink',1,'02','001234567890','1366','1061','J-Link'),
    port('xds',2,'00','L400ABCD','0451','bef3','XDS110'),
    port('xds',3,'03','L400ABCD','0451','bef3','XDS110')
  ];
  const results=resolveInventory(ports,rec);
  assert.deepEqual(results.map(b=>b.status),['FOUND','FOUND']);
  assert.deepEqual(results.map(b=>b.resolvedPort),['/dev/ttyACM0','/dev/ttyACM2']);
  assert.equal(results[0].physicalProbeModel,'Nordic DK');
  assert.equal(results[1].physicalProbeModel,null);
  assert.equal(resolveInventory(ports.slice(1),rec)[0].status,'CONFLICT');
  assert.equal(resolveInventory(ports.slice(2),rec)[0].status,'MISSING');
  assert.equal(resolveInventory([...ports,ports[0]],rec)[0].status,'CONFLICT');
  assert.ok(resolveInventory(ports,[]).every(b=>b.status==='UNREGISTERED'));
  assert.throws(()=>validateConfig({schemaVersion:1,boards:[{...rec[0],physicalProbeModel:42}]}));
});

test('explicit multiple board and case selection; confirmation required',()=>{
  const o=args(['--board','NRF52_DK','--board','LP_EM_CC2340R5','--case','HelloP','--confirm-flash']);
  assert.deepEqual(o.boards,['NRF52_DK','LP_EM_CC2340R5']);
  assert.deepEqual(o.ids,['HelloP']);
  assert.throws(()=>args(['--board','NRF52_DK']));
  assert.throws(()=>args(['--board','NRF52_DK','--all','--confirm-flash']));
  assert.throws(()=>args(['--board','NRF52_DK','--board','NRF52_DK','--confirm-flash']));
});

test('explicit all cases is equivalent to omission; mixed selections rejected',()=>{
  const parse=(...opts)=>args(['--board','NRF52_DK','--confirm-flash',...opts]);
  const all=selectCaseIds(parse('--case','all'));
  assert.equal(all.length,16);
  assert.equal(new Set(all).size,16);
  assert.deepEqual(all,selectCaseIds(parse()));
  assert.deepEqual(selectCaseIds(parse('--case','EmptyP','--case','HelloP')),['EmptyP','HelloP']);
  for(const opts of [['--case','all','--case','HelloP'],['--case','HelloP','--case','all'],['--case','all','--case','all']]){
    assert.throws(()=>parse(...opts));
  }
});

test('all-found board selection excludes missing, conflicted and unregistered probes',()=>{
  const b=(board,probeSerial,status)=>({board,probeSerial,status,probeType:'jlink',setup:board.split('://')[0]+'://flash-llvm'});
  const found=b('nordic.nrf52://NRF52_DK','1','FOUND');
  const missing=b('nordic.nrf54://NRF54L15_DK','2','MISSING');
  const conflict=b('nordic.nrf52://NRF52_DK','3','CONFLICT');
  const inventory={boards:[found,missing,conflict,{status:'UNREGISTERED',probeSerial:'4'}]};
  const parse=(...opts)=>args([...opts,'--confirm-flash']);
  const connected=parse('--board','all','--case','all');
  assert.deepEqual(selectBoards(connected,inventory),[found]);
  const second={...missing,status:'FOUND'};
  assert.deepEqual(selectBoards(connected,{boards:[found,second]}),[found,second]);
  const defaults=parse();
  assert.equal(boardSelectionMode(defaults),'all-found');
  assert.equal(boardSelectionMode(connected),'all-found');
  assert.equal(boardSelectionMode(parse('--all')),'all-registered');
  assert.equal(boardSelectionMode(parse('--board','NRF52_DK')),'explicit');
  assert.deepEqual(selectBoards(defaults,inventory),[found]);
  assert.deepEqual(selectBoards(defaults,{boards:[found,second]}),[found,second]);
  assert.deepEqual(selectCaseIds(defaults),selectCaseIds(connected));
  assert.equal(selectCaseIds(defaults).length,16);
  assert.deepEqual(selectCaseIds(parse('--case','HelloP')),['HelloP']);
  assert.deepEqual(selectBoards(parse('--case','HelloP'),inventory),[found]);
  assert.throws(()=>args([]),/confirm-flash/);
  assert.throws(()=>args(['--case','HelloP']),/confirm-flash/);
  assert.throws(()=>selectBoards(defaults,{boards:[missing,conflict]}),/No selected registered boards/);
  assert.throws(()=>selectBoards(connected,{boards:[missing,conflict]}),/No selected registered boards/);
  assert.throws(()=>selectBoards(parse('--all'),inventory),/FOUND and supported/);
  assert.throws(()=>selectBoards(parse('--board','NRF54L15_DK'),inventory),/FOUND and supported/);
  assert.throws(()=>selectBoards(connected,{boards:[{...found,setup:'wrong'}]}),/FOUND and supported/);
  assert.throws(()=>selectBoards(connected,{boards:[found,found]}),/Duplicate selected probe/);
  assert.throws(()=>args(['--board','all']));
  for(const opts of [['--board','all','--board','NRF52_DK'],['--board','NRF52_DK','--board','all'],['--board','all','--all'],['--board','all','--board','all']]){
    assert.throws(()=>parse(...opts));
  }
  const strict=parse('--all','--case','all');
  assert.deepEqual(selectBoards(strict,{boards:[found]}),[found]);
  assert.equal(selectCaseIds(strict).length,16);
  assert.deepEqual(selectCaseIds(parse('--all','--case','HelloP')),['HelloP']);
});

const { frame, reportCount, analyzeCapture, prepareLoader } = require('./qualify-hardware.cjs');
const { cases, SOT, analyze } = require('./qualify-runtime.cjs');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const nrf54='nordic.nrf54://NRF54L15_DK';
const hello=cases.find(c=>c.id==='HelloP');
test('strict SOT is unconditional; old strict-sot switch is compatible',()=>{
  for (const board of ['NRF54L15_DK','NRF52_DK','LP_EM_CC2340R5']){
    assert.equal(args(['--board',board,'--confirm-flash']).strictSot,true);
    assert.equal(args(['--board',board,'--strict-sot','--confirm-flash']).strictSot,true);
  }
});
test('missing SOT always fails; no virtual prefix even with correct payload',()=>{
  const raw=Buffer.from('hello world\r\n\x04');
  assert.deepEqual(frame(raw,SOT),{offset:-1,frame:null});
  assert.throws(()=>analyzeCapture(hello,raw,frame(raw,SOT),analyze),/Missing fresh SOT/);
  // A prior extra argument must not re-enable the old exception.
  assert.equal(frame(raw,SOT,true).frame,null);
  const full=Buffer.concat([SOT,raw]);
  const strict=analyzeCapture(hello,full,frame(full,SOT),analyze);
  assert.equal(strict.sotObserved,true);
  assert.equal(strict.bytes,29);
  assert.equal(strict.rawBytes,29);
  assert.equal(strict.sha256,crypto.createHash('sha256').update(full).digest('hex'));
  for(const bad of [Buffer.alloc(0),Buffer.from('bad\r\n\x04'),Buffer.from('hello world\r\n'),Buffer.concat([raw,raw])]){
    assert.throws(()=>analyzeCapture(hello,bad,frame(bad,SOT),analyze));
    assert.throws(()=>{const partial=Buffer.concat([SOT,bad]);return analyzeCapture(hello,partial,frame(partial,SOT),analyze);});
  }
});
test('completion requires both observed SOT and EOT',()=>{
  const empty=cases.find(c=>c.id==='EmptyP'),raw=Buffer.from([4]);
  assert.throws(()=>analyzeCapture(empty,raw,frame(raw,SOT),analyze),/Missing fresh SOT/);
  const full=Buffer.concat([SOT,raw]);
  assert.equal(analyzeCapture(empty,full,frame(full,SOT),analyze).eot,true);
  assert.throws(()=>analyzeCapture(empty,SOT,frame(SOT,SOT),analyze));
});
test('continuous report count requires observed SOT; prior ASCII preserved',()=>{
  const c=cases.find(c=>c.id==='HelloBlinkerP');
  const raw=Buffer.from('0T00:00:00.200 hello world 0\r\n0T00:00:05.200 hello world 5\r\n');
  assert.equal(reportCount(frame(raw,SOT).frame,c),0);
  const full=Buffer.concat([SOT,raw]);
  assert.equal(reportCount(frame(full,SOT).frame,c),2);
  const prior=Buffer.from('previous output\r\n');
  const framed=frame(Buffer.concat([prior,full]),SOT);
  assert.equal(framed.offset,prior.length);
  assert.deepEqual(framed.frame,full);
  assert.throws(()=>frame(Buffer.concat([Buffer.from([4]),full]),SOT),/Non-text bytes/);
});
test('nRF54 loader permits only the merged pin-reset sequence',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'nrf54-loader-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const workspace=path.join(root,'workspace'), gen=path.join(workspace,'.emscript');
  const tools=path.join(root,'tools'), exe=path.join(tools,'segger-jlink/JLinkExe');
  const cmd='../nordic.nrf54/nordic.distro.nrf54/jlink-cmds', source=path.resolve(gen,cmd);
  const dir=path.join(root,'out');
  for(const d of [gen,path.dirname(exe),path.dirname(source),dir])fs.mkdirSync(d,{recursive:true});
  fs.writeFileSync(exe,'', {mode:0o700});
  fs.writeFileSync(path.join(gen,'load.sh'),exe+' -CommandFile '+cmd);
  const seq=['Device nRF54L15_M33','SelectInterface SWD','Speed 4000','Halt','Erase','LoadFile .out/main.out.hex','RSetType 2','Reset','Go','Exit'];
  const board={board:nrf54,probeType:'jlink',probeSerial:'1234567890'};
  const prepare=()=>prepareLoader(root,workspace,{'em.build.ToolsHome':tools},board,dir);
  fs.writeFileSync(source,seq.join('\n')+'\n');
  const loader=prepare();
  assert.ok(loader.args.includes(board.probeSerial));
  for (const bad of [seq.filter(s=>s!=='RSetType 2'),seq.map(s=>s==='RSetType 2'?'RSetType 0':s)]){
    fs.writeFileSync(source,bad.join('\n')+'\n');
    assert.throws(prepare,/J-Link command file has changed/);
  }
});
