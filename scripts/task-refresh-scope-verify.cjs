'use strict';
const assert=require('node:assert/strict'),M=require('../model'),D=require('../daily'),O=require('../operations'),R=require('../raid-catalog');
function fixture(partyRule='daily5',period='daily'){
 const s=M.blank();s.configurationConfirmed=true;s.partyRulesVersion=3;
 s.accounts=[{id:'a',name:'验证账号',enabled:true}];s.roles=[{id:'r',name:'验证角色',accountId:'a',level:M.CURRENT_LEVEL_CAP,enabled:true,school:'万花',stance:'花间游',server:'验证服',companionIds:[]}];
 s.tasks=[M.withPartyRule({...O.defaults('daily',['r']),id:'t',partyRule,period,resetHour:7,resetDay:1,resetDays:period==='weekly'?[1]:undefined,days:[0,1,2,3,4,5,6]})];
 s.plans=[{id:'p',taskId:'t',date:'2026-11-09',batches:[['r']],companionAssignments:[[]]}];return s;
}
for(const rule of ['daily5','none']){
 const s=fixture(rule),p=s.plans[0],t=s.tasks[0],before='2026-11-10T06:59:59+08:00',after='2026-11-10T07:00:00+08:00';
 assert(M.planExecutionValid(s,p,t,before));assert(!M.planTaskOverdue(s,p,t.id,before));assert(!M.planExecutionValid(s,p,t,after));assert(M.planTaskOverdue(s,p,t.id,after));
 const raw=JSON.stringify(s);assert.throws(()=>D.registerBatch(s,'p','t',0,{date:'2026-11-10',startTime:'07:00'}),/刷新周期/);assert.equal(JSON.stringify(s),raw);
 D.registerBatch(s,'p','t',0,{date:'2026-11-10',startTime:'06:59:59'});M.validateState(s);const f=s.plans[0].completionFacts[0];assert.equal(f.date,'2026-11-10');assert.equal(f.cycle,'2026-11-09');assert.equal(M.effectiveProgress(s,t,s.roles[0],before).completed,1);assert.equal(M.effectiveProgress(s,t,s.roles[0],after).completed,0);
}
const weekly=fixture('none','weekly');assert(M.planExecutionValid(weekly,weekly.plans[0],weekly.tasks[0],'2026-11-15T20:00:00+08:00'));assert(!M.planTaskOverdue(weekly,weekly.plans[0],'t','2026-11-16T06:59:59+08:00'));assert(M.planTaskOverdue(weekly,weekly.plans[0],'t','2026-11-16T07:00:00+08:00'));
const s=fixture();O.ensureDefaults(s);for(const d of R.dispatchDungeons)for(const difficulty of d.difficulties)s.tasks.push({...s.tasks[0],id:'retired_'+d.id+difficulty,partyRule:'raid10',dungeonId:d.id,dungeonName:d.name,difficulty,enabled:true});
const tasks=O.planningTasks(s,'2026-11-10','teams');assert(tasks.every(t=>!R.isDispatched(t)));for(const category of ['raid10','normal25','challenge25'])assert(tasks.some(t=>R.categoryOf(t)===category));
console.log('PASS daily/weekly refresh boundaries, after-midnight completion and cycle attribution, atomic rejection after refresh, independent next cycle and dispatch exclusions');

// A late execution retains its planned baseline, actual income date and one CD.
const late=fixture('none','weekly');
const forecast=M.summary(late,'2026-11-09','2026-11-09',{},'estimated').gold;
assert(forecast>0);
assert.equal(M.summary(late,'2026-11-11','2026-11-11',{},'estimated').gold,0);
D.registerBatch(late,'p','t',0,{date:'2026-11-11',startTime:'20:00',endTime:'20:30'});
assert.equal(late.plans[0].date,'2026-11-09');
assert.equal(M.summary(late,'2026-11-11','2026-11-11',{},'actual').hasData,false);
D.registerBatch(late,'p','t',0,{date:'2026-11-11',startTime:'20:00',endTime:'20:30',gold:1234,minutes:30,onlineMinutes:30});
assert.equal(late.records[0].date,'2026-11-11');
assert.equal(late.records[0].cycle,'2026-11-09');
assert.equal(M.summary(late,'2026-11-09','2026-11-09',{},'actual').gold,0);
assert.equal(M.summary(late,'2026-11-11','2026-11-11',{},'actual').gold,1234);
assert.equal(M.summary(late,'2026-11-09','2026-11-15',{},'actual').gold,1234);
assert.equal(M.summary(late,'2026-11-09','2026-11-09',{},'estimated').gold,forecast);
assert.equal(M.summary(late,'2026-11-11','2026-11-11',{},'estimated').gold,0);
assert.equal(M.executionRecords(late).length,1);
assert.equal(M.effectiveProgress(late,late.tasks[0],late.roles[0],'2026-11-11').completed,1);
assert.throws(()=>D.registerBatch(late,'p','t',0,{date:'2026-11-11',gold:1234,minutes:30}),/重复登记/);
console.log('PASS late completion and measurement: planned forecast, actual-date income, no duplicate income/completion/CD');

for(const [period,resetDays,planned,expected]of [
 ['daily',[1],'2026-11-09T20:00:00+08:00','2026-11-10T07:00:00+08:00'],
 ['daily',[1],'2026-11-10T06:59:00+08:00','2026-11-10T07:00:00+08:00'],
 ['weekly',[1],'2026-11-09T07:00:00+08:00','2026-11-16T07:00:00+08:00'],
 ['weekly',[1,5],'2026-11-11T20:00:00+08:00','2026-11-13T07:00:00+08:00'],
 ['weekly',[1,5],'2026-11-13T07:00:00+08:00','2026-11-16T07:00:00+08:00']
]){
 const s=fixture('none',period),p=s.plans[0],t=s.tasks[0];t.resetDays=resetDays;p.date=planned.slice(0,10);p.startedAt=planned;
 const deadline=M.planExecutionDeadline(s,p,t);assert.equal(Date.parse(deadline),Date.parse(expected));assert(M.planExecutionValid(s,p,t,new Date(Date.parse(deadline)-1).toISOString()));assert(!M.planExecutionValid(s,p,t,deadline));
}
console.log('PASS displayed CD deadline equals daily/weekly/multiple-reset eligibility boundary, including before-reset starts');

// Fixed membership reserves roles only; another role of the same account may join another fixed team,
// but any team (fixed or temporary) holds at most one role per account across all its teams.
{const teams=M.blank();teams.accounts=[{id:'a0',enabled:true},{id:'a1',enabled:true}];teams.roles=[{id:'r0',accountId:'a0',enabled:true},{id:'r1',accountId:'a1',enabled:true}];const save=input=>D.saveTeamTemplate(teams,{name:'测试队伍',raidSize:5,batches:[['r0']],...input});
 const fixed=save({});assert.equal(fixed.teamKind,'fixed');delete fixed.teamKind;
 const sibling={...teams.roles[0],id:'sibling'};teams.roles.push(sibling);
 const before=JSON.stringify(teams.notes);
 assert.throws(()=>save({raidSize:10,batches:[['r0']]}),/已属于固定队伍/);
 assert.equal(JSON.stringify(teams.notes),before);
 const sharedAccount=save({name:'同账号角色队伍',raidSize:25,batches:[['sibling']]});assert.equal(sharedAccount.teamKind,'fixed');
 assert.throws(()=>save({name:'队内同账号跨分队',raidSize:10,batches:[['r0'],['sibling']]}),/同账号/);
 assert.throws(()=>save({name:'队内同账号同分队',raidSize:10,batches:[['r0','sibling']]}),/同账号/);
 assert.throws(()=>save({name:'跨队重复角色',raidSize:10,batches:[['sibling']]}),/已属于固定队伍/);
 const temporary=save({name:'临时队伍',teamKind:'temporary',batches:[['r0']]});assert.equal(temporary.teamKind,'temporary');
 save({name:'临时复用',teamKind:'temporary',batches:[['r0','r1']]});
 assert.throws(()=>save({name:'临时同账号',teamKind:'temporary',batches:[['r0','sibling']]}),/同账号/);
 assert.throws(()=>save({name:'临时同账号分队',teamKind:'temporary',batches:[['r0'],['sibling']]}),/同账号/);
 assert.throws(()=>save({id:temporary.id,teamKind:'fixed'}),/已属于固定队伍/);assert.equal(temporary.teamKind,'temporary');
 save({id:fixed.id,name:'重命名'});assert.equal(fixed.name,'重命名');
 fixed.deletedAt='2026-11-14T00:00:00Z';sharedAccount.deletedAt='2026-11-14T00:00:00Z';save({batches:[['sibling']]});
 assert.throws(()=>save({teamKind:'other'}),/请选择/);
 assert.throws(()=>save({teamKind:'fixed',batches:[['r1'],['r1']]}),/重复/);
 assert.throws(()=>save({teamKind:'temporary',batches:[['missing']]}),/未创建/);
 assert.equal(JSON.parse(JSON.stringify(teams)).notes.find(n=>n.id===temporary.id).teamKind,'temporary');
}
// The same account may split its roles across different fixed teams; temporary teams may share roles and accounts.
{const teams=M.blank();teams.accounts=[{id:'a0',enabled:true}];teams.roles=[{id:'x',accountId:'a0',enabled:true},{id:'y',accountId:'a0',enabled:true}];assert.throws(()=>D.saveTeamTemplate(teams,{name:'同账号分队',teamKind:'fixed',raidSize:10,batches:[['x'],['y']]}),/同账号/);assert.throws(()=>D.saveTeamTemplate(teams,{name:'临时同队',teamKind:'temporary',raidSize:10,batches:[['x','y']]}),/同账号/);D.saveTeamTemplate(teams,{name:'固定甲',teamKind:'fixed',raidSize:10,batches:[['x']]});D.saveTeamTemplate(teams,{name:'固定乙',teamKind:'fixed',raidSize:10,batches:[['y']]});D.saveTeamTemplate(teams,{name:'临时甲',teamKind:'temporary',raidSize:10,batches:[['x']]});D.saveTeamTemplate(teams,{name:'临时乙',teamKind:'temporary',raidSize:10,batches:[['x']]});}
console.log('PASS fixed/temporary team templates: one role per account inside any team, fixed teams reserve roles across teams (same-account roles may join other fixed teams), temporary teams share roles, legacy defaults, atomic rejection, deleted teams and persistence');

// The same in-memory partitions serve both old dates and the current week.
// Financial dates remain independent of the original execution or plan week.
{
 const s=fixture('none','weekly'),t=s.tasks[0],r=s.roles[0],p=s.plans[0];
 D.registerBatch(s,p.id,t.id,0,{date:'2026-11-16',startTime:'06:59:59'});
 const current='2026-11-16',before=current+'T06:59:59+08:00',after=current+'T07:00:00+08:00';
 M.withTaskHistory(s,()=>{
  assert.deepEqual(M.plansInRange(s,current,'2026-11-22'),[]);
  assert.equal(M.executionRecords(s,current,current).length,1);
  assert.equal(M.availableCount(s,t,r,before),0);
  assert.equal(M.availableCount(s,t,r,after),1);
 });
 D.registerBatch(s,p.id,t.id,0,{date:current,startTime:'06:59:59',gold:900,minutes:10,onlineMinutes:10});
 const record=s.records[0],paid='2026-11-23';
 D.receipt(s,{id:'wage_late',eventKey:'wage_late',recordId:record.id,roleId:r.id,date:paid,gold:50});
 M.withTaskHistory(s,()=>{
  assert.equal(M.executionRecords(s,current,current).length,1);
  assert.equal(M.completionRecords(s,current,current).length,0);
  assert.equal(M.summary(s,current,'2026-11-22',{},'actual').gold,900);
  assert.equal(M.summary(s,paid,'2026-11-29',{role:r.id},'actual').gold,50);
  assert.equal(M.incomeRecords(s,paid,paid)[0].taskId,t.id);
 });
}

// A prior week's plan still consumes a quota when the requested day belongs
// to its game cycle. It ceases to compete after the refresh.
{
 const s=fixture('none','weekly'),t=s.tasks[0],r=s.roles[0];
 t.resetDays=[5];t.resetDay=5;
 s.plans[0].date='2026-11-13';
 assert.equal(M.reservedCount(s,t,r.id,'2026-11-16'),1);
 assert.equal(M.reservedCount(s,t,r.id,'2026-11-20'),0);
 assert.equal(M.summary(s,'2026-11-16','2026-11-16').unassignedTargets,0);
 assert.equal(M.summary(s,'2026-11-20','2026-11-20').unassignedTargets,1);
}
console.log('PASS weekly partitions preserve previous-cycle CD, historic plan quotas and late wage attribution');
