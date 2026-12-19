#!/usr/bin/env node
'use strict';

// Orchestrates discovery, alias reduction, V5 build runner and V2 comparator.
// Optimized by default; --full or exact filters use the full discovery matrix.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const { optimize } = require('./optimize-matrix-v1.cjs');

const QUAL = __dirname;
const ROOT = path.resolve(QUAL, '../..');
const OUTPUT = path.join(QUAL, 'results');
const BASELINES = path.join(QUAL, 'baselines');
const HELP = `Usage: node test/qualification/qualify.cjs [options]
  --full                         All discovered cases (default: optimized)
  --board <name>                 Exact board filter; repeat to select more
  --setup <qualified-name>       Exact setup filter; repeat to select more
  --unit <workspace-relative>    Exact unit filter; repeat to select more
  --baseline <file>              Explicit accepted baseline (default: latest timestamped)
  --abs <bytes>                  Absolute threshold (default: 32)
  --pct <percent>                Relative threshold (default: 5)
  --help                         Print this help
Exit: 0 all selected builds pass and no new review flags;
      1 build failures or review required; 2 input/tool/incomplete run error.
Output: test/qualification/results/<invocation>/ (Git-ignored).`;

function fail(message) { throw new Error(message); }
function parse(args) {
    const out = { filters: [], comparison: [] };
    const singles = new Set();
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === '--help' || arg === '-h') {
            if (args.length !== 1) fail('--help must be used alone');
            return { help: true };
        }
        if (arg === '--full') {
            if (out.full) fail('Duplicate --full');
            out.full = true; continue;
        }
        if (!['--board','--setup','--unit','--baseline','--abs','--pct'].includes(arg))
            fail('Unknown option: ' + arg);
        const value = args[++i];
        if (!value || value.startsWith('--')) fail('Missing value for ' + arg);
        if (['--board','--setup','--unit'].includes(arg)) {
            out.filters.push(arg,value); continue;
        }
        if (singles.has(arg)) fail('Duplicate ' + arg);
        singles.add(arg);
        if (arg === '--baseline') out.baseline = path.resolve(value);
        else {
            const n = Number(value);
            if (!Number.isFinite(n) || n <= 0 || (arg === '--abs' && !Number.isSafeInteger(n)))
                fail('Invalid threshold: ' + arg + ' ' + value);
            out.comparison.push(arg,value);
        }
    }
    if (out.full && out.filters.length) fail('--full cannot be combined with filters');
    return out;
}
function json(file) { return JSON.parse(fs.readFileSync(file,'utf8')); }
function digest(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function baselineInfo(file) {
    const b = json(file);
    if (b.documentType !== 'emporium-build-qualification-baseline' || b.schemaVersion !== 1 ||
        b.baselineStatus !== 'accepted-size-reference-for-successful-cases-only' ||
        !b.acceptedBy || !b.metadata?.revision || !Array.isArray(b.results) || !b.results.length)
        fail('Not an accepted compatible baseline: ' + file);
    return b;
}
function chooseBaseline(explicit) {
    if (explicit) { baselineInfo(explicit); return explicit; }
    const candidates = fs.readdirSync(BASELINES,{withFileTypes:true})
        .filter(e=>e.isFile())
        .map(e=>({name:e.name, match:e.name.match(/^.+-(\d{8}T\d{6}Z)-([0-9a-f]{7,40})-build-baseline\.json$/)}))
        .filter(e=>e.match)
        .sort((a,b)=>b.match[1].localeCompare(a.match[1]));
    if (!candidates.length) fail('No timestamped baselines; specify --baseline.');
    if (candidates.length>1 && candidates[0].match[1]===candidates[1].match[1])
        fail('Latest timestamp is ambiguous; specify --baseline.');
    const c=candidates[0],file=path.join(BASELINES,c.name),b=baselineInfo(file);
    if (!b.metadata.revision.startsWith(c.match[2])) fail('Baseline filename/revision mismatch: '+c.name);
    const completion = new Date(b.sourceRun?.finishedAt);
    if (!Number.isFinite(completion.valueOf()) ||
        completion.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z' !== c.match[1])
        fail('Baseline filename/completion timestamp mismatch: '+c.name);
    return file;
}
function git(args) {
    const r=spawnSync('git',['-C',ROOT,...args],{encoding:'utf8'});
    if (r.error || r.signal) fail('Git unavailable: '+(r.error?.message??r.signal));
    return r;
}
function verifyOutputIgnored() {
    const relative='test/qualification/results';
    const ignored=git(['check-ignore','-q','--',relative+'/probe']);
    if (ignored.status!==0) fail('Add /results/ to test/qualification/.gitignore before running.');
    const tracked=git(['ls-files','--',relative]);
    if (tracked.status!==0 || tracked.stdout.trim()) fail('Output tree contains tracked files or Git check failed.');
}
function child(script,args,cwd,stdout='inherit') {
    const r=spawnSync(process.execPath,[path.join(QUAL,script),...args],
        {cwd,stdio:['ignore',stdout,'inherit']});
    if (r.error || r.signal || r.status===null) fail(script+' interrupted or could not execute: '+(r.error?.message??r.signal));
    return r.status;
}
function soleOutput(parent,filename) {
    const dirs=fs.readdirSync(parent,{withFileTypes:true}).filter(e=>e.isDirectory());
    if (dirs.length!==1) fail('Expected exactly one output directory in '+parent);
    const file=path.join(parent,dirs[0].name,filename);
    if (!fs.statSync(file).isFile()) fail('Missing output: '+file);
    return file;
}
function main(args) {
    const opts=parse(args);
    if (opts.help) { console.log(HELP); return 0; }
    const baseline=chooseBaseline(opts.baseline);
    const before=digest(baseline);
    for (const name of ['discover-matrix-v1.cjs','run-builds-v5.cjs','compare-builds-v2.cjs'])
        fs.accessSync(path.join(QUAL,name),fs.constants.R_OK);
    verifyOutputIgnored();
    fs.mkdirSync(OUTPUT,{recursive:true});
    // Prevent overlapping wrapper runs in this checkout. Existing external
    // runner and VS Code builds are not covered by this lock.
    const lock=path.join(OUTPUT,'.qualify.lock');
    try { fs.mkdirSync(lock); } catch(e) {
        if(e.code==='EEXIST') fail('Qualification lock exists: '+lock+
            '. Confirm no active build before removing a stale lock.');
        throw e;
    }
    try {
        fs.writeFileSync(path.join(lock,'owner.json'),JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
        const dir=fs.mkdtempSync(path.join(OUTPUT,new Date().toISOString().replace(/[:.]/g,'-')+'-'));
        console.log('Qualification: '+dir);
        console.log('Baseline: '+baseline);
        const matrix=path.join(dir,'matrix.json');
        const fd=fs.openSync(matrix,'wx');
        let discoveryCode;
        try { discoveryCode=child('discover-matrix-v1.cjs',[ROOT],dir,fd); }
        finally { fs.closeSync(fd); }
        if(discoveryCode!==0) fail('Discovery failed (exit '+discoveryCode+'). Evidence: '+dir);
        const m=json(matrix);
        if(m.schemaVersion!==1 || m.emporiumRoot!==ROOT || !Array.isArray(m.builds) ||
            !m.builds.length || m.buildCount!==m.builds.length)
            fail('Invalid discovery output: '+matrix);
        let selectedMatrix=matrix;
        if(!opts.full&&!opts.filters.length) {
            const reduced=optimize(m);
            if(reduced.coverage.omittedCount) {
                selectedMatrix=path.join(dir,'matrix-optimized.json');
                fs.writeFileSync(selectedMatrix,JSON.stringify(reduced,null,2)+'\n',{flag:'wx'});
                console.log('Optimized: '+m.buildCount+' -> '+reduced.buildCount+' actual builds; '+reduced.coverage.omittedCount+' omitted; '+reduced.coverage.aliases.length+' representative pairs');
            } else console.log('No eligible default aliases; using exhaustive matrix.');
        }
        const runnerCode=child('run-builds-v5.cjs',[selectedMatrix,...(opts.filters.length?opts.filters:['--all'])],dir);
        if(![0,1].includes(runnerCode)) fail('Build runner failed (exit '+runnerCode+'). Evidence: '+dir);
        const resultFile=soleOutput(path.join(dir,'results'),'results.json');
        const run=json(resultFile);
        if(!run.finishedAt || !run.summary || !Array.isArray(run.results) ||
            !Array.isArray(run.selectedCases) || run.results.length!==run.candidateCount ||
            run.selectedCases.length!==run.candidateCount ||
            run.metadata?.matrixSha256!==digest(selectedMatrix))
            fail('Incomplete or inconsistent build results: '+resultFile);
        if(digest(baseline)!==before) fail('Baseline changed during build; comparison aborted.');
        const compareCode=child('compare-builds-v2.cjs',[baseline,resultFile,...opts.comparison],dir);
        if(![0,1].includes(compareCode)) fail('Comparator failed (exit '+compareCode+'). Evidence: '+dir);
        const comparison=soleOutput(path.join(dir,'comparisons'),'comparison.json');
        const report=json(comparison);
        if(report.baseline?.sha256!==before || report.current?.sha256!==digest(resultFile))
            fail('Comparison input fingerprints mismatch.');
        const code=runnerCode===1 || compareCode===1 ? 1 : 0;
        fs.writeFileSync(path.join(dir,'qualification.json'),JSON.stringify({
            schemaVersion:1,finishedAt:new Date().toISOString(),mode:run.mode,
            baseline:path.relative(ROOT,baseline),baselineSha256:before,revision:run.metadata.revision,
            fullMatrix:'matrix.json',matrix:path.basename(selectedMatrix),results:path.relative(dir,resultFile),
            comparison:path.relative(dir,comparison),runnerExitCode:runnerCode,
            comparatorExitCode:compareCode,exitCode:code
        },null,2)+'\n');
        console.log('Qualification exit: '+code+' (build='+runnerCode+', compare='+compareCode+')');
        console.log('Results: '+resultFile);
        console.log('Report: '+path.join(path.dirname(comparison),'comparison.md'));
        return code;
    } finally {
        fs.rmSync(lock,{recursive:true,force:true});
    }
}
if(require.main===module) {
    try { process.exitCode=main(process.argv.slice(2)); }
    catch(e) { console.error('Qualification error: '+e.message); process.exitCode=2; }
}
module.exports={parse,chooseBaseline,main};
