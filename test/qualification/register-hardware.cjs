#!/usr/bin/env node
'use strict';

// Interactive, local-only registration. USB identities describe probes,
// not necessarily the attached target MCU or its physical UART wiring.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline/promises');
const { DEFAULT_CONFIG, SUPPORTED, validateConfig, resolveInventory, scan } = require('./discover-hardware.cjs');

function readRegistry(file) {
  let stat;
  try { stat = fs.lstatSync(file); }
  catch (e) {
    if (e.code === 'ENOENT') return { raw: null, config: { schemaVersion: 1, boards: [] } };
    throw e;
  }
  if (!stat.isFile()) throw new Error('Registry must be a regular file (not a symlink): ' + file);
  const raw = fs.readFileSync(file, 'utf8');
  const config = JSON.parse(raw);
  validateConfig(config);
  return { raw, config };
}

function sameProbe(a, b) {
  return a.probeType === b.probeType && a.probeSerial === b.probeSerial && a.usbId === b.usbId;
}

function checkRegistration(ports, config, record) {
  const registered = validateConfig(config);
  const row = resolveInventory(ports, registered).find(b => sameProbe(b, record));
  if (!row || row.status !== 'FOUND')
    throw new Error('Probe/console identity is missing or ambiguous; registration not saved');
  return row;
}

function saveRegistry(file, before, config, record, selectedPort, scanPorts) {
  validateConfig(config);
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  // Coordinate concurrent register-hardware processes and detect edits since the prompt.
  const lock = file + '.lock';
  const fd = fs.openSync(lock, 'wx', 0o600);
  let tmp;
  try {
    if (readRegistry(file).raw !== before.raw)
      throw new Error('Registry changed while prompting; rerun registration');
    const current = checkRegistration(scanPorts(), config, record);
    if (current.port !== selectedPort.port || current.resolvedPort !== selectedPort.resolvedPort)
      throw new Error('Console device changed while prompting; rerun registration');
    tmp = fs.mkdtempSync(path.join(dir, '.hardware-registration-'));
    const out = path.join(tmp, 'registry.json');
    fs.writeFileSync(out, JSON.stringify(config, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    // Check again immediately before replacing the existing file.
    if (readRegistry(file).raw !== before.raw)
      throw new Error('Registry changed while preparing save; rerun registration');
    if (before.raw === null) fs.linkSync(out, file); // no overwrite on first registration
    else fs.renameSync(out, file); // atomically replace existing registry
  } finally {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
    fs.closeSync(fd);
    fs.unlinkSync(lock);
  }
}

async function choose(items, label, describe, ask, log) {
  if (!items.length) throw new Error('No available ' + label);
  log(label + ':');
  items.forEach((item, i) => log('  ' + (i + 1) + ') ' + describe(item)));
  while (true) {
    const answer = (await ask('Select ' + label + ' (number, Enter to cancel): ')).trim();
    if (!answer) return null;
    if (/^[1-9][0-9]*$/.test(answer) && Number(answer) <= items.length) return items[Number(answer) - 1];
    log('Please enter a listed number.');
  }
}

async function register(file, ask, log, scanPorts = scan) {
  const before = readRegistry(file);
  const ports = scanPorts();
  const inventory = resolveInventory(ports, validateConfig(before.config));
  const available = inventory.filter(b => b.status === 'UNREGISTERED');
  log('Hardware registration: ' + file);
  if (!available.length) {
    log('No unregistered supported probe interfaces found. Registry unchanged.');
    return null;
  }
  const probe = await choose(available, 'probe',
    b => [b.probeType, b.probeSerial, b.usbId].join(' | '), ask, log);
  if (!probe) return null;
  const types = Object.keys(SUPPORTED).filter(b => SUPPORTED[b] === probe.probeType);
  const board = await choose(types, 'target board', b => b, ask, log);
  if (!board) return null;
  const uart = await choose(probe.interfaces, 'console interface',
    p => 'if' + p.interfaceNum + ' | ' + p.port + ' -> ' + p.resolvedPort, ask, log);
  if (!uart) return null;
  const physicalProbeModel = (await ask('Physical probe model (optional, Enter to omit): ')).trim();
  const record = {
    board, probeType: probe.probeType, probeSerial: probe.probeSerial,
    usbId: probe.usbId, consoleInterface: uart.interfaceNum,
    ...(physicalProbeModel ? { physicalProbeModel } : {})
  };
  const config = { ...before.config, boards: [...before.config.boards, record] };
  // Reject duplicate/ambiguous UARTs, incorrect USB IDs, etc., before confirmation.
  checkRegistration(ports, config, record);
  log(JSON.stringify(record, null, 2));
  log('Confirm the actual target and console wiring; USB discovery cannot identify the target MCU.');
  if (!/^y(es)?$/i.test((await ask('Save this registration? [y/N]: ')).trim())) {
    log('Cancelled. Registry unchanged.');
    return null;
  }
  saveRegistry(file, before, config, record, uart, scanPorts);
  log('Registered ' + board + ' via ' + probe.probeSerial);
  log('Discovery/registration only: no programming or UART access performed.');
  return record;
}

async function main(argv) {
  let file = DEFAULT_CONFIG;
  if (argv.length === 1 && argv[0] === '--help') {
    console.log('Usage: register-hardware.cjs [--config FILE]\nDefault registration: ' + DEFAULT_CONFIG);
    return;
  }
  if (argv.length === 2 && argv[0] === '--config' && !argv[1].startsWith('--'))
    file = path.resolve(argv[1]);
  else if (argv.length) throw new Error('Usage: register-hardware.cjs [--config FILE]');
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Interactive terminal required');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const abort = new AbortController();
  rl.on('SIGINT', () => abort.abort());
  rl.on('close', () => abort.abort());
  try {
    await register(file, q => rl.question(q, { signal: abort.signal }), console.log);
  } catch (e) {
    if (abort.signal.aborted) { console.log('Cancelled.'); process.exitCode = 130; }
    else throw e;
  } finally { rl.close(); }
}

module.exports = { readRegistry, register };
if (require.main === module) main(process.argv.slice(2)).catch(e => {
  console.error('Hardware registration error: ' + e.message);
  process.exitCode = 2;
});
