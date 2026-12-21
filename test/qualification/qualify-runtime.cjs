#!/usr/bin/env node
'use strict';
// EM•porium RP2040 simulator runtime qualification, v1. No external npm dependencies.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const BOARD = 'rpi.2040://PI_PICO-sim$$';
const SETUP = 'rpi.2040://flash-llvm';
const DISTRO = 'rpi.2040://rpi.distro.2040';
const SOT = Buffer.from([0,0,...Array(13).fill(3)]);
const CRC = ['e714','72be','2e87','9f95','f24c','9db0','3413','ccd1','7de8','fcaf'];
const basic = (n,name) => 'em.prog/em.examples.basic/Ex'+String(n).padStart(2,'0')+'_'+name+'P.em.ts';
const combo = (n,name) => 'em.prog/em.examples.combo/Ex0'+n+'_'+name+'P.em.ts';
const core = name => 'em.prog/em.benchmark.coremark/'+name+'P.em.ts';
const cases = [
 ['EmptyP',basic(0,'Empty'),2000,'empty'],['HelloP',basic(1,'Hello'),2000,'hello'],
 ['BlinkerP',basic(2,'Blinker'),10000,'completion'],['DebugP',basic(3,'Debug'),10000,'debug'],
 ['FiberP',basic(4,'Fiber'),10000,'completion'],
 ...[1,2,3].map((n)=>['Button'+n+'P',basic(n+4,'Button'+n),0,'skip']),
 ...[1,2,3].map((n)=>['OneShot'+n+'P',basic(n+7,'OneShot'+n),12000,'completion']),
 ['Alarm1P',basic(11,'Alarm1'),15000,'completion'],['Alarm2P',basic(12,'Alarm2'),15000,'completion'],
 ['TickerP',basic(13,'Ticker'),15000,'completion'],
 ['HelloBlinkerP',combo(1,'HelloBlinker'),26000,'hello-timing'],
 ['HelloBlinkerTickerP',combo(2,'HelloBlinkerTicker'),80000,'ticker'],
 ['HelloBlinkerTickerButtonP',combo(3,'HelloBlinkerTickerButton'),80000,'ticker'],
 ['ButtonScenario',combo(3,'HelloBlinkerTickerButton'),58000,'scenario'],
 ['ActiveRunnerP',core('ActiveRunner'),5000,'active'],
 ['SleepyRunnerP',core('SleepyRunner'),12000,'sleepy']
].map(([id,unit,timeout,kind])=>({id,unit,timeout,kind}));
const fixtures = cases.filter(c=>!['completion','skip'].includes(c.kind));
const SCENARIO = `name: Emporium Button Runtime Test
version: 1
steps:
  - delay: 11000ms
  - set-control:
      part-id: btn1
      name: pressed
      value: 1
  - delay: 100ms
  - set-control:
      part-id: btn1
      name: pressed
      value: 0
  - delay: 10000ms
  - set-control:
      part-id: btn1
      name: pressed
      value: 1
  - delay: 3000ms
  - set-control:
      part-id: btn1
      name: pressed
      value: 0
  - delay: 13000ms
  - set-control:
      part-id: btn1
      name: pressed
      value: 1
  - delay: 100ms
  - set-control:
      part-id: btn1
      name: pressed
      value: 0
  - delay: 18000ms
`;
function check(ok, msg) { if(!ok) throw new Error(msg); }
function eq(a,b,msg) {check(JSON.stringify(a)===JSON.stringify(b),msg+': expected '+JSON.stringify(b)+', got '+JSON.stringify(a));}
function digest(buf){return crypto.createHash('sha256').update(buf).digest('hex');}
function fileHash(p){return digest(fs.readFileSync(p));}
function decode(buf) {
 check(Buffer.isBuffer(buf), 'Capture must be a Buffer');
 check(buf.subarray(0,SOT.length).equals(SOT),'Missing or malformed SOT');
 const records=[]; let text='', line='', eot=false;
 for(let i=SOT.length;i<buf.length;i++){
  let b=buf[i];
  if(b===4){check(i===buf.length-1,'Data after EOT');eot=true;break;}
  if([0x81,0x82,0x84].includes(b)){
   check(!line,'Binary record inside text line');
   const n=b&15;let val=0;
   for(let j=0;j<n;j++){check(++i<buf.length,'Truncated binary record');let byte=buf[i];
    // Console.wrU* uses putch(), expanding LF payload bytes to CR LF.
    if(byte===13 && buf[i+1]===10){byte=10;i++;}
    val=val*256+byte;
   }
   records.push({type:'binary',width:n,value:val});continue;
  }
  if(b===13){check(buf[i+1]===10,'Bare CR in text');i++;b=10;}
  else check(b!==10,'Bare LF in text');
  check(b===10||(b>=32&&b<=126),'Unexpected UART byte 0x'+b.toString(16));
  const ch=String.fromCharCode(b);text+=ch;
  if(b===10){records.push({type:'line',value:line});line='';}else line+=ch;
 }
 check(!line,'Truncated text line');
 return {eot,records,text};
}
function uptime(s){
 const m=/^(\d+)T(\d\d):(\d\d):(\d\d)\.(\d{3})$/.exec(s);check(m,'Invalid uptime: '+s);
 const [d,h,min,sec,ms]=m.slice(1).map(Number);check(h<24&&min<60&&sec<60,'Invalid uptime: '+s);
 const v=(((d*24+h)*60+min)*60+sec)*1000+ms;check(Number.isSafeInteger(v),'Unsafe uptime');return v;
}
function timing(ms,pct){
 check(ms.length>=2,'Too few timestamps');const intervals=ms.slice(1).map((v,i)=>v-ms[i]);
 check(intervals.every(v=>v>0),'Non-increasing timestamps');
 const mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
 const metrics={timestampsMs:ms,intervalsMs:intervals,meanMs:mean,minMs:Math.min(...intervals),maxMs:Math.max(...intervals),
   meanDeviationPct:(mean-5000)/50,tolerancePct:pct};
 if(pct!==null)check(intervals.every(v=>Math.abs(v-5000)/50<=pct),'Timing interval outside ±'+pct+'%');
 return metrics;
}
function ticker(c,lines,pct){
 const scenario=c.kind==='scenario', button=c.id!=='HelloBlinkerTickerP';
 const label=button?'Ex03_HelloBlinkerTickerButtonP':'Ex02_HelloBlinkerTickerP';
 let i=0;
 function expect(s){eq(lines[i++],s,'Unexpected console line '+i);}
 const ticks=[], transitions=[];
 const bounds={1:[1,2],2:[3,5],4:[6,10],0:[0,0]};
 function status(rate){
  if(button){expect('Button effects:');expect('... short press (>10 ms): cycle through rates (1,2,4,8x)');expect('... long press (>2 s): stop led tickers');}
  expect('Current rate '+rate+'x');expect('... should print every ~5s');
  const [a,s]=bounds[rate];expect('... app ticks should be '+a+'..'+(a+1));expect('... sys ticks should be '+s+'..'+(s+1));
 }
 function tick(rate,j){
   const line=lines[i++],m=/^(\d+T\d\d:\d\d:\d\d\.\d{3}) Print tick \{rate: (\d+)x, ticks: \{app: (\d+)(\*?), sys: (\d+)(\*?)\}, errors: (\d+)\}$/.exec(line??'');
   check(m,'Missing/malformed tick: '+line);const [a,s]=bounds[rate];const app=Number(m[3]),sys=Number(m[5]);
   eq(Number(m[2]),rate,'Unexpected ticker rate');eq(Number(m[7]),0,'Firmware reported errors');
   const badA=app<a||app>a+1,badS=sys<s||sys>s+1;
   eq(Boolean(m[4]),badA,'App mismatch flag');eq(Boolean(m[6]),badS,'Sys mismatch flag');
   // Firmware allows two reports on startup or after rate changes.
   if(j>=2)check(!badA&&!badS,'Stable tick count outside range');
   if(rate===0&&j>=1)eq([app,sys],[0,0],'Stopped tickers still active');
   ticks.push({ms:uptime(m[1]),rate,app,sys,transient:badA||badS});
 }
 function phase(rate,count,transition){
  if(transition){expect(transition);transitions.push(transition);if(rate!==0)status(rate);}
  for(let j=0;j<count;j++)tick(rate,j);
 }
 const automaticTransitionBoundariesMs=[];
 expect(label+' program startup');status(1);
 if(scenario){phase(1,2);phase(2,2,'Short button press: Setting rate to 2x');
  phase(0,3,'Long button press: Stopping app/sys tickers');phase(1,4,'Short button press: Setting rate to 1x');
 }else{
  // TickerMgr uses wakeupAligned(), so the first transition is at an
  // absolute minute boundary, not necessarily 60 seconds after startup.
  // A rate-change callback may run either before or after the print
  // callback at that boundary. Require the complete status block, then
  // check its position against the actual adjacent report timestamps.
  let rate=1,j=0;
  const positions=[];
  while(i<lines.length){
   if(lines[i].startsWith('Rate change ticker:')){
    const next=rate*2;
    check(next<=4,'Unexpected additional rate transition in 15-report window');
    const transition='Rate change ticker: Setting rate to '+next+'x';
    expect(transition);transitions.push(transition);positions.push(ticks.length);
    rate=next;status(rate);j=0;
   }else{
    check(ticks.length<15,'Extra console lines after 15 tick reports');
    tick(rate,j++);
   }
  }
  eq(ticks.length,15,'Ticker report count');
  // Assign reports to their nearest scheduled 5-second slot rather than
  // impose a new tight timing tolerance. The optional timing(pct) policy
  // below still controls timing accuracy; slots detect gaps and ordering.
  const slots=ticks.map(t=>Math.round(t.ms/5000));
  for(let k=1;k<slots.length;k++)eq(slots[k]-slots[k-1],1,'Missing or duplicate aligned print slot');
  const observed=positions.map(p=>{
   const nearby=[slots[p-1],slots[p]].filter(s=>s!==undefined&&s%12===0);
   check(nearby.length===1,'Rate transition not adjacent to an aligned minute boundary');
   return nearby[0];
  });
  const expected=slots.filter(s=>s%12===0);
  eq(observed,expected,'Missing, duplicate or misplaced automatic rate transition');
  automaticTransitionBoundariesMs.push(...observed.map(s=>s*5000));
 }
 eq(i,lines.length,'Extra console lines');
 return {ticks,transitions,...(!scenario?{automaticTransitionBoundariesMs}:{}),timing:timing(ticks.map(t=>t.ms),pct),errors:0,
     transitionDiscrepancies:ticks.filter(t=>t.transient).length};
}
function analyze(c,buf,pct=null){
 const d=decode(buf);const lines=d.records.filter(x=>x.type==='line').map(x=>x.value);
 const finite=['empty','hello','completion','active','sleepy'].includes(c.kind);
 eq(d.eot,finite,'EOT expectation');
 if(c.kind!=='debug')check(d.records.every(r=>r.type==='line'),'Unexpected binary record');
 let metrics={};
 switch(c.kind){
 case 'empty':case 'completion':eq(d.records,[],'Unexpected application output');break;
 case 'hello':eq(lines,['hello world'],'Hello output');break;
 case 'debug':{
  const expected=[];
  for(let n=1000;n<=1010;n++){const b=n&3;expected.push({type:'binary',width:2,value:n},{type:'binary',width:1,value:b},{type:'line',value:'cnt = '+n+' (0x'+n.toString(16).padStart(4,'0')+'), bits11 = '+b});}
  eq(d.records,expected,'Debug records');metrics={expectedFailureOutput:true,failureHandlerProven:false};break;
 }
 case 'hello-timing':{
  eq(lines.length,6,'HelloBlinker report count');
  const ms=lines.map((s,i)=>{const m=/^(\d+T\d\d:\d\d:\d\d\.\d{3}) hello world (\d+)$/.exec(s);check(m,'Bad hello line: '+s);eq(Number(m[2]),i*5,'Hello counter');return uptime(m[1]);});
  metrics={timing:timing(ms,pct)};break;
 }
 case 'active':{
  const m=/^usecs = (\d+)$/.exec(lines[0]??'');check(m&&Number(m[1])>0&&Number.isSafeInteger(Number(m[1])),'Invalid execution time');
  eq(lines.slice(1),['list crc = e714','matrix crc = 1fd7','state crc = 8e3a','final crc = fcaf'],'CoreMark CRCs');
  metrics={usecs:Number(m[1]),referenceUsecs:126854};break;
 }
 case 'sleepy':eq(lines,CRC.map(x=>'crc = '+x),'Sleepy CRCs');metrics={crcs:CRC};break;
 case 'ticker':case 'scenario':metrics=ticker(c,lines.filter(l=>l!==''),pct);break;
 default:throw new Error('Unimplemented case '+c.id);
 }
 return {bytes:buf.length,sha256:digest(buf),eot:d.eot,lineCount:lines.length,binaryRecords:d.records.filter(x=>x.type==='binary').length,metrics};
}
function parse(argv){
 const o={ids:[],pct:null,fixtures:null,root:ROOT,cli:'wokwi-cli'};
 for(let i=0;i<argv.length;i++){const a=argv[i];if(a==='--help'||a==='--list'){check(argv.length===1,'Use '+a+' alone');o[a.slice(2)]=true;continue;}
  check(['--case','--fixtures','--timing-pct','--root','--wokwi-cli'].includes(a),'Unknown option '+a);
  const v=argv[++i];check(v&&!v.startsWith('--'),'Missing value for '+a);
  if(a==='--case'){check(!o.ids.includes(v),'Duplicate case '+v);o.ids.push(v);}
  else if(a==='--timing-pct'){o.pct=Number(v);check(Number.isFinite(o.pct)&&o.pct>0,'Invalid timing tolerance');}
  else if(a==='--fixtures')o.fixtures=path.resolve(v);else if(a==='--root')o.root=path.resolve(v);else o.cli=v;
 }return o;
}
function selected(o){
 const inventory=o.fixtures?fixtures:cases;
 for(const id of o.ids)check(inventory.some(c=>c.id===id),'Unknown or unavailable case '+id);
 return o.ids.length?inventory.filter(c=>o.ids.includes(c.id)):inventory;
}
function summarize(results){const counts={PASS:0,FAIL:0,ERROR:0,SKIP:0};for(const r of results)counts[r.status]++;return counts;}
function exitCode(s){return s.ERROR?2:s.FAIL?1:0;}
function fixtureRun(o){
 const results=selected(o).map(c=>{try{return {id:c.id,status:'PASS',...analyze(c,fs.readFileSync(path.join(o.fixtures,c.id+'.bin')),o.pct)};}catch(e){return {id:c.id,status:'FAIL',reason:e.message};}});
 for(const r of results)console.log(r.status+' '+r.id+(r.reason?' | '+r.reason:''));
 console.log(JSON.stringify(summarize(results)));return exitCode(summarize(results));
}
function git(root,args){const r=spawnSync('git',['-C',root,...args],{encoding:'utf8',timeout:30000});check(r.status===0&&!r.error,'Git failed: '+args.join(' '));return r.stdout.trim();}
function execute(exe,args,cwd,log,timeout,env){
 const fd=fs.openSync(log,'wx');let r;const start=Date.now();
 try{r=spawnSync(exe,args,{cwd,stdio:['ignore',fd,fd],timeout,env,shell:false,killSignal:'SIGKILL'});}finally{fs.closeSync(fd);}
 return {exitCode:r.status,signal:r.signal,error:r.error?.message||null,wallSeconds:(Date.now()-start)/1000};
}
function save(file,data){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(data,null,2)+'\n');fs.renameSync(tmp,file);}
function live(o){
 const root=o.root,workspace=path.join(root,'workspace'),qual=path.join(root,'test/qualification'),output=path.join(qual,'results');
 const selection=selected(o),cli=path.join(root,'node_modules/.bin/emscript');
 check(process.env.WOKWI_CLI_TOKEN,'Set WOKWI_CLI_TOKEN in your environment (never put it on the command line)');
 fs.accessSync(cli,fs.constants.X_OK);
 git(root,['check-ignore','-q','--','test/qualification/results/probe']);
 check(!git(root,['ls-files','--','test/qualification/results']),'Output directory contains tracked files');
 // Same lock as qualify.cjs. Does not cover VS Code or direct CLI invocations.
 fs.mkdirSync(output,{recursive:true});const lock=path.join(output,'.qualify.lock');fs.mkdirSync(lock);
 try{
  fs.writeFileSync(path.join(lock,'owner.json'),JSON.stringify({pid:process.pid,startedAt:new Date().toISOString(),mode:'runtime'}));
  const dir=fs.mkdtempSync(path.join(output,'runtime-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'));
  const env={...process.env};delete env.WOKWI_CLI_TOKEN;
  const v=spawnSync(o.cli,['--version'],{encoding:'utf8',env,timeout:30000});check(v.status===0&&!v.error,'Cannot execute Wokwi CLI');
  const discovered=spawnSync(process.execPath,[path.join(qual,'discover-matrix-v1.cjs'),root],{encoding:'utf8',env,timeout:30000,maxBuffer:10*1024*1024});
  check(discovered.status===0&&!discovered.error,'Discovery failed: '+discovered.stderr);
  const matrix=JSON.parse(discovered.stdout);fs.writeFileSync(path.join(dir,'matrix.json'),discovered.stdout);
  const rp=matrix.builds.filter(b=>b.package+'://'+b.board===BOARD&&b.setup===SETUP);
  const actual=new Set(rp.map(b=>b.unit));check(actual.size>0,'RP2040 setup missing');
  for(const c of selection)check(actual.has(c.unit),'Selected program missing: '+c.unit);
  const unclassified=[...actual].filter(u=>!cases.some(c=>c.unit===u));
  const file=path.join(dir,'runtime-results.json');
  const run={schemaVersion:1,mode:'wokwi-runtime',revision:git(root,['rev-parse','HEAD']),branch:git(root,['rev-parse','--abbrev-ref','HEAD']),gitStatusBefore:git(root,['status','--porcelain']),
   nodeVersion:process.version,wokwiVersion:v.stdout.trim()||v.stderr.trim(),platform:process.platform,board:BOARD,setup:SETUP,
   emscriptCliSha256:fileHash(cli),packageLockSha256:fileHash(path.join(root,'package-lock.json')),diagramSha256:fileHash(path.join(root,'diagram.json')),utilitySha256:fileHash(__filename),
   startedAt:new Date().toISOString(),timingTolerancePct:o.pct,selectedCases:selection,unclassifiedPrograms:unclassified,results:[]};
  save(file,run);console.log('Runtime results: '+dir);
  const builds=new Map();
  for(const c of selection){
   console.log('Running '+c.id);
   let result={id:c.id,unit:c.unit,kind:c.kind,timeoutMs:c.timeout,startedAt:new Date().toISOString()};
   try{
    if(c.kind==='skip'){result.status='SKIP';result.reason='Requires GPIO and external stimulus observation';}
    else{
     const cd=path.join(dir,c.id);fs.mkdirSync(cd);
     const generated=path.join(workspace,'.emscript'),hex=path.join(generated,'.out/main.out.hex');
     let b=builds.get(c.unit);
     if(!b){
      const buildLog=path.join(cd,'build.log');
      // Never accept a stale firmware image. Remove only the generated HEX, then demand a fresh one.
      fs.rmSync(hex,{force:true});
      const ex=execute(cli,['build','-u',c.unit,'-B',BOARD,'-S',SETUP],workspace,buildLog,120000,env);
      b={execution:ex,caseId:c.id};builds.set(c.unit,b);
      if(ex.error||ex.signal)b.error='Build execution error';
      else if(ex.exitCode!==0)b.failure='Build failed (exit '+ex.exitCode+')';
      else {
       const raw=fs.readFileSync(buildLog,'utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'');
       const head=raw.match(/^\s*building '([^']+)' for '([^']+)' with setup '([^']+)'/m);
       const signature=raw.match(/\bsha\(([0-9a-f]+)\)/i);
       const board=fs.readFileSync(path.join(generated,'.BOARD'),'utf8').trim(),props=JSON.parse(fs.readFileSync(path.join(generated,'props.json'),'utf8'));
       save(path.join(cd,'props.json'),props);fs.writeFileSync(path.join(cd,'BOARD.txt'),board+'\n');
       check(head&&head[1]===c.unit.replace(/^em\.prog\//,'').replace(/\.em\.ts$/,'')&&[BOARD,'PI_PICO-sim$$'].includes(head[2])&&head[3]===SETUP,'Build header mismatch');
       check(board===BOARD&&props['em.lang.BoardKind']===BOARD&&props['em.lang.Distro']===DISTRO,'Generated binding mismatch');
       check(signature,'Missing image signature');check(fs.statSync(hex).size>0,'Missing fresh firmware');
       const dest=path.join(cd,'main.out.hex');fs.copyFileSync(hex,dest,fs.constants.COPYFILE_EXCL);b.file=dest;b.sha256=fileHash(dest);b.imageSignature=signature[1];
      }
     }
     result.build={...b,file:b.file?path.relative(dir,b.file):undefined};
     if(b.error){result.status='ERROR';result.reason=b.error;}
     else if(b.failure){result.status='FAIL';result.reason=b.failure;}
     else{
      check(b.file,'Build has no verified firmware');
      if(b.caseId!==c.id)fs.copyFileSync(b.file,path.join(cd,'main.out.hex'),fs.constants.COPYFILE_EXCL);
      fs.copyFileSync(path.join(root,'diagram.json'),path.join(cd,'diagram.json'));
      fs.writeFileSync(path.join(cd,'wokwi.toml'),'[wokwi]\nversion = 1\nfirmware = "main.out.hex"\n');
      const args=['.','--timeout',String(c.timeout),'--serial-log-file','console.bin'];
      if(c.kind==='scenario'){fs.writeFileSync(path.join(cd,'button-test.yaml'),SCENARIO);args.push('--scenario','button-test.yaml');}
      const sim=execute(o.cli,args,cd,path.join(cd,'wokwi.log'),Math.max(180000,c.timeout*10+60000),process.env);
      result.simulator=sim;
      if(sim.error||sim.signal||!([0,42].includes(sim.exitCode))){result.status='ERROR';result.reason='Simulator execution/connection error';}
      else if(sim.exitCode!==(c.kind==='scenario'?0:42)){result.status='FAIL';result.reason='Unexpected simulator exit status';}
      else if(!fs.existsSync(path.join(cd,'console.bin'))){result.status='ERROR';result.reason='Missing serial capture';}
      else{try{Object.assign(result,analyze(c,fs.readFileSync(path.join(cd,'console.bin')),o.pct));result.status='PASS';}
       catch(e){result.status='FAIL';result.reason=e.message;}}
     }
    }
   }catch(e){result.status='ERROR';result.reason=e.message;}
   result.finishedAt=new Date().toISOString();run.results.push(result);save(file,run);
   console.log(result.status+' '+c.id+(result.reason?' | '+result.reason:''));
  }
  run.finishedAt=new Date().toISOString();run.gitStatusAfter=git(root,['status','--porcelain']);run.summary=summarize(run.results);
  run.exitCode=unclassified.length?2:exitCode(run.summary);save(file,run);
  const md=['# RP2040 runtime qualification','','Revision: '+run.revision,'','| Case | Status | Detail |','|---|---|---|',...run.results.map(r=>'| '+r.id+' | '+r.status+' | '+(r.reason|| (r.metrics?.timing?'Mean interval '+r.metrics.timing.meanMs.toFixed(2)+' ms':r.metrics?.usecs?'CoreMark '+r.metrics.usecs+' µs':'')).replace(/[|\r\n]/g,' ')+' |'),'','Summary: '+JSON.stringify(run.summary),'','Unclassified programs: '+JSON.stringify(unclassified),''];
  fs.writeFileSync(path.join(dir,'runtime-summary.md'),md.join('\n'));console.log(JSON.stringify(run.summary));console.log('Saved: '+file);return run.exitCode;
 }finally{fs.rmSync(lock,{recursive:true,force:true});}
}
function main(argv){const o=parse(argv);if(o.help){console.log('Usage: qualify-runtime.cjs [--case ID ...] [--timing-pct N] [--fixtures DIR | --root REPO] [--wokwi-cli PATH]\n--list: show cases. Default: all RP2040 runtime cases; 3 explicit skips. Fixtures mode: nine pilot captures, no CLI/token. Exit 0 pass, 1 verification failure, 2 infrastructure or unclassified coverage. Timing thresholds off unless specified.');return 0;}
 if(o.list){for(const c of cases)console.log(c.id+' | '+c.kind+' | '+c.unit);return 0;}return o.fixtures?fixtureRun(o):live(o);}
if(require.main===module){try{process.exitCode=main(process.argv.slice(2));}catch(e){console.error('Runtime qualification error: '+e.message);process.exitCode=2;}}
module.exports={cases,fixtures,SOT,decode,analyze,main};
