#!/usr/bin/env node
'use strict';

// Read-only USB/UART discovery for local EM•porium qualification.
// A registered probe identifies the board by operator assertion, not MCU detection.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const DEFAULT_CONFIG = path.join(os.homedir(), '.config/emporium/hardware-boards.json');
const PORT_DIR = '/dev/serial/by-id';
const SUPPORTED = Object.freeze({
  'nordic.nrf52://NRF52_DK': 'jlink',
  'nordic.nrf54://NRF54L15_DK': 'jlink',
  'ti.cc23xx://LP_EM_CC2340R5': 'xds110',
});

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function serialKey(type, serial) {
  if (type === 'jlink') {
    check(typeof serial === 'string' && /^\d{1,12}$/.test(serial), 'Invalid J-Link serial');
    const key = serial.replace(/^0+(?=\d)/, '');
    check(key !== '0', 'Invalid zero J-Link serial');
    return key;
  }
  check(type === 'xds110' && typeof serial === 'string' &&
    /^[A-Za-z0-9]{1,8}$/.test(serial), 'Invalid XDS110 serial');
  return serial;
}
function key(type, serial) { return type + ':' + serialKey(type, serial); }
function parseProperties(text) {
  return Object.fromEntries(text.split(/\r?\n/).filter(l => l.includes('='))
    .map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
}
function portRecord(port, resolvedPort, p) {
  const vendor = p.ID_USB_VENDOR_ID || p.ID_VENDOR_ID;
  const product = p.ID_USB_MODEL_ID || p.ID_MODEL_ID;
  const model = p.ID_USB_MODEL || p.ID_MODEL || '';
  const type = vendor === '1366' ? 'jlink' :
    vendor === '0451' && /^XDS110/i.test(model) ? 'xds110' : null;
  if (!type) return null;
  const serial = p.ID_USB_SERIAL_SHORT || p.ID_SERIAL_SHORT;
  const interfaceNum = p.ID_USB_INTERFACE_NUM;
  check(/^[0-9a-f]{4}$/i.test(product || '') && /^[0-9a-f]{2}$/i.test(interfaceNum || ''),
    'Missing USB product or interface: ' + port);
  return { type, serial: serialKey(type, serial), usbSerial: serial, // numeric J-Link selector vs padded USB string
    vendor, product, interfaceNum, port, resolvedPort, model };
}
function validateConfig(config) {
  check(config && config.schemaVersion === 1 && Array.isArray(config.boards), 'Invalid registration schema');
  const seen = new Set();
  return config.boards.map(r => {
    check(r && Object.hasOwn(SUPPORTED, r.board) && SUPPORTED[r.board] === r.probeType,
      'Unsupported board/probe registration: ' + JSON.stringify(r));
    const k = key(r.probeType, r.probeSerial);
    // Older XDS110s may enumerate shorter serials. Discover them, but do not
    // register for flashing until short-serial DSLite selection is qualified.
    check(r.probeType !== 'xds110' || r.probeSerial.length === 8,
      'XDS110 programming registration requires a validated eight-character serial; short serials are discovery-only');
    check(!seen.has(k), 'Duplicate probe registration: ' + k);
    seen.add(k);
    check(typeof r.usbId === 'string' && /^(1366|0451):[0-9a-f]{4}$/.test(r.usbId)
      && r.usbId.startsWith(r.probeType === 'jlink' ? '1366:' : '0451:'), 'Invalid USB ID for ' + k);
    check(typeof r.consoleInterface === 'string' && /^[0-9a-f]{2}$/.test(r.consoleInterface),
      'Invalid console interface for ' + k);
    check(r.physicalProbeModel===undefined || (typeof r.physicalProbeModel==='string' && r.physicalProbeModel.trim().length>0 && r.physicalProbeModel.length<=200),
      'Invalid optional physicalProbeModel for '+k);
    return { ...r, probeSerial: serialKey(r.probeType, r.probeSerial) };
  });
}
function resolveInventory(ports, registrations) {
  const groups = new Map();
  for (const p of ports) {
    const k = key(p.type, p.serial);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  const rows = [];
  for (const r of registrations) {
    const k = key(r.probeType, r.probeSerial);
    const interfaces = groups.get(k) || [];
    groups.delete(k);
    const selected = interfaces.filter(p => p.interfaceNum === r.consoleInterface);
    const duplicateIf = new Set(interfaces.map(p => p.interfaceNum)).size !== interfaces.length;
    const duplicateDev = new Set(interfaces.map(p => p.resolvedPort)).size !== interfaces.length;
    let status = 'FOUND', reason = null;
    if (!interfaces.length) { status = 'MISSING'; reason = 'No registered probe UART found'; }
    else if (interfaces.some(p => p.vendor + ':' + p.product !== r.usbId) || duplicateIf || duplicateDev) {
      status = 'CONFLICT'; reason = 'USB ID mismatch or ambiguous interfaces';
    } else if (selected.length !== 1) {
      status = 'CONFLICT'; reason = 'Registered console interface absent or ambiguous';
    }
    rows.push({ board: r.board, setup: r.board.split('://')[0] + '://flash-llvm',
      probeType: r.probeType, probeSerial: r.probeSerial, usbId: r.usbId,
      consoleInterface: r.consoleInterface, physicalProbeModel: r.physicalProbeModel||null, status, reason,
      port: status === 'FOUND' ? selected[0].port : null,
      resolvedPort: status === 'FOUND' ? selected[0].resolvedPort : null, interfaces });
  }
  for (const interfaces of groups.values()) {
    const p = interfaces[0];
    rows.push({ board: null, probeType: p.type, probeSerial: p.serial,
      usbId: p.vendor + ':' + p.product, status: 'UNREGISTERED',
      reason: 'Operator board registration required', interfaces });
  }
  return rows;
}
function scan() {
  check(process.platform === 'linux', 'Linux/udev is required');
  if (!fs.existsSync(PORT_DIR)) return [];
  const result = [];
  for (const entry of fs.readdirSync(PORT_DIR).sort()) {
    const port = path.join(PORT_DIR, entry);
    const resolvedPort = fs.realpathSync(port);
    check(fs.statSync(resolvedPort).isCharacterDevice(), 'Not a serial character device: ' + port);
    const p = spawnSync('udevadm', ['info', '--query=property', '--name=' + port],
      { encoding: 'utf8', timeout: 5000 });
    check(!p.error && p.status === 0, 'udevadm failed for ' + port + ': ' + (p.error || p.stderr || p.status));
    const record = portRecord(port, resolvedPort, parseProperties(p.stdout));
    if (record) result.push(record);
  }
  return result;
}
function main(argv) {
  let configPath = DEFAULT_CONFIG, json = false, explicit = false;
  for (let i = 0; i < argv.length; ++i) {
    if (argv[i] === '--help') {
      console.log('Usage: discover-hardware.cjs [--config FILE] [--json]\nDefault registration: ' + DEFAULT_CONFIG);
      return 0;
    } else if (argv[i] === '--json') json = true;
    else if (argv[i] === '--config') {
      check(argv[i+1] && !argv[i+1].startsWith('--'), '--config requires a filename');
      configPath = path.resolve(argv[++i]); explicit = true;
    } else throw new Error('Unknown argument: ' + argv[i]);
  }
  const exists = fs.existsSync(configPath);
  check(exists || !explicit, 'Registration file not found: ' + configPath);
  const r = exists ? validateConfig(JSON.parse(fs.readFileSync(configPath, 'utf8'))) : [];
  const boards = resolveInventory(scan(), r);
  const report = { schemaVersion: 1, mode: 'read-only-usb-discovery', configPath,
    registrationLoaded: exists, probeSelectionVerified: false, boards };
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('Hardware registration: ' + configPath + (exists ? '' : ' (not found)'));
    for (const b of boards) {
      console.log([b.status, b.board || '(unknown board)', b.probeType, b.probeSerial, b.usbId,
        b.resolvedPort || '-', b.reason || ''].filter(Boolean).join(' | '));
      for (const p of b.interfaces) console.log('  if' + p.interfaceNum + ': ' + p.port + ' -> ' + p.resolvedPort);
    }
    console.log('Found registered boards: ' + boards.filter(b => b.status === 'FOUND').length);
    console.log('Discovery only: no programming or UART access performed.');
  }
  return boards.some(b => b.status === 'MISSING' || b.status === 'CONFLICT') ? 1 : 0;
}
module.exports = { DEFAULT_CONFIG, SUPPORTED, serialKey, parseProperties, portRecord, validateConfig, resolveInventory, scan };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (e) { console.error('ERROR: ' + e.message); process.exitCode = 2; }
}
