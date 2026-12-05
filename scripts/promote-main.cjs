'use strict';
const cp=require('node:child_process');
const run=args=>cp.execFileSync('git',args,{encoding:'utf8'}).trim();
const repository='cherishXie/JW3-Work-Pages';
const actionsUrl='https://api.github.com/repos/'+repository+'/actions/';

async function readActions(path){
  const response=await fetch(actionsUrl+path,{
    headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'JX3-Workbench-release'},
    signal:AbortSignal.timeout(20000)
  });
  if(!response.ok)throw Error('无法核对 dev 网页 Actions（HTTP '+response.status+'）');
  return response.json();
}

async function promote(){
  if(run(['branch','--show-current'])!=='dev'||run(['status','--porcelain']))throw Error('请先在 dev 提交所有改动');
  if(run(['remote','get-url','origin'])!=='https://github.com/'+repository+'.git')throw Error('origin 不是指定公共仓库');
  cp.execFileSync('git',['fetch','origin','main','dev'],{stdio:'inherit'});
  const commit=run(['rev-parse','HEAD']);
  if(commit!==run(['rev-parse','origin/dev']))throw Error('请先将 dev 推送并与远端同步');
  cp.execFileSync('git',['merge-base','--is-ancestor','origin/main',commit]);
  require('./stable-version.cjs').check('origin/main');
  const query=new URLSearchParams({branch:'dev',event:'push',head_sha:commit,per_page:'20'});
  const {workflow_runs:runs}=await readActions('workflows/build-desktop.yml/runs?'+query);
  const latest=runs.find(run=>run.head_sha===commit);
  if(!latest)throw Error('当前 dev 提交尚无网页 Actions');
  const {jobs}=await readActions('runs/'+latest.id+'/jobs?per_page=100');
  if(!jobs.some(job=>job.name==='pages / publish'&&job.status==='completed'&&job.conclusion==='success'))throw Error('当前 dev 提交的网页 Actions 尚未通过');
  cp.execFileSync('npm',['test'],{stdio:'inherit'});
  if(run(['rev-parse','HEAD'])!==commit||run(['status','--porcelain']))throw Error('发布校验期间本地 dev 已变化');
  cp.execFileSync('git',['push','origin',commit+':main'],{stdio:'inherit',env:{...process.env,JX3_RELEASE_MAIN:'1'}});
  console.log('main 已更新，正式 Pages 和客户端 Release 将自动构建；本地继续留在 dev。');
}

promote().catch(error=>{console.error(error.message);process.exitCode=1;});
