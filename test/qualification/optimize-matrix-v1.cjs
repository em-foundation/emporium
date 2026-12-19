#!/usr/bin/env node
'use strict';

// Conservative, direct setup aliases only. The representative is an actual
// paired build; omitted aliases never become measured results.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const REPRESENTATIVE='em.prog/em.examples.combo/Ex03_HelloBlinkerTickerButtonP.em.ts';
const key=c=>JSON.stringify([c.package,c.board,c.setup,c.unit]);
const groupKey=c=>JSON.stringify([c.package,c.board,c.setup]);
const fail=s=>{throw new Error(s)};
function indexes(rows,label) {
    if(!Array.isArray(rows)) fail('Missing '+label);
    const map=new Map();
    for(const c of rows) {
        if(!c || !['package','distro','board','setup','unit'].every(k=>typeof c[k]==='string'&&c[k]))
            fail('Bad case in '+label);
        const k=key(c);
        if(map.has(k)) fail('Duplicate case in '+label+': '+k);
        map.set(k,c);
    }
    return map;
}
function directAlias(root,pkg) {
    // Reject anything other than exactly the one section and one inheritance
    // property. A changed/default override means build it rather than guess.
    const file=path.join(root,'workspace',pkg,'setup-default.ini');
    const raw=fs.readFileSync(file,'utf8');
    const lines=raw.split(/\r?\n/).map(s=>s.replace(/#.*$/,'').trim()).filter(Boolean);
    if(lines.length!==2 || lines[0]!=='[em.lang]') return null;
    const m=lines[1].match(/^SetupExtends\s*=\s*([^\s]+)$/);
    if(!m || !m[1].startsWith(pkg+'://')) return null;
    const name=m[1].slice(pkg.length+3);
    if(!/^[A-Za-z0-9_.-]+$/.test(name)||name==='default') return null;
    if(!fs.existsSync(path.join(root,'workspace',pkg,'setup-'+name+'.ini'))) return null;
    return {targetSetup:m[1],definitionSha256:crypto.createHash('sha256').update(raw).digest('hex')};
}
function optimize(matrix,representative=REPRESENTATIVE) {
    if(matrix.schemaVersion!==1||matrix.mode!=='discovery-only'||matrix.coverage||
       !Array.isArray(matrix.builds)||matrix.buildCount!==matrix.builds.length)
        fail('Expected complete V1 discovery matrix');
    const full=indexes(matrix.builds,'full matrix');
    const groups=new Map();
    for(const c of matrix.builds) {
        if(c.setup!==c.package+'://default') continue;
        const k=groupKey(c);
        if(!groups.has(k)) groups.set(k,[]);
        groups.get(k).push(c);
    }
    const aliases=[],omitted=new Set();
    for(const cases of groups.values()) {
        const first=cases[0],a=directAlias(matrix.emporiumRoot,first.package);
        if(!a) continue;
        const rep=cases.find(c=>c.unit===representative);
        if(!rep || cases.length<2) continue;
        // Require matching same-board same-distro target for every candidate.
        if(!cases.every(c=>full.get(key({...c,setup:a.targetSetup}))?.distro===c.distro)) continue;
        const omissions=cases.filter(c=>c.unit!==representative).map(c=>({
            alias:c,target:full.get(key({...c,setup:a.targetSetup}))
        }));
        for(const entry of omissions) omitted.add(key(entry.alias));
        aliases.push({package:first.package,board:first.board,distro:first.distro,aliasSetup:first.setup,
            targetSetup:a.targetSetup,definitionSha256:a.definitionSha256,
            representative:rep,representativeTarget:full.get(key({...rep,setup:a.targetSetup})),
            omissions});
    }
    const builds=matrix.builds.filter(c=>!omitted.has(key(c)));
    const coverage={schemaVersion:1,mode:'default-alias-reduced',originalCandidateCount:matrix.buildCount,
        selectedCount:builds.length,omittedCount:omitted.size,aliases};
    validateCoverage(coverage,builds);
    const summary=Array.isArray(matrix.summary)?matrix.summary.map(row=>({...row,
        originalBuilds:row.builds,builds:builds.filter(c=>c.package===row.package).length})):matrix.summary;
    return {...matrix,buildCount:builds.length,builds,summary,coverage};
}
function validateCoverage(coverage,selected) {
    if(coverage?.schemaVersion!==1||coverage.mode!=='default-alias-reduced'||
       !Array.isArray(coverage.aliases)) fail('Invalid alias coverage schema');
    const actual=indexes(selected,'selected cases'), omissions=new Map(), groups=new Set();
    const same=(a,b)=>a.package===b.package&&a.board===b.board&&a.distro===b.distro&&a.unit===b.unit;
    for(const g of coverage.aliases) {
        const {representative:r,representativeTarget:t}=g;
        const group=JSON.stringify([g.package,g.board,g.aliasSetup]);
        if(groups.has(group)) fail('Duplicate alias group');
        groups.add(group);
        if(!r||!t||!Array.isArray(g.omissions)||!g.omissions.length||
            g.aliasSetup!==g.package+'://default'||g.targetSetup===g.aliasSetup||
            !g.targetSetup.startsWith(g.package+'://')||!(/^[0-9a-f]{64}$/.test(g.definitionSha256))||
            r.package!==g.package||r.board!==g.board||r.distro!==g.distro||
            r.setup!==g.aliasSetup||t.setup!==g.targetSetup||!same(r,t)||
            actual.get(key(r))?.distro!==r.distro||actual.get(key(t))?.distro!==t.distro)
            fail('Invalid representative pair: '+group);
        for(const o of g.omissions) {
            const a=o.alias,b=o.target;
            if(!a||!b||a.package!==g.package||a.board!==g.board||a.distro!==g.distro||
                a.setup!==g.aliasSetup||b.setup!==g.targetSetup||!same(a,b)||
                actual.has(key(a))||omissions.has(key(a))||actual.get(key(b))?.distro!==b.distro)
                fail('Invalid omitted case: '+group);
            omissions.set(key(a),g);
        }
    }
    if(coverage.selectedCount!==actual.size||coverage.omittedCount!==omissions.size||
       coverage.originalCandidateCount!==actual.size+omissions.size)
        fail('Inconsistent optimized coverage counts');
    return omissions;
}
function checkPairs(coverage,results) {
    const records=indexes(results,'measured results');
    const checks=coverage.aliases.map(g=>{
        const a=records.get(key(g.representative)),b=records.get(key(g.representativeTarget));
        const sizes=a?.sizes&&b?.sizes&&Object.keys(a.sizes).length===Object.keys(b.sizes).length&&
            Object.entries(a.sizes).every(([k,v])=>Number.isSafeInteger(v)&&v>=0&&b.sizes[k]===v);
        const valid=x=>x?.status==='PASS'&&x.exitCode===0&&x.bindingMatches===true&&
            x.observationsMatch===true&&x.captureStatus==='OK'&&x.imageSignature;
        const verified=Boolean(valid(a)&&valid(b)&&sizes&&a.sizeUnit===b.sizeUnit&&a.imageSignature===b.imageSignature);
        return {package:g.package,board:g.board,distro:g.distro,aliasSetup:g.aliasSetup,targetSetup:g.targetSetup,
            representative:g.representative.unit,omittedCount:g.omissions.length,verified,
            reason:verified?'Paired PASS with identical sizes and signature':'Pair missing, not verified PASS, or size/signature mismatch',
            aliasStatus:a?.status??null,targetStatus:b?.status??null};
    });
    return checks;
}
if(require.main===module) {
    try {
        if(process.argv.length!==3) fail('Usage: node optimize-matrix-v1.cjs FULL_MATRIX.json > optimized-matrix.json');
        const result=optimize(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
        console.error('Optimized: '+result.coverage.originalCandidateCount+' -> '+result.buildCount+
            ' builds; '+result.coverage.aliases.length+' representative pairs; '+result.coverage.omittedCount+' omitted');
        console.log(JSON.stringify(result,null,2));
    } catch(e) {console.error('Optimization error: '+e.message);process.exitCode=2;}
}
module.exports={optimize,validateCoverage,checkPairs,REPRESENTATIVE};
