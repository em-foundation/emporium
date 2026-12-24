#!/usr/bin/env node
'use strict';
// Linux-only registered-board runtime qualification. No third-party dependencies.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const LOADERS = Object.freeze({
  'nordic.nrf52://NRF52_DK': { type: 'jlink', distro: 'nordic.nrf52://nordic.distro.nrf52',
    file: '../nordic.nrf52/nordic.distro.nrf52/jlink-cmds',
    commands: ['EoE 1','Device NRF52832_XXAA','SelectInterface SWD','Speed 4000','Halt',
      ...['40000924','40000934','40000944','40000954','40000964','40000974'].map(a=>'w4 '+a+', 00000003'),
      'Erase','LoadFile .out/main.out.hex','Reset','Go','Exit'] },
  'nordic.nrf54://NRF54L15_DK': { type: 'jlink', distro: 'nordic.nrf54://nordic.distro.nrf54',
    file: '../nordic.nrf54/nordic.distro.nrf54/jlink-cmds',
    commands: ['Device nRF54L15_M33','SelectInterface SWD','Speed 4000','Halt','Erase',
      'LoadFile .out/main.out.hex','RSetType 2','Reset','Go','Exit'] },
  'ti.cc23xx://LP_EM_CC2340R5': { type: 'xds110', distro: 'ti.cc23xx://ti.distro.cc23xx',
    file: '../ti.cc23xx/ti.distro.cc23xx/CC2340R5.ccxml' },
});
const BAUD = 115200;
const OPENOCD_HELPER = '../ti.cc23xx/ti.distro.cc23xx/openocd-program.cjs';
const USB_ROOT = '/sys/bus/usb/devices';
// Conservative initial capture windows, measured AFTER the programming tool exits.
// Capture also runs throughout loading, and never strips post-load bytes.
const POLICY = Object.freeze({
  HelloP: { kind: 'hello', postLoadCaptureMs: 2000 },
  EmptyP: { kind: 'empty', postLoadCaptureMs: 2000 },
  DebugP: { kind: 'debug', postLoadCaptureMs: 12000 },
  ActiveRunnerP: { kind: 'active', postLoadCaptureMs: 8000 },
  SleepyRunnerP: { kind: 'sleepy', postLoadCaptureMs: 18000 },
  // Completion-only examples: require SOT + EOT and no application records.
  // Durations are generous host-observation windows, not timing tolerances.
  BlinkerP: { kind: 'completion', postLoadCaptureMs: 10000 },
  FiberP: { kind: 'completion', postLoadCaptureMs: 10000 },
  OneShot1P: { kind: 'completion', postLoadCaptureMs: 12000 },
  OneShot2P: { kind: 'completion', postLoadCaptureMs: 12000 },
  OneShot3P: { kind: 'completion', postLoadCaptureMs: 12000 },
  Alarm1P: { kind: 'completion', postLoadCaptureMs: 15000 },
  Alarm2P: { kind: 'completion', postLoadCaptureMs: 15000 },
  TickerP: { kind: 'completion', postLoadCaptureMs: 15000 },
  // Stop on a complete report count (plus short settling), with a hard wall cap.
  // Leave timing measurements informational until a board-specific policy exists.
  HelloBlinkerP: { kind: 'hello-timing', postLoadCaptureMs: 45000, requiredReports: 6 },
  HelloBlinkerTickerP: { kind: 'ticker', postLoadCaptureMs: 110000, requiredReports: 15 },
  HelloBlinkerTickerButtonP: { kind: 'ticker', postLoadCaptureMs: 110000, requiredReports: 15 }
});
const LIMIT = 1024 * 1024;
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const now = () => new Date().toISOString();
function check(ok, message) { if (!ok) throw new Error(message); }
function save(file, data) {
  fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(file + '.tmp', file);
}
function git(root, args) {
  const p = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', timeout: 30000 });
  check(p.status === 0 && !p.error, 'Git failed: ' + args.join(' '));
  return p.stdout.trim();
}
function command(exe, args, cwd, env, timeout = 30000, stdin = 'ignore') {
  const p = spawnSync(exe, args, { cwd, env, encoding: 'utf8', timeout, stdio: [stdin, 'pipe', 'pipe'] });
  check(!p.error && p.status === 0, exe + ' failed: ' + (p.error?.message || p.stderr || p.status));
  return p.stdout.trim();
}
async function runCli(cli, args, cwd, log, env, seconds) {
  const fd = fs.openSync(log, 'wx');
  const started = Date.now();
  try {
    // GNU timeout bounds the CLI and its child tools; do not use a shell.
    const child = spawn('timeout', ['--kill-after=5s', seconds + 's', cli, ...args], {
      cwd, env, stdio: ['ignore', fd, fd]
    });
    return await new Promise(resolve => {
      let error = null;
      child.once('error', e => { error = e.message; });
      child.once('close', (exitCode, signal) => resolve({
        exitCode, signal, error, wallSeconds: (Date.now() - started) / 1000
      }));
    });
  } finally { fs.closeSync(fd); }
}
function drain(fd, sink, max = LIMIT) {
  const b = Buffer.alloc(4096);
  let total = 0;
  for (;;) {
    let n;
    try { n = fs.readSync(fd, b, 0, b.length, null); }
    catch (e) {
      if (e.code === 'EAGAIN' || e.code === 'EWOULDBLOCK') break;
      if (e.code === 'EINTR') continue;
      throw e;
    }
    if (n === 0) break;
    total += n;
    check(total <= max, 'Serial capture exceeds limit');
    fs.writeSync(sink, b, 0, n);
  }
  return total;
}
function frame(raw, sot) {
  const offset = raw.indexOf(sot);
  if (offset < 0) return { offset, frame: null };
  // Prior continuous programs may still print while J-Link starts. Preserve
  // the raw stream; only permit ASCII text/CR/LF before the fresh startup frame.
  const prefix = raw.subarray(0, offset);
  check(prefix.every(b => b === 10 || b === 13 || (b >= 32 && b <= 126)),
    'Non-text bytes before startup frame (ambiguous or malformed capture)');
  return { offset, frame: raw.subarray(offset) };
}
function reportCount(buf, c) {
  if (!buf) return 0;
  const lines = buf.subarray(15).toString('latin1').split('\r\n');
  lines.pop(); // incomplete last line never counts
  return lines.filter(l => c.kind === 'hello-timing' ?
    /^\d+T\d\d:\d\d:\d\d\.\d{3} hello world \d+$/.test(l) :
    /^\d+T\d\d:\d\d:\d\d\.\d{3} Print tick \{.*\}$/.test(l)).length;
}
// Never synthesize a startup frame: only actual captured evidence is verified.
function analyzeCapture(c, raw, f, analyze) {
  check(f.offset >= 0 && f.frame !== null, 'Missing fresh SOT');
  const verified = analyze(c, f.frame);
  return { ...verified, bytes: f.frame.length,
    sha256: crypto.createHash('sha256').update(f.frame).digest('hex'),
    sotObserved: true, rawBytes: raw.length };
}
async function captureLoad(port, loader, cwd, dir, env, c, sot, beforeLoad) {
  let fd, before, out, pending, captureError = null;
  let load = null, bytes = 0, discarded = 0;
  const postLoadCaptureMs = c.postLoadCaptureMs;
  try {
    // Configure first, then open a separate nonblocking capture descriptor.
    // Passing the descriptor to a child can change its shared blocking flags.
    command('stty', ['-F', port, String(BAUD), 'raw', '-echo', 'cs8', '-cstopb', '-parenb',
      '-ixon', '-ixoff', '-crtscts', 'clocal', 'min', '1', 'time', '0'], cwd, env, 5000);
    fd = fs.openSync(port, fs.constants.O_RDWR | fs.constants.O_NOCTTY | fs.constants.O_NONBLOCK);
    before = fs.openSync(path.join(dir, 'preload.bin'), 'wx');
    out = fs.openSync(path.join(dir, 'console.bin'), 'wx');
    discarded += drain(fd, before);
    // Preserve stale traffic from a previously running continuous example.
    // The fresh SOT must occur in the post-command capture, not in preload.bin.
    await delay(100);
    beforeLoad();
    // Drain any traffic received during native probe validation before programming.
    discarded += drain(fd, before, LIMIT - discarded);
    fs.closeSync(before); before = undefined;
    pending = runCli(loader.exe, loader.args, loader.cwd, path.join(dir, 'load.log'), env, loader.timeoutSeconds || 60);
    pending.then(r => { load = r; }, e => { captureError = e; });
    let end = null, settled = null, observedReports = 0, changed = -1;
    let stopReason = 'deadline';
    while (end === null || Date.now() < end) {
      bytes += drain(fd, out, LIMIT - bytes);
      if (captureError) throw captureError;
      if (load && end === null) end = Date.now() + postLoadCaptureMs;
      if (load && (load.exitCode !== 0 || load.error || load.signal)) { stopReason='load-failure'; break; }
      if (c.requiredReports && bytes !== changed) {
        changed=bytes;
        const f=frame(fs.readFileSync(path.join(dir,'console.bin')),sot);
        observedReports=reportCount(f.frame,c);
        if (observedReports >= c.requiredReports && settled === null) settled=Date.now()+350;
        // Continuous programs must not terminate with EOT; let verifier diagnose.
        if (f.frame && f.frame.includes(4) && settled === null) settled=Date.now()+350;
      }
      if (load && settled !== null && Date.now() >= settled) { stopReason='report-window-ended'; break; }
      await delay(10);
    }
    bytes += drain(fd, out, LIMIT - bytes);
    const raw=fs.readFileSync(path.join(dir,'console.bin'));
    const f=frame(raw,sot);
    if (f.frame !== null) {
      fs.writeFileSync(path.join(dir,'console-verified.bin'),f.frame);
      if (f.offset > 0) fs.writeFileSync(path.join(dir,'prior-stream.bin'),raw.subarray(0,f.offset));
    }
    if (c.requiredReports) observedReports=reportCount(f.frame,c);
    return { load, bytes, discardedBeforeLoad: discarded, postLoadCaptureMs,
      framingOffset:f.offset, sotObserved:f.offset>=0, missingSotAllowed:false, requiredReports:c.requiredReports||null,
      observedReports:c.requiredReports?observedReports:null, stopReason };
  } finally {
    // If a capture error occurs while programming, wait for the bounded load to exit.
    if (pending) await pending.catch(() => {});
    for (const x of [before, out, fd]) if (x !== undefined) fs.closeSync(x);
  }
}
function args(argv) {
  const o = { root: path.resolve(__dirname, '../..'), config: null, boards: [], probes: [], all: false, confirm: false, strictSot: true, ids: [] };
  if (argv.length === 1 && argv[0] === '--help') {
    console.log('Usage: qualify-hardware.cjs [--all | --board all | --board NAME [--board NAME ...]] [--probe SERIAL ...] --confirm-flash [--case all | --case ID ...] [--config FILE] [--root REPO]\n--board NAME: all currently FOUND registered instances of that board type; each named type must have at least one. --probe SERIAL: select a specific registered probe (repeatable); combine with named boards to constrain selection. Use the serial reported by discover-hardware. --board all (or omit board/probe selectors and --all): all registered boards currently FOUND. --all: all registered boards must be FOUND, no board/probe filters.\n--case all (or omit --case): all 16 cases per selected board. Fresh SOT is mandatory for all boards; --strict-sot remains accepted for compatibility. --list displays cases.');
    return null;
  }
  if (argv.length === 1 && argv[0] === '--list') {
    for (const [id,p] of Object.entries(POLICY)) console.log(id+' | '+p.kind+' | '+p.postLoadCaptureMs+' ms after load'+(p.requiredReports?' (stop after '+p.requiredReports+' reports)':''));
    return null;
  }
  for (let i=0; i<argv.length; ++i) {
    const a=argv[i];
    if (a==='--confirm-flash') { o.confirm=true; continue; }
    if (a==='--all') { o.all=true; continue; }
    if (a==='--strict-sot') { o.strictSot=true; continue; }
    check(['--root','--case','--board','--probe','--config'].includes(a), 'Unknown option '+a);
    const v=argv[++i]; check(v && !v.startsWith('--'), 'Missing value for '+a);
    if (a==='--root') o.root=path.resolve(v);
    else if (a==='--config') o.config=path.resolve(v);
    else if (a==='--board') { check(!o.boards.includes(v),'Duplicate board selector'); o.boards.push(v); }
    else if (a==='--probe') { check(/^[A-Za-z0-9]{1,12}$/.test(v) && !o.probes.includes(v),'Invalid or duplicate probe selector '+v); o.probes.push(v); }
    else { check((v==='all' || Object.hasOwn(POLICY,v)) && !o.ids.includes(v),'Unknown or duplicate case '+v); o.ids.push(v); }
  }
  check(o.confirm, 'Specify --confirm-flash');
  check(!o.all || (!o.boards.length && !o.probes.length), 'Specify --all OR --board/--probe, not both');
  check(!o.boards.includes('all') || o.boards.length===1, '--board all cannot be combined with named boards');
  check(!o.ids.includes('all') || o.ids.length===1, '--case all cannot be combined with named cases');
  return o;
}
function selectCaseIds(o) {
  return !o.ids.length || o.ids.includes('all') ? Object.keys(POLICY) : o.ids;
}
function boardSelectionMode(o) {
  return o.all?'all-registered':o.probes.length?'explicit':(!o.boards.length || o.boards.includes('all'))?'all-found':'explicit';
}
function selectBoards(o, inventory) {
  const registered=inventory.boards.filter(b=>b.board);
  let boards;
  if (o.all) boards=registered;
  else if (boardSelectionMode(o)==='all-found') boards=registered.filter(b=>b.status==='FOUND');
  else {
    const names=o.boards.filter(name=>name!=='all');
    const groups=names.map(name=>{
      const matches=registered.filter(b=>b.board===name||b.board.split('://')[1]===name);
      check(matches.length>0 && new Set(matches.map(b=>b.board)).size===1,
        'No uniquely identified registered board type: '+name);
      return matches;
    });
    const candidates=names.length?groups.flat():registered;
    // Aliases of the same board type must not silently duplicate a run.
    check(new Set(candidates.map(b=>b.probeType+':'+b.probeSerial)).size===candidates.length,'Duplicate selected probe');
    if (o.probes.length) {
      boards=o.probes.map(serial=>{
        const matches=candidates.filter(b=>b.probeSerial===serial);
        check(matches.length===1,'No uniquely selected registered probe within board selection: '+serial);
        return matches[0];
      });
      check(groups.every(group=>group.some(b=>boards.includes(b))),
        'At least one named board type has no selected probe');
    } else {
      // A board type selects connected instances; disconnected registrations
      // are normal. Explicit probe selection and --all remain fail-closed.
      check(groups.every(group=>group.some(b=>b.status==='FOUND')),
        'Every named board type must have at least one FOUND and supported registration before any flash');
      boards=candidates.filter(b=>b.status==='FOUND');
    }
  }
  check(boards.length>0,'No selected registered boards (check hardware discovery)');
  check(new Set(boards.map(b=>b.probeType+':'+b.probeSerial)).size===boards.length,'Duplicate selected probe');
  check(boards.every(b=>b.status==='FOUND' && LOADERS[b.board] && b.setup===b.board.split('://')[0]+'://flash-llvm'),
    'Every selected board must be FOUND and supported before any flash');
  return boards;
}
function discover(root, config, env) {
  const script=path.join(root,'test/qualification/discover-hardware.cjs');
  const p=spawnSync(process.execPath,[script,'--json',...(config?['--config',config]:[])],
    {cwd:root,env,encoding:'utf8',timeout:30000});
  check(!p.error && [0,1].includes(p.status),'Hardware discovery failed: '+(p.error||p.stderr||p.status));
  const inventory=JSON.parse(p.stdout);
  check(inventory.schemaVersion===1 && inventory.registrationLoaded && Array.isArray(inventory.boards),
    'Registered hardware inventory required');
  return inventory;
}
function findXdsdfu(dir) {
  // Use the installed TI tool (not a system binary); refuse multiple candidates.
  const p=spawnSync('find',['-L',dir,'-type','f','-name','xdsdfu','-print0'],{encoding:'utf8',timeout:15000});
  check(!p.error && p.status===0,'Cannot locate provisioned xdsdfu');
  const candidates=[...new Set(p.stdout.split('\0').filter(Boolean).map(x=>fs.realpathSync(x)))];
  check(candidates.length===1,'Expected precisely one provisioned xdsdfu; found '+candidates.length);
  return candidates[0];
}
// Insert only at the tested CC2340R5 connection-property position. Reject
// any pre-existing selection rather than risk contradictory debugger settings.
function selectXdsConfig(xml, serial) {
  check(typeof serial==='string' && /^[A-Za-z0-9]{8}$/.test(serial),'Invalid XDS110 serial');
  check(!/Debug Probe Selection|Select by serial number|-- Enter the serial number|SEPK\.POD_(?:PORT|SERIAL)/i.test(xml),
    'TI configuration already contains probe selection; refusing to override');
  const connections=[...xml.matchAll(/<connection\b[^>]*>/g)];
  const power=[...xml.matchAll(/<property\b[^>]*id="Power Selection"[^>]*>/g)];
  check(connections.length===1 && connections[0][0].includes('id="Texas Instruments XDS110 USB Debug Probe"') &&
    power.length===1 && power[0].index>connections[0].index &&
    power[0].index<xml.indexOf('<platform') &&
    xml.indexOf('</connection>')>power[0].index,
    'Unexpected TI configuration structure; refusing to select probe');
  const insertion=[
    '<property Type="choicelist" Value="1" id="Debug Probe Selection">',
    '    <choice Name="Select by serial number" value="0">',
    '        <property Type="stringfield" Value="'+serial+'" id="-- Enter the serial number"/>',
    '    </choice>', '</property>', '', '            '
  ].join('\n            ');
  return xml.slice(0,power[0].index)+insertion+xml.slice(power[0].index);
}
// Parse each native enumeration record independently. Never take firmware or
// runtime mode from a different probe, nor accept an ambiguous serial.
function selectXdsProbe(log, serial, usbId) {
  const heads=[...log.matchAll(/^<<<<[ \t]+Device[ \t]+(\d+)[ \t]+>>>>[ \t]*\r?$/gm)];
  const counts=[...log.matchAll(/^Found[ \t]+(\d+)[ \t]+devices?\.[ \t]*\r?$/gmi)];
  check(counts.length===1 && Number(counts[0][1])===heads.length && heads.length>0 &&
    new Set(heads.map(m=>m[1])).size===heads.length &&
    counts[0].index>heads[heads.length-1].index,
    'Invalid or incomplete native XDS110 inventory');
  const records=heads.map((h,i)=>{
    const block=log.slice(h.index,heads[i+1]?.index??counts[0].index);
    const ids=[...block.matchAll(/^Serial Num:[ \t]*(\S+)[ \t]*\r?$/gm)];
    const modes=[...block.matchAll(/^Mode:[ \t]*(\S+)[ \t]*\r?$/gm)];
    const vids=[...block.matchAll(/^VID:[ \t]*0x([0-9a-f]{4})[ \t]+PID:[ \t]*0x([0-9a-f]{4})[ \t]*\r?$/gmi)];
    check(ids.length===1 && modes.length===1 && vids.length===1,
      'Incomplete native XDS110 device record');
    return {serial:ids[0][1],mode:modes[0][1],usbId:(vids[0][1]+':'+vids[0][2]).toLowerCase(),block};
  });
  const matches=records.filter(r=>r.serial===serial);
  check(matches.length===1,'Native XDS110 inventory did not uniquely identify requested serial');
  check(matches[0].mode==='Runtime' && matches[0].usbId===usbId,
    'Requested XDS110 is not in runtime mode or USB ID differs from registration');
  return { ...matches[0], count:records.length };
}
function checkLoaderConfig(loader) {
  check(sha(loader.source)===loader.sourceSha256,'Programmer configuration changed');
  if(loader.type==='xds110')
    check(sha(loader.effectiveConfig)===loader.effectiveConfigSha256,'Serial-selected TI configuration changed');
  if(loader.type==='openocd')
    for(const [file, digest] of Object.entries(loader.helperHashes))
      check(sha(file)===digest,'OpenOCD helper or manifest changed: '+file);
}
// DSLite detailed logs record assignment of the configured serial to its
// driver. This is evidence of the selection request, not MCU identification.
function checkXdsDriverSerial(log, serial) {
  const calls=[...log.matchAll(/GTI C: JTAGData_AddVariableEx\([^\r\n]*,\s*SEPK\.POD_SERIAL,\s*([^,\s)]+)\s*\)/g)];
  const accepts=[...log.matchAll(/GTI R: JTAGData_AddVariableEx\([^\r\n]*,\s*SEPK\.POD_SERIAL,\s*([^,\s)]+)\s*\)\s*=\s*(\d+)/g)];
  check(calls.length>0 && calls.length===accepts.length &&
    calls.every(m=>m[1]===serial) && accepts.every(m=>m[1]===serial && m[2]==='1'),
    'DSLite log did not confirm requested XDS110 serial assignment');
}
// Match the checked-in BuildC generator exactly; never execute generated shell text.
function openocdLoadTemplate(tools) {
  const quoted = "'" + tools.replaceAll("'", "'\\''") + "'";
  return '#!/bin/sh\nset -e\ncase "$0" in */*) cd "${0%/*}" ;; esac\nexec node ' +
    OPENOCD_HELPER + ' .out/main.out --tools-home ' + quoted;
}
function prepareLoader(root, workspace, props, b, dir, host={platform:process.platform,arch:process.arch}) {
  const spec=LOADERS[b.board], tools=path.join(root,'tools'), gen=path.join(workspace,'.emscript');
  check(spec && spec.type===b.probeType,'Unsupported board/probe combination');
  check(props['em.build.ToolsHome']===tools,'Unexpected ToolsHome; refusing to load');
  const generated=fs.readFileSync(path.join(gen,'load.sh'),'utf8').trim();
  if (spec.type==='xds110' && host.platform==='linux' && host.arch==='arm64') {
    check(b.board==='ti.cc23xx://LP_EM_CC2340R5' && b.setup==='ti.cc23xx://flash-llvm',
      'OpenOCD qualification supports only the registered CC2340R5 flash-llvm setup');
    check(b.usbId==='0451:bef3' && /^[A-Za-z0-9]{8}$/.test(b.probeSerial),
      'OpenOCD requires the qualified XDS110 USB ID and eight-character serial');
    check(generated===openocdLoadTemplate(tools),'Generated load.sh differs from vetted OpenOCD template; refusing to load: '+generated);
    const source=path.resolve(gen,OPENOCD_HELPER);
    const helperFiles=[source,path.join(path.dirname(source),'openocd-preflight.cjs'),
      path.join(path.dirname(source),'openocd-image.cjs'),path.join(root,'scripts/provision-openocd.cjs'),
      path.join(tools,'openocd/SHA256SUMS')];
    fs.accessSync(path.join(tools,'openocd/bin/openocd'),fs.constants.X_OK);
    const helperHashes=Object.fromEntries(helperFiles.map(file=>[file,sha(file)]));
    fs.copyFileSync(path.join(gen,'load.sh'),path.join(dir,'generated-load.sh'));
    // The helper owns all silicon/flash guards and payload integrity checks.
    // Its read-only (60s) and program (180s) sessions need a larger outer deadline.
    return {exe:process.execPath,cwd:gen,source,sourceSha256:helperHashes[source],type:'openocd',
      helperHashes,timeoutSeconds:270,
      args:[source,'.out/main.out','--tools-home',tools,'--serial',b.probeSerial]};
  }
  const exe=path.join(tools,spec.type==='jlink'?'segger-jlink/JLinkExe':'ti-uniflash/dslite-Cortex_M0P.sh');
  const expected=exe+(spec.type==='jlink'?' -CommandFile '+spec.file:' -c '+spec.file+' .out/main.out');
  check(generated===expected,'Generated load.sh differs from vetted template; refusing to load: '+generated);
  const source=path.resolve(gen,spec.file);
  fs.copyFileSync(path.join(gen,'load.sh'),path.join(dir,'generated-load.sh'));
  fs.copyFileSync(source,path.join(dir,spec.type==='jlink'?'jlink-cmds':'CC2340R5.ccxml'));
  fs.accessSync(exe,fs.constants.X_OK);
  if (spec.type==='jlink') {
    const commands=fs.readFileSync(source,'utf8').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
    check(JSON.stringify(commands)===JSON.stringify(spec.commands),'J-Link command file has changed; refusing to load');
    check(/^\d+$/.test(b.probeSerial),'Invalid J-Link serial');
    return { exe, cwd:gen, source, sourceSha256:sha(source), type:spec.type,
      args:['-NoGui','1','-ExitOnError','1','-AutoConnect','0','-SelectEmuBySN',b.probeSerial,'-CommandFile',spec.file] };
  }
  const effectiveConfig=path.join(dir,'CC2340R5-selected.ccxml');
  const detailLog=path.join(dir,'dslite-detail.log');
  fs.writeFileSync(effectiveConfig,selectXdsConfig(fs.readFileSync(source,'utf8'),b.probeSerial),
    {flag:'wx',mode:0o600});
  return {exe,cwd:gen,source,sourceSha256:sha(source),type:spec.type,
    effectiveConfig,effectiveConfigSha256:sha(effectiveConfig),detailLog,
    xdsdfu:findXdsdfu(path.join(tools,'ti-uniflash')),
    args:['-c',effectiveConfig,'--log',detailLog,'.out/main.out']};
}
// Optional informational evidence only: missing version strings never turn
// an otherwise valid qualification into a failure. Keep the raw logs as well.
function readProbeProvenance(type, log, physicalProbeModel=null) {
  const clean=log.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'');
  const pick=re=>clean.match(re)?.[1]?.trim()||null;
  if(type==='jlink') {
    const firmware=pick(/^Firmware:[ \t]*([^\r\n]+)/m);
    return { physicalProbeModel, reportedModel:firmware?.split(/\s+compiled\s+/i)[0]||null,
      firmwareDescription:firmware, firmwareVersion:null,
      firmwareBuild:firmware?.match(/\s+compiled\s+(.+)$/i)?.[1]||null,
      hardwareVersion:pick(/^Hardware version:[ \t]*([^\r\n]+)/m),
      programmerSoftwareVersion:pick(/^SEGGER J-Link Commander[ \t]+V?([^\s]+)/m),
      dllVersion:pick(/^DLL version[ \t]+V?([^\s,]+)/m) };
  }
  return { physicalProbeModel, reportedModel:pick(/^Device Name:[ \t]*([^\r\n]+)/m),
    firmwareDescription:null, firmwareVersion:pick(/^Version:[ \t]*([^\r\n]+)/m),
    firmwareBuild:null, hardwareVersion:null, programmerSoftwareVersion:null, dllVersion:null };
}
function readProgrammerVersion(type, log) {
  if(type==='jlink') return readProbeProvenance(type,log).programmerSoftwareVersion;
  if(type==='openocd') return log.match(/^Open On-Chip Debugger\s+([^\s]+)/m)?.[1]||null;
  // DSLite version is not always printed; do not infer it from probe firmware.
  return log.match(/\b(?:DSLite|UniFlash)(?:\s+version|\s+v)\s*[:=]?\s*(\d+(?:\.\d+)+)/i)?.[1]||null;
}
// No UniFlash dependency on ARM64. Reuse the same native USB selector as
// the guarded helper, which repeats identity checks before any erase.
function openocdProbeInventory(loader,b,usbRoot=USB_ROOT) {
  const {scanXds110,selectProbe}=require(path.join(path.dirname(loader.source),'openocd-preflight.cjs'));
  const devices=scanXds110(usbRoot), probe=selectProbe(devices,b.probeSerial);
  check(probe.vendor+':'+probe.product===b.usbId,'OpenOCD USB ID differs from registration');
  let product=null;
  try { product=fs.readFileSync(path.join(usbRoot,probe.location,'product'),'utf8').trim(); }
  catch(e) { if(e.code!=='ENOENT') throw e; }
  const version=product?.match(/XDS110\s*\((\d+(?:\.\d+)+)\)/i)?.[1]||null;
  return {inventory:{devices,selected:probe,usbProduct:product},
    provenance:{physicalProbeModel:b.physicalProbeModel||null,reportedModel:product,
      firmwareDescription:product,firmwareVersion:version,firmwareBuild:null,hardwareVersion:null,
      programmerSoftwareVersion:null,dllVersion:null,nativeProbeCount:devices.length,
      usbLocation:probe.location,enumerationSource:'linux-sysfs'}};
}
function checkOpenOcdLog(log,serial) {
  const connections=[...log.matchAll(/Using CMSIS-DAPv2 interface with VID:PID=0x([0-9a-f]{4}):0x([0-9a-f]{4}), serial=([^\s]+)/g)];
  check(connections.length===2 && connections.every(m=>m[1]==='0451'&&m[2]==='bef3'&&m[3]===serial),
    'OpenOCD log did not confirm requested XDS110 in both sessions');
  const markers=log.split(/\r?\n/).map(l=>l.trim()).filter(l=>
    ['EM_CC2340_TARGET_OK','EM_CC2340_PROTECTED_OK','EM_CC2340_PROGRAM_OK'].includes(l));
  check(markers.filter(l=>l==='EM_CC2340_TARGET_OK').length===2 &&
    markers.filter(l=>l!=='EM_CC2340_TARGET_OK').join(' ')==='EM_CC2340_PROTECTED_OK EM_CC2340_PROTECTED_OK EM_CC2340_PROGRAM_OK',
    'OpenOCD log missing target, protected-region or successful-programming evidence');
}
function preflight(root, config, b, loader, dir, env) {
  const current=discover(root,config,env).boards.filter(x=>x.probeType===b.probeType && x.probeSerial===b.probeSerial);
  check(current.length===1 && current[0].status==='FOUND' && current[0].board===b.board &&
    current[0].port===b.port && current[0].resolvedPort===b.resolvedPort && current[0].usbId===b.usbId,
    'Board/serial identity changed since discovery');
  checkLoaderConfig(loader);
  if(loader.type==='openocd') {
    const {inventory,provenance}=openocdProbeInventory(loader,b);
    fs.writeFileSync(path.join(dir,'probe-preflight.log'),JSON.stringify(inventory,null,2)+'\n');
    check(fs.realpathSync(b.port)===b.resolvedPort,'Serial device changed during preflight');
    checkLoaderConfig(loader);
    return provenance;
  }
  const exe=loader.type==='jlink'?loader.exe:loader.xdsdfu;
  const args=loader.type==='jlink'?['-NoGui','1','-AutoConnect','0','-SelectEmuBySN',b.probeSerial]:['-e'];
  const p=spawnSync(exe,args,{cwd:loader.cwd,env,encoding:'utf8',timeout:20000,
    input:loader.type==='jlink'?'ShowEmuList USB\nExit\n':undefined});
  const log=(p.stdout||'')+'\n'+(p.stderr||'');
  fs.writeFileSync(path.join(dir,'probe-preflight.log'),log);
  check(!p.error && p.status===0,'Native programmer enumeration failed');
  if (loader.type==='jlink') {
    const selected=log.match(/^S\/N:\s*(\d+)\s*$/m);
    check(selected && selected[1]===b.probeSerial,'J-Link did not confirm selected probe');
    const seen=[...log.matchAll(/Serial number:\s*(\d+),/g)].map(m=>m[1]);
    check(seen.filter(x=>x===b.probeSerial).length===1,'J-Link enumeration did not uniquely identify requested serial');
  }
  const selected=loader.type==='xds110'?selectXdsProbe(log,b.probeSerial,b.usbId):null;
  check(fs.realpathSync(b.port)===b.resolvedPort,'Serial device changed during preflight');
  checkLoaderConfig(loader);
  const provenance=readProbeProvenance(loader.type,selected?.block||log,b.physicalProbeModel||null);
  return selected?{...provenance,nativeProbeCount:selected.count}:provenance;
}
function summarize(results) {
  return Object.fromEntries(['PASS','FAIL','ERROR','SKIP','NOT_RUN'].map(k => [k, results.filter(r=>r.status===k).length]));
}
async function runCase(c, result, ctx) {
  const { root, config, workspace, cli, board, env, dir, analyze, sot, checkpoint } = ctx;
  const { port, resolvedPort: actualPort, board: BOARD, setup: SETUP } = board;
  const DISTRO = LOADERS[BOARD].distro;
  const resultPath = path.join(dir, 'case-result.json');
  function saveCase() { save(resultPath, result); checkpoint(); }
  try {
    saveCase();
    const gen = path.join(workspace, '.emscript'), hex = path.join(gen, '.out/main.out.hex');
    const elf = path.join(gen, '.out/main.out');
    // Only the previous generated images are removed. Never flash a stale image.
    fs.rmSync(hex, { force: true }); fs.rmSync(elf, { force: true });
    fs.rmSync(path.join(gen,"load.sh"), { force:true });
    const buildLog = path.join(dir, 'build.log');
    result.build = await runCli(cli, ['build', '-u', c.unit, '-B', BOARD, '-S', SETUP], workspace, buildLog, env, 120);
    saveCase();
    if (result.build.exitCode !== 0 || result.build.error || result.build.signal) {
      result.reason = 'Build failed or timed out';
      result.status = result.build.error || result.build.signal || [124,137].includes(result.build.exitCode) ? 'ERROR' : 'FAIL';
      return result.status === 'FAIL' ? 1 : 2;
    }
    const raw = fs.readFileSync(buildLog, 'utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
    const program = c.unit.replace(/^em\.prog\//, '').replace(/\.em\.ts$/, '');
    const header = raw.match(/^\s*building '([^']+)' for '([^']+)' with setup '([^']+)'/m);
    const image = raw.match(/text\((\d+)\), const\((\d+)\), data\((\d+)\), bss\((\d+)\), sha\(([0-9a-f]+)\)/i);
    const binding = fs.readFileSync(path.join(gen, '.BOARD'), 'utf8').trim();
    const props = JSON.parse(fs.readFileSync(path.join(gen, 'props.json'), 'utf8'));
    save(path.join(dir, 'props.json'), props);
    fs.writeFileSync(path.join(dir, 'BOARD.txt'), binding + '\n');
    check(header && header[1] === program && [BOARD, BOARD.split('://')[1]].includes(header[2]) && header[3] === SETUP, 'Build header mismatch; refusing to load');
    check(binding === BOARD && props['em.lang.BoardKind'] === BOARD && props['em.lang.Distro'] === DISTRO &&
      props['em.lang.SetupExtends'] === SETUP && props['em.lang.Prog'] === program, 'Board/setup/program mismatch; refusing to load');
    check(image, 'Missing size/signature data; refusing to load');
    check(fs.statSync(hex).size > 0 && fs.statSync(elf).size > 0, 'Missing fresh images; refusing to load');
    result.image = { text: Number(image[1]), const: Number(image[2]), data: Number(image[3]), bss: Number(image[4]),
      signature: image[5], hexSha256: sha(hex), elfSha256: sha(elf) };
    fs.copyFileSync(hex, path.join(dir, 'main.out.hex'), fs.constants.COPYFILE_EXCL);
    saveCase();
    check(fs.realpathSync(port) === actualPort, 'Serial port changed; refusing to load');
    const loader=prepareLoader(root,workspace,props,board,dir);
    result.loader={ exe:loader.exe, args:loader.args, cwd:loader.cwd,
      configSha256:loader.sourceSha256, selection:'explicit-serial',
      backend:loader.type==='xds110'?'dslite':loader.type,
      ...(loader.type==='openocd'?{helperHashes:loader.helperHashes,timeoutSeconds:loader.timeoutSeconds}:{}),
      ...(loader.type==='xds110'?{effectiveConfig:loader.effectiveConfig,
        effectiveConfigSha256:loader.effectiveConfigSha256,detailLog:loader.detailLog}: {}) };
    saveCase();
    console.log('Build verified; loading '+BOARD+' '+c.id+' via '+board.probeSerial);
    result.capture = await captureLoad(port,loader,workspace,dir,env,c,sot,()=>{
      result.probeProvenance=preflight(root,config,board,loader,dir,env);
      saveCase();
      check(sha(hex)===result.image.hexSha256 && sha(elf)===result.image.elfSha256,'Image changed before load');
    });
    const load = result.capture.load;
    check(fs.realpathSync(port) === actualPort, 'Serial device changed or disconnected during capture');
    saveCase();
    if (load.exitCode !== 0 || load.error || load.signal) {
      result.reason = 'Load failed or timed out';
      result.status = load.error || load.signal || [124,137].includes(load.exitCode) ? 'ERROR' : 'FAIL';
      return result.status === 'FAIL' ? 1 : 2;
    }
    const log = fs.readFileSync(path.join(dir, 'load.log'), 'utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
    result.probeProvenance.programmerSoftwareVersion=readProgrammerVersion(loader.type,log)||result.probeProvenance.programmerSoftwareVersion;
    if (loader.type==='jlink') {
      const selected=log.match(/^S\/N:\s*(\d+)\s*$/m);
      check(selected && selected[1]===board.probeSerial,'Programmer log did not confirm selected J-Link serial');
    } else if(loader.type==='openocd') {
      checkOpenOcdLog(log,board.probeSerial);
      result.loader.serialAssignmentConfirmed=true;
      result.loader.targetIdentityConfirmed=true;
      result.loader.protectedRegionsVerified=true;
      checkLoaderConfig(loader);
    } else {
      checkXdsDriverSerial(fs.readFileSync(loader.detailLog,'utf8'),board.probeSerial);
      result.loader.serialAssignmentConfirmed=true;
      checkLoaderConfig(loader);
    }
    check(sha(hex) === result.image.hexSha256 && sha(elf) === result.image.elfSha256, 'Image changed during load');
    try {
      check(result.capture.framingOffset >= 0, 'Missing fresh SOT');
      if (c.requiredReports) check(result.capture.observedReports === c.requiredReports,
        'Expected '+c.requiredReports+' complete reports, captured '+result.capture.observedReports);
      const raw=fs.readFileSync(path.join(dir,'console.bin'));
      result.verification = analyzeCapture(c,raw,frame(raw,sot),analyze);
      result.status = 'PASS'; delete result.reason; return 0;
    } catch (e) { result.status = 'FAIL'; result.reason = e.message; return 1; }
  } catch (e) {
    result.status = 'ERROR'; result.reason = e.message; return 2;
  } finally {
    result.finishedAt = now();
    saveCase();
  }
}
async function main(argv) {
  const o = args(argv); if (!o) return 0;
  check(process.platform === 'linux', 'Linux only in this version');
  const root=o.root, workspace=path.join(root,'workspace');
  const qual=path.join(root,'test/qualification'), output=path.join(qual,'results');
  const cli=path.join(root,'node_modules/.bin/emscript');
  const verifier=path.join(qual,'qualify-runtime.cjs');
  const {cases,analyze,SOT:sot}=require(verifier);
  check(Buffer.isBuffer(sot) && sot.equals(Buffer.from([0,0,...Array(13).fill(3)])), 'Verifier startup framing changed');
  const selected=selectCaseIds(o).map(id=>{
    const c=cases.find(c=>c.id===id);
    check(c?.kind===POLICY[id].kind,'Missing or changed verifier case '+id);
    return {...c,...POLICY[id]};
  });
  git(root,['check-ignore','-q','--','test/qualification/results/probe']);
  check(!git(root,['ls-files','--','test/qualification/results']), 'Output contains tracked files');
  fs.accessSync(cli,fs.constants.X_OK);
  fs.mkdirSync(output,{recursive:true});
  const lock = path.join(output, '.qualify.lock');
  fs.mkdirSync(lock);
  const env = { ...process.env }; delete env.WOKWI_CLI_TOKEN;
  let run, resultPath;
  try {
    fs.writeFileSync(path.join(lock, 'owner.json'), JSON.stringify({ pid: process.pid, mode: 'hardware', startedAt: now() }));
    const inventory=discover(root,o.config,env);
    if(!o.all && !o.probes.length) {
      const names=o.boards.filter(name=>name!=='all');
      for(const b of inventory.boards.filter(b=>b.board && b.status!=='FOUND' &&
        (!names.length || names.some(name=>b.board===name||b.board.split('://')[1]===name)))) {
        console.log('Excluded '+b.board+' via '+b.probeSerial+' | '+b.status);
      }
    }
    const boards=selectBoards(o,inventory);
    const dir=fs.mkdtempSync(path.join(output,'hardware-'+now().replace(/[:.]/g,'-')+'-'));
    resultPath=path.join(dir,'hardware-results.json');
    const jobs=boards.flatMap(b=>selected.map(c=>({b,c})));
    run={schemaVersion:4,strictSot:o.strictSot,mode:'hardware-multiboard-runtime',selection:{boardMode:boardSelectionMode(o),boardSelectors:o.boards,probeSelectors:o.probes,caseSelectors:o.ids},inventory,baud:BAUD,startedAt:now(),
      revision:git(root,['rev-parse','HEAD']),branch:git(root,['rev-parse','--abbrev-ref','HEAD']),
      gitStatusBefore:git(root,['status','--porcelain']),nodeVersion:process.version,
      emscriptVersion:command(cli,['--version'],workspace,env),cliSha256:sha(cli),
      packageLockSha256:sha(path.join(root,'package-lock.json')),verifierSha256:sha(verifier),utilitySha256:sha(__filename),
      discoverySha256:sha(path.join(qual,'discover-hardware.cjs')),
      results:jobs.map(({b,c})=>({board:b.board,setup:b.setup,probeType:b.probeType,probeSerial:b.probeSerial,
        port:b.port,resolvedPort:b.resolvedPort,consoleInterface:b.consoleInterface||null,id:c.id,unit:c.unit,kind:c.kind,postLoadCaptureMs:c.postLoadCaptureMs,requiredReports:c.requiredReports||null,
        status:'NOT_RUN',reason:'Pending'}))};
    const checkpoint=()=>{run.summary=summarize(run.results);
      run.passesWithWarnings=run.results.filter(r=>r.status==='PASS'&&r.warnings?.length).length;
      run.casesWithWarnings=run.results.filter(r=>r.warnings?.length).length;
      save(resultPath,run);};
    checkpoint();
    console.log('Hardware results: '+dir);
    let stop=false;
    for(let i=0;i<jobs.length;i++){
      const {b,c}=jobs[i],result=run.results[i];
      if(stop){result.reason='Not executed after earlier infrastructure or loading error';checkpoint();console.log('NOT_RUN '+b.board+' '+c.id);continue;}
      console.log('Running '+b.board+' '+c.id+' via '+b.probeSerial);
      const cd=path.join(dir,b.board.split('://')[1]+'-'+b.probeSerial,c.id);fs.mkdirSync(cd,{recursive:true});
      result.startedAt=now();result.status='ERROR';result.reason='Incomplete';
      await runCase(c,result,{root,config:o.config,workspace,cli,board:b,env,dir:cd,analyze,sot,checkpoint});
      console.log(result.status+' '+b.board+' '+c.id+(result.reason?' | '+result.reason:'')+(result.warnings?.length?' | WARNING: '+result.warnings.map(w=>w.message).join('; '):''));
      if(result.status==='ERROR'||(result.capture&&result.capture.load.exitCode!==0)) stop=true;
    }
    run.finishedAt=now();
    run.gitStatusAfter=git(root,['status','--porcelain']);
    run.exitCode=run.summary.ERROR||run.summary.NOT_RUN?2:run.summary.FAIL?1:0;
    checkpoint();
    const md=['# Multi-board hardware runtime qualification','','Revision: '+run.revision,'','| Board | Case | Status | Detail |','|---|---|---|---|',
      ...run.results.map(r=>'| '+r.board+' | '+r.id+' | '+r.status+' | '+((r.warnings?.length?'WARNING: '+r.warnings.map(w=>w.message).join('; ')+'; ':'')+(r.reason|| (r.verification?.metrics?.timing?'Mean interval '+r.verification.metrics.timing.meanMs.toFixed(2)+' ms':r.verification?.metrics?.usecs?'CoreMark '+r.verification.metrics.usecs+' us':'Verified console ('+r.verification?.bytes+' bytes)'))).replace(/[|\r\n]/g,' ')+' |'),
      '', 'Summary: '+JSON.stringify(run.summary),'Passes with warnings: '+run.passesWithWarnings,'Cases with warnings: '+run.casesWithWarnings,''];
    fs.writeFileSync(path.join(dir,'hardware-summary.md'),md.join('\n'));
    console.log(JSON.stringify(run.summary)); console.log('Passes with warnings: '+run.passesWithWarnings+'; cases with warnings: '+run.casesWithWarnings); console.log('Saved: '+resultPath);
    return run.exitCode;
  } finally { fs.rmSync(lock,{recursive:true,force:true}); }
}
if (require.main === module) main(process.argv.slice(2)).then(code=>{ process.exitCode=code; })
  .catch(e=>{ console.error('Hardware qualification error: '+e.message); process.exitCode=2; });
module.exports={frame,reportCount,analyzeCapture,captureLoad,prepareLoader,preflight,args,selectCaseIds,boardSelectionMode,selectBoards,readProbeProvenance,readProgrammerVersion,selectXdsConfig,selectXdsProbe,checkLoaderConfig,checkXdsDriverSerial,openocdLoadTemplate,openocdProbeInventory,checkOpenOcdLog};

