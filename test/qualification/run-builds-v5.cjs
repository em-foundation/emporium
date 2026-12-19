#!/usr/bin/env node
'use strict';

// Build runner: select one or more exact filters, or explicitly run the entire matrix.
// No load, clean, source edits, Git writes, dependency installation or parallel builds.
// Usage: node run-builds-v5.cjs matrix.json --board <board-name>
//        node run-builds-v5.cjs matrix.json --unit <path> [--setup <qualified-name> ...]
//        node run-builds-v5.cjs matrix.json --all
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { validateCoverage } = require('./optimize-matrix-v1.cjs');

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function writeJson(file, value) {
    const temp = file + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n');
    fs.renameSync(temp, file);
}
function git(root, args) {
    const r = spawnSync('git', ['-C', root, ...args], {
        encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
    });
    if (r.error || r.status !== 0)
        throw new Error('Git metadata unavailable: ' + (r.error?.message || r.stderr));
    return r.stdout.trim();
}
function sha256(file) {
    return fs.existsSync(file)
        ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
        : null;
}
function select(args, matrix) {
    if (args.length === 1 && args[0] === '--all') {
        if (!matrix.builds.length) throw new Error('Empty build matrix.');
        return matrix.builds;
    }
    if (args.includes('--all')) throw new Error('--all must be used alone.');
    const filters = { unit: [], board: [], setup: [] };
    for (let i = 0; i < args.length; i += 2) {
        const key = args[i].slice(2);
        if (!args[i].startsWith('--') || !Object.hasOwn(filters, key) ||
            !args[i + 1] || args[i + 1].startsWith('--')) {
            throw new Error('Expected --unit, --board or --setup followed by an exact value.');
        }
        filters[key].push(args[i + 1]);
    }
    if (!Object.values(filters).some(values => values.length))
        throw new Error('Specify at least one --unit, --board or --setup, or explicitly select --all.');
    for (const [key, values] of Object.entries(filters)) {
        for (const value of values) {
            if (!matrix.builds.some(c => c[key] === value))
                throw new Error('Unknown ' + key + ': ' + value);
        }
    }
    const cases = matrix.builds.filter(c => Object.entries(filters)
        .every(([k, values]) => !values.length || values.includes(c[k])));
    if (!cases.length) throw new Error('No matching cases.');
    // Refuse silently unmatched requested setups or boards.
    for (const [k, values] of Object.entries(filters))
        for (const v of values)
            if (!cases.some(c => c[k] === v)) throw new Error('No selected case for ' + v);
    return cases;
}

function parseOutput(raw) {
    const s = raw.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
    const header = s.match(/^\s*building '([^']+)' for '([^']+)' with setup '([^']+)'/m);
    const translated = s.match(/^\s*translated\s+([\d.]+) sec .*?using \[(\d+)\/(\d+)\] units/m);
    const compiled = s.match(/^\s*compiled\s+([\d.]+) sec .*?image:\s*([^\r\n]+)/m);
    const sizes = {};
    let imageSignature = null;
    if (compiled) {
        for (const m of compiled[2].matchAll(/([A-Za-z][\w.-]*)\(([^()]*)\)/g)) {
            if (m[1] === 'sha') imageSignature = m[2];
            else if (/^\d+$/.test(m[2])) sizes[m[1]] = Number(m[2]);
            else sizes[m[1]] = m[2]; // Preserve unexpected emitted values verbatim.
        }
    }
    return {
        observedUnit: header?.[1] ?? null,
        observedBoard: header?.[2] ?? null,
        observedSetup: header?.[3] ?? null,
        translationSeconds: translated ? Number(translated[1]) : null,
        unitsUsed: translated ? Number(translated[2]) : null,
        unitsTotal: translated ? Number(translated[3]) : null,
        compilationSeconds: compiled ? Number(compiled[1]) : null,
        sizes: compiled && Object.keys(sizes).length ? sizes : null,
        imageSignature,
        imageSummary: compiled?.[2] ?? null
    };
}

function execute(cli, args, workspace, log) {
    const fd = fs.openSync(log, 'wx');
    const start = Date.now();
    let r;
    try {
        // Both streams in the same file preserve compiler diagnostic output.
        r = spawnSync(cli, args, { cwd: workspace, stdio: ['ignore', fd, fd], shell: false });
    } finally {
        fs.closeSync(fd);
    }
    return {
        exitCode: r.status, signal: r.signal,
        executionError: r.error?.message ?? null,
        wallSeconds: (Date.now() - start) / 1000
    };
}

// Capture the actual build-time binding, rather than trusting the display name
// or the post-build "properties" command (which may report saved defaults).
function captureBinding(workspace, dir, id, expectedBoard, expectedDistro) {
    const generated = path.join(workspace, '.emscript');
    const evidence = { boardFile: null, propsFile: null, generatedBoard: null,
        generatedBoardKind: null, generatedDistro: null, bindingMatches: false,
        bindingErrors: [] };
    try {
        evidence.generatedBoard = fs.readFileSync(path.join(generated, '.BOARD'), 'utf8').trim();
        evidence.boardFile = id + '-BOARD.txt';
        fs.writeFileSync(path.join(dir, evidence.boardFile), evidence.generatedBoard + '\n');
    } catch (err) { evidence.bindingErrors.push('.BOARD: ' + err.message); }
    try {
        const raw = fs.readFileSync(path.join(generated, 'props.json'), 'utf8');
        evidence.propsFile = id + '-props.json';
        fs.writeFileSync(path.join(dir, evidence.propsFile), raw);
        const props = JSON.parse(raw);
        evidence.generatedBoardKind = props['em.lang.BoardKind'] ?? null;
        evidence.generatedDistro = props['em.lang.Distro'] ?? null;
    } catch (err) { evidence.bindingErrors.push('props.json: ' + err.message); }
    evidence.bindingMatches = evidence.bindingErrors.length === 0 &&
        evidence.generatedBoard === expectedBoard &&
        evidence.generatedBoardKind === expectedBoard &&
        evidence.generatedDistro === expectedDistro;
    return evidence;
}

function main() {
    const [, , matrixFile, ...args] = process.argv;
    if (!matrixFile) throw new Error('Specify matrix.json and at least one filter, or --all.');
    const matrix = readJson(matrixFile);
    if (matrix.schemaVersion !== 1 || matrix.mode !== 'discovery-only' ||
        !Array.isArray(matrix.builds) || !path.isAbsolute(matrix.emporiumRoot))
        throw new Error('Expected a v1 discovery matrix.');
    if (matrix.buildCount !== matrix.builds.length ||
        new Set(matrix.builds.map(c => JSON.stringify([c.package,c.board,c.setup,c.unit]))).size !== matrix.builds.length)
        throw new Error('Matrix count mismatch or duplicate cases; regenerate matrix.json.');
    const cases = select(args, matrix);
    const fullRun = args.length === 1 && args[0] === '--all';
    if (matrix.coverage) {
        if (!fullRun) throw new Error('Optimized matrix requires --all; rediscover full matrix for a filtered pilot.');
        validateCoverage(matrix.coverage,cases);
    }
    const root = matrix.emporiumRoot;
    const workspace = path.join(root, 'workspace');
    const cli = path.join(root, 'node_modules', '.bin', 'emscript');
    fs.accessSync(cli, fs.constants.X_OK);
    for (const c of cases) {
        if (!c.unit.startsWith('em.prog/') || !c.unit.endsWith('.em.ts') ||
            c.unit.split('/').includes('..') ||
            !fs.statSync(path.join(workspace, c.unit)).isFile())
            throw new Error('Invalid or missing unit: ' + c.unit);
    }

    const metadata = {
        root, revision: git(root, ['rev-parse', 'HEAD']),
        branch: git(root, ['rev-parse', '--abbrev-ref', 'HEAD']),
        gitStatusBefore: git(root, ['status', '--porcelain']),
        nodeVersion: process.version, platform: process.platform, arch: process.arch,
        osRelease: os.release(), hostname: os.hostname(),
        emscriptPackageVersion: readJson(path.join(root, 'node_modules/emscript-cli/package.json')).version,
        packageLockSha256: sha256(path.join(root, 'package-lock.json')),
        cliSha256: sha256(cli), matrixSha256: sha256(matrixFile)
    };
    const parent = path.resolve('results');
    fs.mkdirSync(parent, { recursive: true });
    const dir = fs.mkdtempSync(path.join(parent, new Date().toISOString().replace(/[:.]/g, '-') + '-'));
    fs.copyFileSync(matrixFile, path.join(dir, 'matrix.json'), fs.constants.COPYFILE_EXCL);
    const resultFile = path.join(dir, 'results.json');
    const run = {
        schemaVersion: 2, runnerVersion: 5, mode: matrix.coverage ? 'build-only-optimized' : fullRun ? 'build-only-full' : 'build-only-pilot', startedAt: new Date().toISOString(),
        metadata, candidateCount: cases.length, selectedCases: cases, results: [],
        ...(matrix.coverage ? { coverage: matrix.coverage } : {}),
        finishedAt: null
    };
    writeJson(resultFile, run);
    console.log((matrix.coverage ? 'Optimized run: ' : fullRun ? 'Full run: ' : 'Pilot: ') + cases.length + ' sequential builds | ' + metadata.revision.slice(0, 12));
    console.log('Results: ' + dir);
    if (metadata.gitStatusBefore) console.log('WARNING: Git working tree is not clean.');

    for (const [i, c] of cases.entries()) {
        const id = String(i + 1).padStart(4, '0');
        const log = id + '.log';
        const propertiesLog = id + '-properties.log';
        const qualifiedBoard = c.package + '://' + c.board;
        const buildArgs = ['build', '-u', c.unit, '-B', qualifiedBoard, '-S', c.setup];
        const startedAt = new Date().toISOString();
        const execution = execute(cli, buildArgs, workspace, path.join(dir, log));
        const parsed = parseOutput(fs.readFileSync(path.join(dir, log), 'utf8'));
        const pass = execution.exitCode === 0 && !execution.executionError && !execution.signal;
        const expectedUnit = c.unit.replace(/^em\.prog\//, '').replace(/\.em\.ts$/, '');
        const observationsMatch = parsed.observedUnit === expectedUnit &&
            (parsed.observedBoard === c.board || parsed.observedBoard === qualifiedBoard) &&
            parsed.observedSetup === c.setup;
        const sizeComplete = parsed.sizes &&
            ['text', 'const', 'data', 'bss'].every(k => Number.isSafeInteger(parsed.sizes[k])) &&
            parsed.imageSignature !== null;
        const binding = captureBinding(workspace, dir, id, qualifiedBoard, c.distro);
        // A compiler exit of zero is insufficient: require actual board binding.
        const captureStatus = pass && (!sizeComplete || !observationsMatch || !binding.bindingMatches)
            ? 'REVIEW' : 'OK';
        const status = execution.executionError || execution.signal ? 'ERROR' :
            !pass ? 'FAIL' : captureStatus === 'REVIEW' ? 'INVALID' : 'PASS';
        // Post-build properties may be stale if initialization failed; retain them as evidence.
        const props = execute(cli, ['properties'], workspace, path.join(dir, propertiesLog));
        const entry = {
            ...c, qualifiedBoard, startedAt, command: [cli, ...buildArgs], ...execution, status,
            ...parsed, ...binding, observationsMatch, captureStatus,
            sizeUnit: null, // CLI numeric fields preserved until source confirms units.
            log, propertiesLog, propertiesExitCode: props.exitCode,
            propertiesError: props.executionError ?? props.signal
        };
        run.results.push(entry);
        writeJson(resultFile, run); // Checkpoint every completed case.
        const sizes = parsed.sizes ? Object.entries(parsed.sizes).map(([k,v]) => k + '=' + v).join(' ') : '';
        console.log('[' + (i + 1) + '/' + cases.length + '] ' + status + ' ' +
            qualifiedBoard + ' ' + c.setup + ' ' + path.basename(c.unit) +
            ' | exit=' + execution.exitCode + (sizes ? ' | ' + sizes : '') +
            (captureStatus === 'REVIEW' ? ' | CAPTURE REVIEW' : '') +
            (binding.bindingMatches ? ' | binding=OK' : ' | binding=UNVERIFIED'));
    }
    run.finishedAt = new Date().toISOString();
    run.metadata.gitStatusAfter = git(root, ['status', '--porcelain']);
    run.summary = Object.fromEntries(['PASS', 'FAIL', 'ERROR', 'INVALID'].map(s =>
        [s, run.results.filter(r => r.status === s).length]));
    run.summary.captureReview = run.results.filter(r => r.captureStatus === 'REVIEW').length;
    writeJson(resultFile, run);
    console.log('Summary: ' + JSON.stringify(run.summary));
    console.log('Saved: ' + resultFile);
    if (run.summary.FAIL || run.summary.ERROR || run.summary.INVALID || run.summary.captureReview) process.exitCode = 1;
}

try { main(); } catch (error) {
    console.error('Runner error: ' + error.message);
    process.exitCode = 2;
}
