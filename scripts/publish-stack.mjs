import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const repo='gasb150/financial';
function run(command,args,options={}){
 const result=spawnSync(command,args,{encoding:'utf8',...options});
 if(result.status!==0)throw new Error(result.stderr||`${command} failed`);
 return result.stdout?.trim();
}
// Fail before any publication when gh is not authenticated.
run('gh',['auth','status']);
run('node',['scripts/publish-tickets.mjs'],{stdio:'inherit'});
const branches=['stack/phase-0-foundation','stack/phase-1-spaces','stack/phase-2-ledger','stack/phase-3-collaboration','stack/phase-4-accessibility'];
let base='main';
for(const [index,branch] of branches.entries()){
 run('git',['push','-u','origin',branch],{stdio:'inherit'});
 const existing=JSON.parse(run('gh',['pr','list','--repo',repo,'--head',branch,'--state','open','--json','number,baseRefName']));
 if(existing.length&&existing[0].baseRefName!==base)throw new Error(`PR existente con base inesperada: ${branch}`);
 if(!existing.length){
  const path=`docs/pr-bodies/phase-${index}.md`;
  const title=readFileSync(path,'utf8').split('\n')[0].replace(/^# /,'');
  run('gh',['pr','create','--repo',repo,'--draft','--head',branch,'--base',base,'--title',title,'--body-file',path],{stdio:'inherit'});
 }
 base=branch;
}
console.log('Stack publicado. Ningún PR fue mergeado.');
