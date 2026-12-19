#!/usr/bin/env node
'use strict';

// Read-only comparison of an accepted portable baseline with a V2+ runner result.
// Usage: node compare-builds-v2.cjs BASELINE.json RESULTS.json [--abs 32] [--pct 5]
// Output: comparisons/<timestamp>-<unique>/comparison.{json,md}
// Exit: 0 no new review flags; 1 review needed; 2 input/tool error.
// Exit 0 does NOT mean release approval or that existing failures are resolved.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { validateCoverage, checkPairs } = require('./optimize-matrix-v1.cjs');

const STATUSES = ['PASS', 'FAIL', 'INVALID', 'ERROR'];
const SIZE_FIELDS = ['text', 'const', 'data', 'bss'];
function fail(message) { throw new Error(message); }
function read(file) {
    const raw = fs.readFileSync(file);
    return { data: JSON.parse(raw), sha256: crypto.createHash('sha256').update(raw).digest('hex') };
}
function parseArgs(args) {
    if (args.length < 2) fail('Usage: node compare-builds-v2.cjs BASELINE.json RESULTS.json [--abs 32] [--pct 5]');
    const [baseline, current, ...opts] = args;
    const thresholds = { absolute: 32, percent: 5 };
    const seen = new Set();
    for (let i = 0; i < opts.length; i += 2) {
        const opt = opts[i], key = { '--abs': 'absolute', '--pct': 'percent' }[opt];
        const v = Number(opts[i + 1]);
        if (!key || seen.has(key) || !Number.isFinite(v) || v <= 0 ||
            (key === 'absolute' && !Number.isSafeInteger(v)))
            fail('Invalid threshold option: ' + opt + ' ' + (opts[i + 1] ?? ''));
        seen.add(key);
        thresholds[key] = v;
    }
    return { baseline, current, thresholds };
}
function identity(r) {
    for (const k of ['package','board','setup','unit'])
        if (typeof r[k] !== 'string' || !r[k]) fail('Missing case identity: ' + k);
    const qualifiedBoard = r.package + '://' + r.board;
    if (r.qualifiedBoard != null && r.qualifiedBoard !== qualifiedBoard)
        fail('Inconsistent board identifier: ' + r.qualifiedBoard);
    return { qualifiedBoard, setup: r.setup, unit: r.unit };
}
function key(r) {
    const i = identity(r);
    return JSON.stringify([i.qualifiedBoard, i.setup, i.unit]);
}
function index(rows, label) {
    if (!Array.isArray(rows)) fail(label + ' must be an array');
    const map = new Map();
    for (const r of rows) {
        const k = key(r);
        if (map.has(k)) fail('Duplicate case in ' + label + ': ' + k);
        map.set(k, r);
    }
    return map;
}
function validSize(v) { return Number.isSafeInteger(v) && v >= 0; }
function validateResults(map, label) {
    for (const [k,r] of map) {
        if (!STATUSES.includes(r.status)) fail(label + ': invalid status at ' + k);
        if (r.status === 'PASS' &&
            (r.exitCode !== 0 || r.bindingMatches !== true || r.observationsMatch !== true ||
             r.captureStatus !== 'OK' || !r.sizes ||
             !SIZE_FIELDS.every(f => validSize(r.sizes[f])) ||
             typeof r.imageSignature !== 'string' || !r.imageSignature))
            fail(label + ': PASS lacks verified build evidence at ' + k);
        if (r.status === 'FAIL' && (!Number.isInteger(r.exitCode) || r.exitCode === 0))
            fail(label + ': FAIL lacks a nonzero exit code at ' + k);
    }
}
function statusCounts(map) {
    return Object.fromEntries(STATUSES.map(s => [s, [...map.values()].filter(r => r.status === s).length]));
}
function verifySummary(data, map, label) {
    if (!data.summary) return;
    const counts = statusCounts(map);
    for (const s of STATUSES)
        if (data.summary[s] !== counts[s]) fail(label + ' summary does not match ' + s + ' records');
}
function compareSizes(old, now, thresholds) {
    const fields = [...new Set([...SIZE_FIELDS, ...Object.keys(old.sizes), ...Object.keys(now.sizes)])];
    const changes = [], issues = [];
    if (old.sizeUnit != null && now.sizeUnit != null && old.sizeUnit !== now.sizeUnit) {
        issues.push('Size units differ; metrics not compared');
        return { changes, issues };
    }
    for (const metric of fields) {
        const previous = old.sizes[metric], current = now.sizes[metric];
        if (!validSize(previous) || !validSize(current)) {
            issues.push(metric + ': missing or nonnumeric size field');
            continue;
        }
        if (previous === current) continue;
        const delta = current - previous;
        const percent = previous === 0 ? null : delta / previous * 100;
        const significant = previous === 0 ||
            Math.abs(delta) >= thresholds.absolute ||
            (percent !== null && Math.abs(delta) * 100 >= thresholds.percent * previous);
        changes.push({ metric, previous, current, delta, percent, significant });
    }
    return { changes, issues };
}
function evidence(r) {
    return r ? { status:r.status, exitCode:r.exitCode ?? null,
        sizes:r.sizes ?? null, sizeUnit:r.sizeUnit ?? null,
        imageSignature:r.imageSignature ?? null,
        log:r.log ?? r.rawLogName ?? null, bindingMatches:r.bindingMatches ?? null } : null;
}
function compareCase(id, old, now, selected, thresholds) {
    let classification, review = false, changes = [], issues = [], signatureChanged = null;
    if (!now) {
        classification = selected === false ? 'NOT_SELECTED' : 'MISSING';
        review = classification === 'MISSING';
    } else if (['ERROR','INVALID'].includes(now.status)) {
        classification = 'QUALIFICATION_PROBLEM'; review = true;
    } else if (!old) {
        classification = now.status === 'PASS' ? 'NEW_PASS' : 'NEW_FAIL';
        review = classification === 'NEW_FAIL';
    } else if (old.status === 'PASS' && now.status === 'FAIL') {
        classification = 'REGRESSION'; review = true;
    } else if (old.status === 'FAIL' && now.status === 'PASS') {
        classification = 'IMPROVEMENT';
    } else if (old.status === 'FAIL' && now.status === 'FAIL') {
        classification = 'OUTSTANDING_FAILURE';
    } else if (old.status === 'PASS' && now.status === 'PASS') {
        classification = 'PASS_TO_PASS';
        ({ changes, issues } = compareSizes(old, now, thresholds));
        signatureChanged = old.imageSignature !== now.imageSignature;
        review = changes.some(c => c.significant) || issues.length > 0;
    } else {
        classification = 'QUALIFICATION_PROBLEM'; review = true;
    }
    return { ...id, classification, review, previous:evidence(old), current:evidence(now),
        sizeChanges:changes, metricIssues:issues, signatureChanged };
}
function compare(baseline, current, thresholds) {
    if (baseline.documentType !== 'emporium-build-qualification-baseline' ||
        baseline.schemaVersion !== 1 ||
        baseline.baselineStatus !== 'accepted-size-reference-for-successful-cases-only')
        fail('Expected an explicitly accepted portable baseline (schema 1).');
    if (current.schemaVersion !== 2 || !Number.isInteger(current.runnerVersion) || current.runnerVersion < 2 ||
        !['build-only-full','build-only-pilot','build-only-optimized'].includes(current.mode))
        fail('Expected a V2+ build runner results.json (schema 2); unqualified V1 results are not accepted.');
    if (!baseline.metadata?.revision || !current.metadata?.revision)
        fail('Both files must record a source revision.');
    const old = index(baseline.results, 'baseline.results');
    const now = index(current.results, 'current.results');
    const selected = index(current.selectedCases, 'current.selectedCases');
    if (!old.size || !selected.size || current.candidateCount !== selected.size)
        fail('Empty baseline or inconsistent current selection count.');
    validateResults(old, 'baseline');
    validateResults(now, 'current');
    verifySummary(baseline, old, 'baseline');
    verifySummary(current, now, 'current');
    for (const r of old.values())
        if ((r.status === 'PASS' && r.qualificationDisposition !== 'accepted-size-reference') ||
            (r.status === 'FAIL' && r.qualificationDisposition !== 'outstanding-failure') ||
            !['PASS','FAIL'].includes(r.status))
            fail('Baseline includes an unaccepted or unsupported case: ' + key(r));
    for (const k of now.keys())
        if (!selected.has(k)) fail('Current result was not selected: ' + k);

    const optimized = current.mode === 'build-only-optimized';
    const omitted = new Map();
    let aliasChecks = [];
    if (optimized) {
        if (current.runnerVersion < 5) fail('Optimized results require runner V5+');
        validateCoverage(current.coverage,current.selectedCases);
        aliasChecks = checkPairs(current.coverage,current.results);
        for (const [i,g] of current.coverage.aliases.entries())
            for (const o of g.omissions)
                omitted.set(key(o.alias),{...o,check:aliasChecks[i]});
    } else if (current.coverage) fail('Unexpected alias coverage outside optimized mode');
    const keys = new Set([...old.keys(), ...selected.keys(), ...omitted.keys()]);
    const cases = [];
    for (const k of keys) {
        const b = old.get(k), n = now.get(k), s = selected.get(k), o=omitted.get(k);
        if (o) {
            cases.push({...identity(o.alias),classification:o.check.verified?'ALIAS_OMITTED':'ALIAS_UNVERIFIED',
                review:!o.check.verified,previous:evidence(b),current:null,
                aliasTarget:identity(o.target),aliasTargetEvidence:evidence(now.get(key(o.target))),
                representative:o.check.representative, sizeChanges:[],metricIssues:[],signatureChanged:null});
            continue;
        }
        // Optimized and full runs both account for baseline cases absent from the inventory.
        const included = s ? true : current.mode === 'build-only-pilot' ? false : null;
        cases.push(compareCase(identity(n ?? b ?? s), b, n, included, thresholds));
    }
    const warnings = [];
    const incomplete = !current.finishedAt || now.size !== selected.size;
    if (incomplete)
        warnings.push('Current run is incomplete; do not promote it.');
    if (optimized) {
        warnings.push('Optimized run: '+current.coverage.omittedCount+' alias cases were not executed; representative checks do not prove all omitted images equivalent. Use --full for exhaustive qualification.');
        if(aliasChecks.some(c=>!c.verified)) warnings.push('Alias representative verification failed; rerun exhaustive qualification.');
    }
    if (current.mode === 'build-only-pilot')
        warnings.push('Filtered run: unselected baseline cases are not requalified.');
    if (current.metadata.gitStatusBefore || current.metadata.gitStatusAfter)
        warnings.push('Current Git worktree was dirty before or after execution.');
    for (const f of ['platform','arch','nodeVersion','emscriptPackageVersion','packageLockSha256','cliSha256'])
        if (baseline.metadata[f] !== current.metadata[f])
            warnings.push('Provenance changed: ' + f + ' (' + (baseline.metadata[f] ?? 'unknown') + ' → ' + (current.metadata[f] ?? 'unknown') + ')');
    if ([...old.values(), ...now.values()].some(r => r.status === 'PASS' && r.sizeUnit == null))
        warnings.push('Size units not independently verified; thresholds apply to the raw CLI values, presumed bytes.');
    const classifications = {};
    for (const c of cases) classifications[c.classification] = (classifications[c.classification] || 0) + 1;
    const metrics = cases.flatMap(c => c.sizeChanges);
    const summary = {
        baselineCases:old.size, selectedCases:selected.size, currentCases:now.size,
        ...(optimized ? {originalCandidateCount:current.coverage.originalCandidateCount,aliasOmitted:omitted.size,
            aliasPairsVerified:aliasChecks.filter(c=>c.verified).length,aliasPairsUnverified:aliasChecks.filter(c=>!c.verified).length} : {}),
        baselineStatus:statusCounts(old), currentStatus:statusCounts(now),
        classifications,
        significantSizeCases:cases.filter(c => c.sizeChanges.some(x => x.significant)).length,
        significantSizeFields:metrics.filter(x => x.significant).length,
        minorSizeFields:metrics.filter(x => !x.significant).length,
        minorOnlySizeCases:cases.filter(c => c.sizeChanges.length && !c.sizeChanges.some(x=>x.significant)).length,
        metricReviewCases:cases.filter(c => c.metricIssues.length).length,
        changedSignatures:cases.filter(c => c.signatureChanged === true).length,
        signatureOnlyCases:cases.filter(c => c.signatureChanged === true && !c.sizeChanges.length && !c.metricIssues.length).length,
        reviewCases:cases.filter(c => c.review).length
    };
    const byBoard = {};
    for (const c of cases) {
        const row = byBoard[c.qualifiedBoard] ??= { baselinePass:0, baselineFail:0, currentPass:0, currentFail:0,
            improvements:0, regressions:0, outstanding:0, significant:0, missing:0, notSelected:0, aliasOmitted:0, aliasUnverified:0, review:0 };
        if (c.previous?.status === 'PASS') row.baselinePass++;
        if (c.previous?.status === 'FAIL') row.baselineFail++;
        if (c.current?.status === 'PASS') row.currentPass++;
        if (c.current?.status === 'FAIL') row.currentFail++;
        if (c.classification === 'IMPROVEMENT') row.improvements++;
        if (c.classification === 'REGRESSION') row.regressions++;
        if (c.classification === 'OUTSTANDING_FAILURE') row.outstanding++;
        if (c.classification === 'MISSING') row.missing++;
        if (c.classification === 'NOT_SELECTED') row.notSelected++;
        if (c.classification === 'ALIAS_OMITTED') row.aliasOmitted++;
        if (c.classification === 'ALIAS_UNVERIFIED') row.aliasUnverified++;
        if (c.sizeChanges.some(x => x.significant)) row.significant++;
        if (c.review) row.review++;
    }
    return { summary, byBoard, warnings, cases, ...(optimized?{aliasChecks}:{}), reviewNeeded:incomplete || summary.reviewCases > 0 };
}
const short = unit => unit?.replace(/^em\.prog\//,'').replace(/\.em\.ts$/,'') ?? '-';
const md = v => String(v ?? '—').replace(/\|/g,'\\|').replace(/[\r\n]/g,' ');
const signed = v => v > 0 ? '+'+v : String(v);
const percent = v => v === null ? 'from zero' : (v > 0 ? '+' : '') + v.toFixed(2) + '%';
function markdown(r) {
    const lines = [];
    const line = s => lines.push(s ?? '');
    const table = (headers, rows) => {
        line('| ' + headers.map(md).join(' | ') + ' |');
        line('| ' + headers.map(() => '---').join(' | ') + ' |');
        for (const row of rows) line('| ' + row.map(md).join(' | ') + ' |');
        line();
    };
    line('# EM•porium build regression comparison');
    line();
    line('Baseline: `'+r.baseline.revision+'` · CLI '+r.baseline.emscriptPackageVersion);
    line('Current: `'+r.current.revision+'` · CLI '+r.current.emscriptPackageVersion);
    line();
    line('Significant: absolute delta ≥ '+r.thresholds.absolute+' **OR** relative delta ≥ '+r.thresholds.percent+
         '%; any nonzero change from zero. Increases and decreases included.');
    line('**'+(r.reviewNeeded?'REVIEW REQUIRED':'No new review flags')+
        '** — comparison result only; existing failures are not release approval.');
    line();
    table(['Metric','Count'], [
        ['Baseline cases',r.summary.baselineCases],['Selected current cases',r.summary.selectedCases],
        ['Completed current cases',r.summary.currentCases],
        ...Object.entries(r.summary.classifications),
        ['Significant size cases',r.summary.significantSizeCases],['Significant size fields',r.summary.significantSizeFields],
        ['Minor changed size fields',r.summary.minorSizeFields],['Changed image signatures',r.summary.changedSignatures],
        ['Signature-only cases',r.summary.signatureOnlyCases],['Cases requiring review',r.summary.reviewCases]
    ]);
    line('## Results by board');
    table(['Board','Old P/F','New P/F','Improvements','Regressions','Outstanding','Significant size cases','Missing','Not selected','Alias omitted','Alias unverified'],
        Object.entries(r.byBoard).map(([b,x])=>[b,x.baselinePass+'/'+x.baselineFail,x.currentPass+'/'+x.currentFail,
            x.improvements,x.regressions,x.outstanding,x.significant,x.missing,x.notSelected,x.aliasOmitted,x.aliasUnverified]));
    if(r.warnings.length) {line('## Provenance and coverage notes');for(const w of r.warnings)line('- '+w);line();}
    if (r.aliasChecks) {
        line('## Optimized coverage — omitted cases are not measured passes');
        table(['Board','Alias setup','Target setup','Representative','Omitted','Verification'],r.aliasChecks.map(c=>[c.package+'://'+c.board,c.aliasSetup,c.targetSetup,short(c.representative),c.omittedCount,c.verified?'Verified':'UNVERIFIED: '+c.reason]));
    }
    const statuses=r.cases.filter(c=>!['PASS_TO_PASS','NOT_SELECTED','ALIAS_OMITTED'].includes(c.classification));
    line('## Status changes and outstanding failures');
    if(statuses.length) table(['Classification','Board','Setup','Program','Old','New','Current log'],
        statuses.map(c=>[c.classification,c.qualifiedBoard,c.setup,short(c.unit),c.previous?.status,c.current?.status,c.current?.log]));
    else {line('None.');line();}
    for(const [heading,significant] of [['Significant size changes',true],['Minor size changes',false]]) {
        line('## '+heading);
        const rows=r.cases.flatMap(c=>c.sizeChanges.filter(m=>m.significant===significant).map(m=>[
            c.qualifiedBoard,c.setup,short(c.unit),m.metric,m.previous,m.current,signed(m.delta),percent(m.percent)]));
        if(rows.length)table(['Board','Setup','Program','Metric','Old','New','Delta','Percent'],rows);
        else {line('None.');line();}
    }
    line('## Image signature changes without size changes (informational)');
    const sameSize=r.cases.filter(c=>c.signatureChanged && !c.sizeChanges.length && !c.metricIssues.length);
    if(sameSize.length) table(['Board','Setup','Program','Old SHA','New SHA'],sameSize.map(c=>[
        c.qualifiedBoard,c.setup,short(c.unit),c.previous.imageSignature,c.current.imageSignature]));
    else {line('None.');line();}
    const issueCases=r.cases.filter(c=>c.metricIssues.length);
    if(issueCases.length) {line('## Size metric evidence problems');
        table(['Board','Setup','Program','Issue'],issueCases.map(c=>[c.qualifiedBoard,c.setup,short(c.unit),c.metricIssues.join('; ')]));}
    line('Baseline and input run were read only. No baseline promotion performed.');
    return lines.join('\n')+'\n';
}
function main() {
    const opts = parseArgs(process.argv.slice(2));
    const b=read(opts.baseline), n=read(opts.current);
    const r={schemaVersion:1, generatedAt:new Date().toISOString(), thresholds:opts.thresholds,
        baseline:{revision:b.data.metadata?.revision,emscriptPackageVersion:b.data.metadata?.emscriptPackageVersion,sha256:b.sha256},
        current:{revision:n.data.metadata?.revision,emscriptPackageVersion:n.data.metadata?.emscriptPackageVersion,sha256:n.sha256,mode:n.data.mode},
        ...compare(b.data,n.data,opts.thresholds)};
    const parent=path.resolve('comparisons');
    fs.mkdirSync(parent,{recursive:true});
    const dir=fs.mkdtempSync(path.join(parent,new Date().toISOString().replace(/[:.]/g,'-')+'-'));
    fs.writeFileSync(path.join(dir,'comparison.json'),JSON.stringify(r,null,2)+'\n');
    fs.writeFileSync(path.join(dir,'comparison.md'),markdown(r));
    console.log('Baseline: '+r.baseline.revision.slice(0,12)+' | Current: '+r.current.revision.slice(0,12));
    console.log('Current: '+JSON.stringify(r.summary.currentStatus));
    console.log('Status: '+JSON.stringify(r.summary.classifications));
    if(r.aliasChecks) console.log('Coverage: '+r.summary.currentCases+'/'+r.summary.originalCandidateCount+' measured | '+r.summary.aliasOmitted+' omitted | representative pairs '+r.summary.aliasPairsVerified+' verified, '+r.summary.aliasPairsUnverified+' unverified');
    console.log('Significant size cases: '+r.summary.significantSizeCases+' | fields: '+r.summary.significantSizeFields);
    console.log('Minor size fields: '+r.summary.minorSizeFields+' | changed signatures: '+r.summary.changedSignatures);
    console.log('Review cases: '+r.summary.reviewCases);
    for (const w of r.warnings) console.log('NOTE: '+w);
    console.log('Saved: '+dir);
    process.exitCode=r.reviewNeeded ? 1 : 0;
}
if (require.main === module) {
    try { main(); } catch(err) { console.error('Comparison error: '+err.message); process.exitCode=2; }
}
module.exports={compare,compareSizes,parseArgs,markdown};
