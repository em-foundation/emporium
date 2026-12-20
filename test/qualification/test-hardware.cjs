#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readProbeProvenance, readProgrammerVersion, args } = require('./qualify-hardware.cjs');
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
