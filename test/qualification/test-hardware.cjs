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


const { selectXdsConfig, selectXdsProbe, checkLoaderConfig, checkXdsDriverSerial } = require('./qualify-hardware.cjs');
const tiBoard='ti.cc23xx://LP_EM_CC2340R5';
const tiFile='../ti.cc23xx/ti.distro.cc23xx/CC2340R5.ccxml';
const template=fs.readFileSync(path.join(__dirname,'../../workspace/ti.cc23xx/ti.distro.cc23xx/CC2340R5.ccxml'),'utf8');
const nativeDevice=(i,id,version='3.0.0.38',mode='Runtime',pid='bef3')=>[
  '<<<< Device '+i+' >>>>','VID: 0x0451    PID: 0x'+pid,
  'Device Name:   XDS110 Embed with CMSIS-DAP','Version:       '+version,
  'Manufacturer:  Texas Instruments','Serial Num:    '+id,'Mode:          '+mode,'Configuration: Standard'
].join('\n');
const nativeLog=(...records)=>records.join('\n\n')+'\n\nFound '+records.length+(records.length===1?' device.':' devices.')+'\n';
test('native XDS110 selection uses requested device record irrespective of order',()=>{
  const a=nativeDevice(0,'L200ABCD','3.0.0.13'),b=nativeDevice(1,'L400ABCD');
  for(const log of [nativeLog(a,b),nativeLog(b,a).replace(/\n/g,'\r\n')]){
    const s=selectXdsProbe(log,'L400ABCD','0451:bef3');
    assert.equal(s.count,2);
    assert.equal(s.serial,'L400ABCD');
    assert.equal(readProbeProvenance('xds110',s.block).firmwareVersion,'3.0.0.38');
    assert.equal(readProbeProvenance('xds110',selectXdsProbe(log,'L200ABCD','0451:bef3').block).firmwareVersion,'3.0.0.13');
  }
  assert.equal(selectXdsProbe(nativeLog(b),'L400ABCD','0451:bef3').count,1);
});
test('native XDS110 selection rejects missing, duplicate, wrong mode, wrong USB ID and incomplete inventory',()=>{
  const a=nativeDevice(0,'L200ABCD'),b=nativeDevice(1,'L400ABCD');
  for(const log of [
    nativeLog(a),nativeLog(a,nativeDevice(1,'L200ABCD')),nativeLog(b,nativeDevice(0,'L400ABCD')),
    nativeLog(a,nativeDevice(1,'L400ABCD','3.0.0.38','DFU')),
    nativeLog(a,nativeDevice(1,'L400ABCD','3.0.0.38','Runtime','bef4')),
    nativeLog(a,b).replace('Found 2 devices.','Found 3 devices.'),
    nativeLog(a,b).replace('Serial Num:    L400ABCD',''),
    nativeLog(a,b).replace('<<<< Device 1 >>>>','<<<< Device 0 >>>>'),
    nativeLog(a,b).replace('Found 2 devices.','')
  ])assert.throws(()=>selectXdsProbe(log,'L400ABCD','0451:bef3'));
  // A spare in DFU mode does not transfer its mode to the selected runtime probe.
  assert.equal(selectXdsProbe(nativeLog(nativeDevice(0,'L200ABCD','3.0.0.13','DFU'),b),'L400ABCD','0451:bef3').mode,'Runtime');
});
test('TI CCXML insertion preserves original configuration and rejects ambiguity',()=>{
  const chosen=selectXdsConfig(template,'L400ABCD');
  assert.match(chosen,/<property Type="choicelist" Value="1" id="Debug Probe Selection">/);
  assert.match(chosen,/<choice Name="Select by serial number" value="0">/);
  assert.match(chosen,/<property Type="stringfield" Value="L400ABCD" id="-- Enter the serial number"\/>/);
  assert.ok(chosen.indexOf('Debug Probe Selection')>chosen.indexOf('tixds510sec_ap.xml'));
  assert.ok(chosen.indexOf('Debug Probe Selection')<chosen.indexOf('Power Selection'));
  assert.equal(chosen.replace(/<property Type="choicelist" Value="1" id="Debug Probe Selection">[\s\S]*?<\/property>\s*/,''),
    template);
  for(const bad of ['short','<badXML>','L400 ABC','L400ABCD\n'])assert.throws(()=>selectXdsConfig(template,bad),/Invalid XDS110 serial/);
  for(const bad of [chosen,template.replace('Power Selection','Other'),template.replace('Power Selection','SEPK.POD_SERIAL'),
    template.replace('<platform ','<connection id="extra"><platform ')])assert.throws(()=>selectXdsConfig(bad,'L400ABCD'));
});
test('TI loader uses case-local selected configuration, hashes it, and keeps original',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'ti-loader-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const workspace=path.join(root,'workspace'),gen=path.join(workspace,'.emscript');
  const tools=path.join(root,'tools'),exe=path.join(tools,'ti-uniflash/dslite-Cortex_M0P.sh');
  const source=path.resolve(gen,tiFile),dir=path.join(root,'out');
  for(const d of [gen,path.dirname(exe),path.dirname(source),dir])fs.mkdirSync(d,{recursive:true});
  fs.writeFileSync(exe,'',{mode:0o700});
  fs.writeFileSync(path.join(path.dirname(exe),'xdsdfu'),'');
  fs.writeFileSync(path.join(gen,'load.sh'),exe+' -c '+tiFile+' .out/main.out');
  fs.writeFileSync(source,template);
  const board={board:tiBoard,probeType:'xds110',probeSerial:'L400ABCD'};
  const loader=prepareLoader(root,workspace,{'em.build.ToolsHome':tools},board,dir,{platform:'linux',arch:'x64'});
  assert.deepEqual(loader.args,['-c',path.join(dir,'CC2340R5-selected.ccxml'),'--log',path.join(dir,'dslite-detail.log'),'.out/main.out']);
  assert.equal(fs.readFileSync(source,'utf8'),template);
  assert.equal(fs.readFileSync(path.join(dir,'CC2340R5.ccxml'),'utf8'),template);
  assert.equal(fs.readFileSync(loader.effectiveConfig,'utf8'),selectXdsConfig(template,board.probeSerial));
  checkLoaderConfig(loader);
  fs.appendFileSync(loader.effectiveConfig,'\n');
  assert.throws(()=>checkLoaderConfig(loader),/Serial-selected TI configuration changed/);
  fs.writeFileSync(loader.effectiveConfig,selectXdsConfig(template,board.probeSerial));
  fs.appendFileSync(source,'\n');
  assert.throws(()=>checkLoaderConfig(loader),/Programmer configuration changed/);
});
test('DSLite detailed log must confirm successful assignment of requested serial only',()=>{
  const log=(serial,accepted=1)=>[
    '0x123 94 3 GTI C: JTAGData_AddVariableEx( 0x456, SEPK.POD_SERIAL, '+serial+' )',
    '0x123 94 3 GTI R: JTAGData_AddVariableEx( 0x456, SEPK.POD_SERIAL, '+serial+' ) = '+accepted
  ].join('\n');
  checkXdsDriverSerial(log('L400ABCD'),'L400ABCD');
  for(const bad of ['',log('L200ABCD'),log('L400ABCD',0),log('L400ABCD')+'\n'+log('L200ABCD')])
    assert.throws(()=>checkXdsDriverSerial(bad,'L400ABCD'),/DSLite log did not confirm/);
});
test('two registered TI probes can be selected by default without selecting a spare',()=>{
  const make=probeSerial=>({board:tiBoard,probeSerial,probeType:'xds110',status:'FOUND',setup:'ti.cc23xx://flash-llvm'});
  const a=make('L400ABCD'),b=make('L200ABCD');
  const inventory={boards:[a,b,{status:'UNREGISTERED',probeSerial:'L300ABCD',probeType:'xds110'}]};
  assert.deepEqual(selectBoards(args(['--confirm-flash']),inventory),[a,b]);
  assert.deepEqual(selectBoards(args(['--board','LP_EM_CC2340R5','--confirm-flash']),inventory),[a,b]);
});

test('short-serial XDS110 spare is discovered but not registered for flashing',()=>{
  const spare=portRecord('/dev/serial/by-id/mock-short-if00','/dev/ttyACM6',
    {ID_USB_VENDOR_ID:'0451',ID_USB_MODEL_ID:'bef3',ID_USB_SERIAL_SHORT:'L1234',
      ID_USB_MODEL:'XDS110',ID_USB_INTERFACE_NUM:'00'});
  const target=portRecord('/dev/serial/by-id/mock-target-if00','/dev/ttyACM4',
    {ID_USB_VENDOR_ID:'0451',ID_USB_MODEL_ID:'bef3',ID_USB_SERIAL_SHORT:'L400ABCD',
      ID_USB_MODEL:'XDS110',ID_USB_INTERFACE_NUM:'00'});
  const record={board:tiBoard,probeType:'xds110',probeSerial:'L400ABCD',usbId:'0451:bef3',consoleInterface:'00'};
  const inventory=resolveInventory([spare,target],validateConfig({schemaVersion:1,boards:[record]}));
  assert.deepEqual(inventory.map(r=>[r.probeSerial,r.status]),[['L400ABCD','FOUND'],['L1234','UNREGISTERED']]);
  assert.deepEqual(selectBoards(args(['--confirm-flash']),{boards:inventory}).map(r=>r.probeSerial),['L400ABCD']);
  const selected=selectXdsProbe(nativeLog(nativeDevice(0,'L1234','3.0.0.13'),nativeDevice(1,'L400ABCD')),
    'L400ABCD','0451:bef3');
  assert.equal(selected.count,2);
  assert.equal(readProbeProvenance('xds110',selected.block).firmwareVersion,'3.0.0.38');
  assert.throws(()=>validateConfig({schemaVersion:1,boards:[{...record,probeSerial:'L1234'}]}),/discovery-only/);
  assert.throws(()=>selectXdsConfig(template,'L1234'),/Invalid XDS110 serial/);
  for(const bad of ['', 'L12345678', 'L12 4', 'L12-4'])
    assert.throws(()=>portRecord('/dev/serial/by-id/invalid','/dev/ttyACM9',
      {ID_USB_VENDOR_ID:'0451',ID_USB_MODEL_ID:'bef3',ID_USB_SERIAL_SHORT:bad,
        ID_USB_MODEL:'XDS110',ID_USB_INTERFACE_NUM:'00'}),/Invalid XDS110 serial/);
});

test('named board type selects every FOUND instance in registry order',()=>{
  const make=(board,probeType,probeSerial,status='FOUND')=>({board,probeType,probeSerial,status,setup:board.split('://')[0]+'://flash-llvm'});
  const a=make(tiBoard,'xds110','L400ABCD'),b=make(tiBoard,'xds110','L200ABCD');
  const n=make(nrf54,'jlink','1234567890');
  const inv={boards:[a,n,b]};
  const select=(...opts)=>selectBoards(args([...opts,'--confirm-flash']),inv);
  assert.deepEqual(select('--board','LP_EM_CC2340R5'),[a,b]);
  assert.deepEqual(select('--board',tiBoard),[a,b]);
  assert.deepEqual(select('--board','NRF54L15_DK','--board',tiBoard),[n,a,b]);
  assert.throws(()=>select('--board',tiBoard,'--board','LP_EM_CC2340R5'),/Duplicate selected probe/);
  assert.throws(()=>select('--board','wrong'),/No uniquely identified/);
  const selectTi=args(['--board',tiBoard,'--confirm-flash']);
  assert.deepEqual(selectBoards(selectTi,{boards:[a,{...b,status:'MISSING'}]}),[a]);
  assert.deepEqual(selectBoards(selectTi,{boards:[{...a,status:'CONFLICT'},b]}),[b]);
  assert.throws(()=>selectBoards(selectTi,{boards:[{...a,status:'MISSING'},{...b,status:'MISSING'}]}),/FOUND and supported/);
  // Reproduce the reported nRF54 case: two registered instances, only one connected.
  const disconnected={...n,status:'MISSING'},present=make(nrf54,'jlink','9876543210');
  assert.deepEqual(selectBoards(args(['--board','NRF54L15_DK','--confirm-flash']),{boards:[disconnected,present]}),[present]);
  assert.throws(()=>selectBoards(args(['--all','--confirm-flash']),{boards:[disconnected,present]}),/FOUND and supported/);
  assert.throws(()=>selectBoards(args(['--board','NRF54L15_DK','--board',tiBoard,'--confirm-flash']),
    {boards:[disconnected,present,{...a,status:'MISSING'}]}),/FOUND and supported/);
});
test('probe selectors target a single registered instance or ordered subset',()=>{
  const make=(board,probeType,probeSerial,status='FOUND')=>({board,probeType,probeSerial,status,setup:board.split('://')[0]+'://flash-llvm'});
  const a=make(tiBoard,'xds110','L400ABCD'),b=make(tiBoard,'xds110','L200ABCD');
  const n=make(nrf54,'jlink','1234567890');
  const spare={probeType:'xds110',probeSerial:'L1234',status:'UNREGISTERED'};
  const inv={boards:[a,n,b,spare]};
  const select=(...opts)=>selectBoards(args([...opts,'--confirm-flash']),inv);
  assert.deepEqual(select('--probe',b.probeSerial),[b]);
  assert.deepEqual(select('--board',tiBoard,'--probe',a.probeSerial),[a]);
  assert.deepEqual(select('--board','all','--probe',a.probeSerial),[a]);
  assert.deepEqual(select('--probe',b.probeSerial,'--probe',n.probeSerial),[b,n]);
  assert.equal(boardSelectionMode(args(['--probe',b.probeSerial,'--confirm-flash'])),'explicit');
  assert.throws(()=>select('--board',nrf54,'--probe',a.probeSerial),/No uniquely selected/);
  assert.throws(()=>select('--board',nrf54,'--board',tiBoard,'--probe',a.probeSerial),/no selected probe/);
  assert.throws(()=>select('--probe',spare.probeSerial),/No uniquely selected/);
  assert.throws(()=>select('--probe','noexist0'),/No uniquely selected/);
  const missing={boards:[a,{...b,status:'MISSING'}]};
  assert.deepEqual(selectBoards(args(['--board',tiBoard,'--probe',a.probeSerial,'--confirm-flash']),missing),[a]);
  assert.throws(()=>selectBoards(args(['--probe',b.probeSerial,'--confirm-flash']),missing),/FOUND and supported/);
  const sameSerial=make(nrf54,'jlink','12345678');
  const crossType={boards:[sameSerial,make(tiBoard,'xds110','12345678')]};
  assert.throws(()=>selectBoards(args(['--probe','12345678','--confirm-flash']),crossType),/No uniquely selected/);
  assert.deepEqual(selectBoards(args(['--board',nrf54,'--probe','12345678','--confirm-flash']),crossType),[sameSerial]);
  for(const opts of [['--probe'],['--probe',''],['--probe','!bad'],['--probe',a.probeSerial,'--probe',a.probeSerial],['--all','--probe',a.probeSerial]])
    assert.throws(()=>args([...opts,'--confirm-flash']));
});

const {openocdLoadTemplate,openocdProbeInventory,checkOpenOcdLog}=require('./qualify-hardware.cjs');
function openocdFixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"openocd-loader-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const workspace=path.join(root,'workspace'), gen=path.join(workspace,'.emscript');
  const tools=path.join(root,'tools'), dir=path.join(root,'out');
  const helperDir=path.join(workspace,'ti.cc23xx/ti.distro.cc23xx');
  const repo=path.join(__dirname,'../..');
  for(const d of [gen,dir,helperDir,path.join(root,'scripts'),path.join(tools,'openocd/bin')])
    fs.mkdirSync(d,{recursive:true});
  for(const f of ['openocd-program.cjs','openocd-preflight.cjs','openocd-image.cjs'])
    fs.copyFileSync(path.join(repo,'workspace/ti.cc23xx/ti.distro.cc23xx',f),path.join(helperDir,f));
  fs.copyFileSync(path.join(repo,'scripts/provision-openocd.cjs'),path.join(root,'scripts/provision-openocd.cjs'));
  fs.writeFileSync(path.join(tools,'openocd/bin/openocd'),'',{mode:0o700});
  fs.writeFileSync(path.join(tools,'openocd/SHA256SUMS'),'fixture');
  const generated=path.join(gen,'load.sh');
  // Independently express the BuildC shell template instead of using the runner's generator.
  const expected=['#!/bin/sh','set -e','case "$0" in */*) cd "${0%/*}" ;; esac',
    "exec node ../ti.cc23xx/ti.distro.cc23xx/openocd-program.cjs .out/main.out --tools-home '"+tools+"'"].join('\n');
  fs.writeFileSync(generated,expected+'\n');
  const board={board:tiBoard,setup:'ti.cc23xx://flash-llvm',probeType:'xds110',probeSerial:'L400ABCD',usbId:'0451:bef3'};
  const props={'em.build.ToolsHome':tools};
  const host={platform:'linux',arch:'arm64'};
  return {root,workspace,gen,tools,dir,helperDir,generated,expected,board,props,host,
    prepare:(b=board,h=host,p=props)=>prepareLoader(root,workspace,p,b,dir,h)};
}
test('ARM64 OpenOCD route uses explicit serial, no UniFlash, exact generated template and helper hashes',t=>{
  const f=openocdFixture(t), loader=f.prepare();
  assert.equal(loader.type,'openocd');
  assert.equal(loader.exe,process.execPath);
  assert.equal(loader.cwd,f.gen);
  assert.deepEqual(loader.args,[path.join(f.helperDir,'openocd-program.cjs'),'.out/main.out','--tools-home',f.tools,'--serial',f.board.probeSerial]);
  assert.equal(loader.timeoutSeconds,270);
  assert.equal(Object.keys(loader.helperHashes).length,5);
  assert.equal(fs.readFileSync(path.join(f.dir,'generated-load.sh'),'utf8'),f.expected+'\n');
  assert.equal(loader.xdsdfu,undefined);
  assert.equal(loader.effectiveConfig,undefined);
  checkLoaderConfig(loader);
  fs.appendFileSync(path.join(f.helperDir,'openocd-image.cjs'),'\n');
  assert.throws(()=>checkLoaderConfig(loader),/OpenOCD helper or manifest changed/);
});
test('ARM64 loader rejects wrong host/template/board setup/serial, missing tools and wrong ToolsHome',t=>{
  const f=openocdFixture(t);
  assert.throws(()=>f.prepare(f.board,{platform:'linux',arch:'x64'}),/vetted template/);
  assert.throws(()=>f.prepare({...f.board,setup:'ti.cc23xx://sram-llvm'}),/flash-llvm/);
  assert.throws(()=>f.prepare({...f.board,usbId:'0451:bef4'}),/qualified XDS110/);
  assert.throws(()=>f.prepare({...f.board,probeSerial:'L1234'}),/eight-character/);
  assert.throws(()=>f.prepare(f.board,f.host,{'em.build.ToolsHome':'/other'}),/Unexpected ToolsHome/);
  for(const modified of [f.expected+'\necho altered',f.expected.replace('.out/main.out','other.elf'),f.expected.replace('exec node','node'),
    f.tools+'/-c ../ti.cc23xx/ti.distro.cc23xx/CC2340R5.ccxml .out/main.out']){
    fs.writeFileSync(f.generated,modified);
    assert.throws(()=>f.prepare(),/vetted OpenOCD template/);
  }
  fs.writeFileSync(f.generated,f.expected);
  fs.rmSync(path.join(f.tools,'openocd/bin/openocd'));
  assert.throws(()=>f.prepare(),/ENOENT/);
  assert.ok(openocdLoadTemplate("/has space/it's/tools").endsWith("'"+"/has space/it"+"'"+"\\"+"''"+"s/tools"+"'"));
});
test('OpenOCD sysfs preflight uniquely selects registered probe and records descriptor firmware',t=>{
  const f=openocdFixture(t),loader=f.prepare(),usb=path.join(f.root,'usb');
  const device=(loc,serial,pid='bef3',product='XDS110 (03.00.00.38) Embed with CMSIS-DAP')=>{
    const d=path.join(usb,loc);fs.mkdirSync(d,{recursive:true});
    for(const [name,value] of Object.entries({idVendor:'0451',idProduct:pid,serial,product}))fs.writeFileSync(path.join(d,name),value);
  };
  device('1-1','L200ABCD');device('1-2','L400ABCD');
  const {inventory,provenance}=openocdProbeInventory(loader,f.board,usb);
  assert.equal(inventory.selected.location,'1-2');
  assert.equal(provenance.firmwareVersion,'03.00.00.38');
  assert.equal(provenance.nativeProbeCount,2);
  assert.equal(provenance.enumerationSource,'linux-sysfs');
  fs.rmSync(path.join(usb,'1-2/product'));
  assert.equal(openocdProbeInventory(loader,f.board,usb).provenance.firmwareVersion,null);
  device('1-3','L400ABCD');
  assert.throws(()=>openocdProbeInventory(loader,f.board,usb),/exactly once/);
  fs.rmSync(path.join(usb,'1-3'),{recursive:true});
  fs.writeFileSync(path.join(usb,'1-2/idProduct'),'bef4');
  assert.throws(()=>openocdProbeInventory(loader,f.board,usb),/qualified/);
  fs.rmSync(path.join(usb,'1-2'),{recursive:true});
  assert.throws(()=>openocdProbeInventory(loader,f.board,usb),/exactly once/);
});
test('OpenOCD success evidence requires both serials, both target checks and ordered protection/program markers',()=>{
  const line='Info : Using CMSIS-DAPv2 interface with VID:PID=0x0451:0xbef3, serial=L400ABCD';
  const log=['Open On-Chip Debugger 0.12.0+dev-2761',line,'EM_CC2340_TARGET_OK',line,
    'EM_CC2340_TARGET_OK','EM_CC2340_PROTECTED_OK','EM_CC2340_PROTECTED_OK','EM_CC2340_PROGRAM_OK'].join('\n');
  checkOpenOcdLog(log,'L400ABCD');
  assert.equal(readProgrammerVersion('openocd',log),'0.12.0+dev-2761');
  for(const bad of [log.replace(line,'wrong'),log.replace('serial=L400ABCD','serial=L200ABCD'),
    log.replace('0xbef3','0xbef4'),log.replace('EM_CC2340_TARGET_OK',''),log.replace('EM_CC2340_PROTECTED_OK',''),
    log.replace('EM_CC2340_PROGRAM_OK',''),log+'\n'+line,log+'\nEM_CC2340_PROTECTED_OK'])
    assert.throws(()=>checkOpenOcdLog(bad,'L400ABCD'));
});
