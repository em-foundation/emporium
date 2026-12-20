#!/usr/bin/env node
'use strict';
// Linux-only, 16-case nRF52 DK runtime qualification. Run from test/qualification/ in EM•porium.
// No third-party dependencies; one intended physical programming probe only.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const BOARD = 'nordic.nrf52://NRF52_DK';
const DISTRO = 'nordic.nrf52://nordic.distro.nrf52';
const SETUP = 'nordic.nrf52://flash-llvm';
const BAUD = 115200;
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
async function captureLoad(port, cli, cwd, dir, env, c, sot) {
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
    discarded += drain(fd, before, LIMIT - discarded);
    fs.closeSync(before); before = undefined;
    pending = runCli(cli, ['load'], cwd, path.join(dir, 'load.log'), env, 60);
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
    if (f.offset >= 0) {
      fs.writeFileSync(path.join(dir,'console-verified.bin'),f.frame);
      if (f.offset) fs.writeFileSync(path.join(dir,'prior-stream.bin'),raw.subarray(0,f.offset));
    }
    if (c.requiredReports) observedReports=reportCount(f.frame,c);
    return { load, bytes, discardedBeforeLoad: discarded, postLoadCaptureMs,
      framingOffset:f.offset, requiredReports:c.requiredReports||null,
      observedReports:c.requiredReports?observedReports:null, stopReason };
  } finally {
    // If a capture error occurs while programming, wait for the bounded load to exit.
    if (pending) await pending.catch(() => {});
    for (const x of [before, out, fd]) if (x !== undefined) fs.closeSync(x);
  }
}
function args(argv) {
  const o = { root: path.resolve(__dirname, '../..'), port: null, confirm: false, ids: [] };
  if (argv.length === 1 && argv[0] === '--help') {
    console.log('Usage: qualify-hardware.cjs --port /dev/serial/by-id/... --confirm-flash [--case ID ...] [--root REPO]\nDefault: all 16 nRF52 DK cases. --list: display cases. Only one intended programming probe may be connected.');
    return null;
  }
  if (argv.length === 1 && argv[0] === '--list') {
    for (const [id,p] of Object.entries(POLICY)) console.log(id + ' | ' + p.kind + ' | ' + p.postLoadCaptureMs + ' ms after load' + (p.requiredReports ? ' (stop after '+p.requiredReports+' reports)' : ''));
    return null;
  }
  for (let i = 0; i < argv.length; ++i) {
    const a = argv[i];
    if (a === '--confirm-flash') { o.confirm = true; continue; }
    check(['--port','--root','--case'].includes(a), 'Unknown option ' + a);
    const v = argv[++i]; check(v && !v.startsWith('--'), 'Missing value for ' + a);
    if (a === '--port') o.port = v;
    else if (a === '--root') o.root = path.resolve(v);
    else {
      check(Object.hasOwn(POLICY,v), 'Unknown case ' + v);
      check(!o.ids.includes(v), 'Duplicate case ' + v); o.ids.push(v);
    }
  }
  check(o.confirm && o.port, 'Specify --port and --confirm-flash; connect only the intended programming probe');
  return o;
}
function summarize(results) {
  return Object.fromEntries(['PASS','FAIL','ERROR','SKIP','NOT_RUN'].map(k => [k, results.filter(r=>r.status===k).length]));
}
async function runCase(c, result, ctx) {
  const { workspace, cli, port, actualPort, env, dir, analyze, sot, checkpoint } = ctx;
  const resultPath = path.join(dir, 'case-result.json');
  function saveCase() { save(resultPath, result); checkpoint(); }
  try {
    saveCase();
    const gen = path.join(workspace, '.emscript'), hex = path.join(gen, '.out/main.out.hex');
    const elf = path.join(gen, '.out/main.out');
    // Only the previous generated images are removed. Never flash a stale image.
    fs.rmSync(hex, { force: true }); fs.rmSync(elf, { force: true });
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
    check(header && header[1] === program && [BOARD, 'NRF52_DK'].includes(header[2]) && header[3] === SETUP, 'Build header mismatch; refusing to load');
    check(binding === BOARD && props['em.lang.BoardKind'] === BOARD && props['em.lang.Distro'] === DISTRO &&
      props['em.lang.SetupExtends'] === SETUP && props['em.lang.Prog'] === program, 'Board/setup/program mismatch; refusing to load');
    check(image, 'Missing size/signature data; refusing to load');
    check(fs.statSync(hex).size > 0 && fs.statSync(elf).size > 0, 'Missing fresh images; refusing to load');
    result.image = { text: Number(image[1]), const: Number(image[2]), data: Number(image[3]), bss: Number(image[4]),
      signature: image[5], hexSha256: sha(hex), elfSha256: sha(elf) };
    fs.copyFileSync(hex, path.join(dir, 'main.out.hex'), fs.constants.COPYFILE_EXCL);
    saveCase();
    check(fs.realpathSync(port) === actualPort, 'Serial port changed; refusing to load');
    console.log('Build verified; loading ' + c.id + ' (post-load capture ' + c.postLoadCaptureMs/1000 + 's)');
    result.capture = await captureLoad(port, cli, workspace, dir, env, c, sot);
    const load = result.capture.load;
    check(fs.realpathSync(port) === actualPort, 'Serial device changed or disconnected during capture');
    saveCase();
    if (load.exitCode !== 0 || load.error || load.signal) {
      result.reason = 'Load failed or timed out';
      result.status = load.error || load.signal || [124,137].includes(load.exitCode) ? 'ERROR' : 'FAIL';
      return result.status === 'FAIL' ? 1 : 2;
    }
    const log = fs.readFileSync(path.join(dir, 'load.log'), 'utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
    const loadHeader = log.match(/^\s*loading '([^']+)' for '([^']+)' with setup '([^']+)'/m);
    check(loadHeader && loadHeader[1] === program && [BOARD, 'NRF52_DK'].includes(loadHeader[2]) && loadHeader[3] === SETUP, 'Load header mismatch');
    check(sha(hex) === result.image.hexSha256 && sha(elf) === result.image.elfSha256, 'Image changed during load');
    try {
      check(result.capture.framingOffset >= 0, 'Missing fresh SOT');
      if (c.requiredReports) check(result.capture.observedReports === c.requiredReports,
        'Expected '+c.requiredReports+' complete reports, captured '+result.capture.observedReports);
      result.verification = analyze(c, fs.readFileSync(path.join(dir, 'console-verified.bin')));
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
  const port = path.resolve(o.port), actualPort = fs.realpathSync(port);
  check(fs.statSync(actualPort).isCharacterDevice(), 'Port is not a character device');
  const root = o.root, workspace = path.join(root, 'workspace');
  const qual = path.join(root, 'test/qualification'), output = path.join(qual, 'results');
  const cli = path.join(root, 'node_modules/.bin/emscript');
  const verifier = path.join(qual, 'qualify-runtime.cjs');
  const { cases, analyze, SOT: sot } = require(verifier);
  check(Buffer.isBuffer(sot) && sot.equals(Buffer.from([0,0,...Array(13).fill(3)])),
    'Verifier startup framing changed');
  const selected = (o.ids.length ? o.ids : Object.keys(POLICY)).map(id => {
    const c = cases.find(c => c.id === id);
    check(c?.kind === POLICY[id].kind, 'Missing or changed verifier case ' + id);
    return { ...c, ...POLICY[id] };
  });
  git(root, ['check-ignore', '-q', '--', 'test/qualification/results/probe']);
  check(!git(root, ['ls-files', '--', 'test/qualification/results']), 'Output contains tracked files');
  fs.accessSync(cli, fs.constants.X_OK);
  fs.mkdirSync(output, { recursive: true });
  const lock = path.join(output, '.qualify.lock');
  fs.mkdirSync(lock);
  const env = { ...process.env }; delete env.WOKWI_CLI_TOKEN;
  let run, resultPath;
  try {
    fs.writeFileSync(path.join(lock, 'owner.json'), JSON.stringify({ pid: process.pid, mode: 'hardware', startedAt: now() }));
    const dir = fs.mkdtempSync(path.join(output, 'hardware-' + now().replace(/[:.]/g, '-') + '-'));
    resultPath = path.join(dir, 'hardware-results.json');
    run = { schemaVersion: 2, mode: 'hardware-runtime', board: BOARD, setup: SETUP,
      port, resolvedPort: actualPort, baud: BAUD, startedAt: now(),
      revision: git(root, ['rev-parse', 'HEAD']), branch: git(root, ['rev-parse', '--abbrev-ref', 'HEAD']),
      gitStatusBefore: git(root, ['status', '--porcelain']), nodeVersion: process.version,
      emscriptVersion: command(cli, ['--version'], workspace, env), cliSha256: sha(cli),
      packageLockSha256: sha(path.join(root, 'package-lock.json')), verifierSha256: sha(verifier),
      utilitySha256: sha(__filename), selectedCases: selected.map(c=>({id:c.id,unit:c.unit,kind:c.kind,postLoadCaptureMs:c.postLoadCaptureMs,requiredReports:c.requiredReports||null})),
      results: selected.map(c=>({id:c.id, unit:c.unit, kind:c.kind, postLoadCaptureMs:c.postLoadCaptureMs, requiredReports:c.requiredReports||null, status:'NOT_RUN',reason:'Pending'})) };
    const checkpoint = () => { run.summary = summarize(run.results); save(resultPath, run); };
    checkpoint();
    console.log('Hardware results: ' + dir);
    let stop = false;
    for (let i=0;i<selected.length;i++) {
      const c=selected[i], result=run.results[i];
      if (stop) { result.reason='Not executed after earlier infrastructure error'; checkpoint(); console.log('NOT_RUN '+c.id+' | '+result.reason); continue; }
      console.log('Running '+c.id);
      const cd=path.join(dir,c.id); fs.mkdirSync(cd);
      result.startedAt=now(); result.status='ERROR'; result.reason='Incomplete';
      await runCase(c,result,{workspace,cli,port,actualPort,env,dir:cd,analyze,sot,checkpoint});
      console.log(result.status+' '+c.id+(result.reason?' | '+result.reason:''));
      // Ordinary compiler/verification failures may continue. Do not flash again
      // after infrastructure/binding errors, load failures or changed port identity.
      if(result.status==='ERROR' || (result.capture && result.capture.load.exitCode!==0)) stop=true;
    }
    run.finishedAt=now();
    run.gitStatusAfter=git(root,['status','--porcelain']);
    run.exitCode=run.summary.ERROR||run.summary.NOT_RUN?2:run.summary.FAIL?1:0;
    checkpoint();
    const md=['# nRF52 DK hardware runtime qualification','','Revision: '+run.revision,'','| Case | Status | Detail |','|---|---|---|',
      ...run.results.map(r=>'| '+r.id+' | '+r.status+' | '+(r.reason|| (r.verification?.metrics?.timing?'Mean interval '+r.verification.metrics.timing.meanMs.toFixed(2)+' ms':r.verification?.metrics?.usecs?'CoreMark '+r.verification.metrics.usecs+' us':'Verified console ('+r.verification?.bytes+' bytes)')).replace(/[|\r\n]/g,' ')+' |'),
      '', 'Summary: '+JSON.stringify(run.summary),''];
    fs.writeFileSync(path.join(dir,'hardware-summary.md'),md.join('\n'));
    console.log(JSON.stringify(run.summary)); console.log('Saved: '+resultPath);
    return run.exitCode;
  } finally { fs.rmSync(lock,{recursive:true,force:true}); }
}
if (require.main === module) main(process.argv.slice(2)).then(code=>{ process.exitCode=code; })
  .catch(e=>{ console.error('Hardware qualification error: '+e.message); process.exitCode=2; });
module.exports={captureLoad};
