const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const here=__dirname,src=path.join(here,'qualify-runtime.cjs'),{cases}=require(src);
const repo=fs.mkdtempSync(path.join(os.tmpdir(),'emporium-runtime-mock-'));
const qual=path.join(repo,'test/qualification'),work=path.join(repo,'workspace'),bin=path.join(repo,'node_modules/.bin');
function write(p,s,mode){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s,{mode});}
function exec(exe,args,opts={}){const r=spawnSync(exe,args,{cwd:repo,encoding:'utf8',...opts});assert.equal(r.status,0,r.stderr+r.stdout);return r;}
try{
 write(path.join(qual,'.gitignore'),'/results/\n');write(path.join(repo,'.gitignore'),'/node_modules/\n/workspace/.emscript/\n');
 fs.copyFileSync(src,path.join(qual,'qualify-runtime.cjs'));
 write(path.join(repo,'package-lock.json'),'{}');write(path.join(repo,'diagram.json'),'{}');
 const builds=[...new Set(cases.map(c=>c.unit))].map(unit=>({unit,package:'rpi.2040',board:'PI_PICO-sim$$',setup:'rpi.2040://flash-llvm'}));
 write(path.join(qual,'discover-matrix-v1.cjs'),'console.log('+JSON.stringify(JSON.stringify({builds}))+')');
 for(const b of builds)write(path.join(work,b.unit),'export function em$run() {}');
 write(path.join(bin,'emscript'),`#!/usr/bin/env node
const fs=require('node:fs'),p=require('node:path'),a=process.argv.slice(2);if(process.env.WOKWI_CLI_TOKEN)process.exit(21);
const unit=a[a.indexOf('-u')+1],board=a[a.indexOf('-B')+1],setup=a[a.indexOf('-S')+1];
if(process.env.MOCK_BUILD_FAIL==='1')process.exit(1);
fs.mkdirSync('.emscript/.out',{recursive:true});
fs.writeFileSync('.emscript/.BOARD',board);
fs.writeFileSync('.emscript/props.json',JSON.stringify({'em.lang.BoardKind':board,'em.lang.Distro':'rpi.2040://rpi.distro.2040'}));
fs.writeFileSync('.emscript/.out/main.out.hex',unit);
console.log("building '"+unit.replace(/^em\\.prog\\//,'').replace(/\\.em\\.ts$/,'')+"' for 'PI_PICO-sim$$' with setup '"+setup+"'");
console.log('compiled 0.1 sec .emscript/.out image: text(1), const(2), data(3), bss(4), sha(12345678)');
`,0o755);
 const mock=path.join(repo,'mock-wokwi');
 write(mock,`#!/usr/bin/env node
const fs=require('node:fs'),p=require('node:path');
if(process.argv.includes('--version')){console.log('mock 1');process.exit(0);}
if(!process.env.WOKWI_CLI_TOKEN)process.exit(9);
const id=p.basename(process.cwd()),f=p.join(process.env.MOCK_FIXTURES,id+'.bin');
if(process.env.MOCK_BAD_CONSOLE==='1')fs.writeFileSync('console.bin','bad');
else if(fs.existsSync(f))fs.copyFileSync(f,'console.bin');
else fs.writeFileSync('console.bin',Buffer.from([0,0,...Array(13).fill(3),4]));
process.exit(id==='ButtonScenario'?0:42);
`,0o755);
 exec('git',['init','-q']);exec('git',['add','.']);exec('git',['-c','user.name=Mock','-c','user.email=mock@example.invalid','commit','-qm','mock']);
 const env={...process.env,WOKWI_CLI_TOKEN:'mock-only',MOCK_FIXTURES:path.join(here,'runtime-fixtures')};
 const reporter=path.join(qual,'qualify-runtime.cjs');
 function run(extra,envOverride,status){const r=spawnSync(process.execPath,[reporter,'--wokwi-cli',mock,...extra],{cwd:repo,env:{...env,...envOverride},encoding:'utf8'});
 assert.equal(r.status,status,r.stdout+r.stderr);
 const files=fs.readdirSync(path.join(qual,'results')).map(n=>path.join(qual,'results',n,'runtime-results.json')).filter(p=>fs.existsSync(p));const latest=files.sort().at(-1);return JSON.parse(fs.readFileSync(latest));}
 let r=run(['--timing-pct','5'],{},0);assert.deepEqual(r.summary,{PASS:17,FAIL:0,ERROR:0,SKIP:3});
 assert.equal(r.results.find(x=>x.id==='ButtonScenario').build.caseId,'HelloBlinkerTickerButtonP');assert(!fs.existsSync(path.join(qual,'results/.qualify.lock')));console.log('PASS mock full run + shared build + lock removal');
 r=run(['--case','HelloP'],{MOCK_BAD_CONSOLE:'1'},1);assert.equal(r.summary.FAIL,1);console.log('PASS mock bad capture exit 1');
 r=run(['--case','HelloP'],{MOCK_BUILD_FAIL:'1'},1);assert.equal(r.summary.FAIL,1);console.log('PASS mock build failure exit 1');
 fs.mkdirSync(path.join(qual,'results/.qualify.lock'));const locked=spawnSync(process.execPath,[reporter,'--wokwi-cli',mock,'--case','HelloP'],{cwd:repo,env,encoding:'utf8'});assert.equal(locked.status,2);assert(fs.existsSync(path.join(qual,'results/.qualify.lock')));console.log('PASS existing lock not removed');
}finally{fs.rmSync(repo,{recursive:true,force:true});}
