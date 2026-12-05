/* Versioned reference presets and manual operations snapshots. No game credentials or remote sync. */
(function(root,factory){const api=factory(typeof module!=='undefined'&&module.exports?require('./model.js'):root.Workbench,typeof module!=='undefined'&&module.exports?require('./raid-catalog.js'):root.JX3Raids);if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WorkbenchOperations=api;})(typeof globalThis!=='undefined'?globalThis:this,function(M,Raids){
 'use strict';
 const checkedAt='2026-10-29',version='苍生铸世',patch='1.6.0.10009';
 const servers={"电信区": ["乾坤一掷", "剑胆琴心", "唯我独尊", "幽月轮", "斗转星移", "梦江南", "绝代天骄", "蝶恋花", "长安城", "龙争虎斗"], "双线区": ["天鹅坪", "破阵子", "青梅煮酒", "飞龙在天"], "无界区": ["万象长安", "山海相逢", "有人赴约", "眉间雪"]};
 const sources={patch:{title:'正式服 10月29日更新公告',url:'https://jx3.xoyo.com/launcher/update/latest.html'},raid:{title:'阆风悬城正式服公告',url:'https://jx3.xoyo.com/mobile/gg.html?id=1335478'},boss:{title:'阆风悬城首领档案',url:'https://wiki.biligame.com/jx3/阆风悬城'},daily:{title:'JX3BOX 新人手册（2024，奖励参考）',url:'https://cdn.jx3box.com/upload/post/2024/11/7/423730_341740.pdf'},trade:{title:'官方据点贸易攻略（2018，次数与预交成本）',url:'https://jx3.xoyo.com/show-3978-208-1.html'},camp:{title:'玩家日常收益记录（2025，待本赛季核对）',url:'https://www.wz1580.com/1778.html'},sect:{title:'官方日常资料（历史奖励参考）',url:'https://jx3.xoyo.com/zl/new-jl.html'},lock:{title:'玲珑密保锁官方 App 与更新记录',url:'https://apps.apple.com/cn/app/id580067721'},servers:{title:'JX3BOX 当前服务器目录',url:'https://github.jx3box.com/app/servers2/'}};
 const templates=[
  {key:'daily',name:'大战日常',partyRule:'daily5',dungeonRewardMode:'auto',bossCount:3,gold:250,minutes:12,sourceKeys:['daily','patch'],rewardNote:'多人模式历史参考 250 金；单人模式奖励不同。未取得当前补丁逐项奖励表，需游戏内复核。'},
  {key:'camp',name:'阵营日常 · 矿车',gold:200,minutes:8,requiresCamp:true,sourceKeys:['camp','patch'],rewardNote:'玩家历史口径：任务及宝箱合计约 200 金；宝箱随机，收益可修改。3000 物资不重复折算。'},
  {key:'trade',name:'跑商 · 据点贸易',gold:100,minutes:6,target:3,requiresCamp:true,sourceKeys:['trade','camp','patch'],rewardNote:'历史日常口径约 300 金 / 三次，参考净额 100 金 / 次；已含预交成本的口径，不再次扣 75 金。当前奖励待核对。'},
  {key:'saturday',name:'攻防前置 · 周六',gold:0,minutes:15,days:[6],requiresCamp:true,sourceKeys:['daily','patch'],rewardNote:'周六任务独立记录；资料确认威望与战阶奖励，未核到当前金币奖励，金币暂不估值。'},
  {key:'sunday',name:'攻防前置 · 周日',gold:0,minutes:15,days:[0],requiresCamp:true,sourceKeys:['daily','patch'],rewardNote:'周日任务独立记录；资料确认威望与战阶奖励，未核到当前金币奖励，金币暂不估值。'},
  {key:'langfeng',name:'阆风悬城 · 10人普通',dungeonId:'langfeng',partyRule:'raid10',gold:200,minutes:25,bossCount:5,bossNames:['笑妆娘','唐醉','柳公子','阿史那承庆','唐怀仁'],sourceKeys:['raid','boss','patch'],rewardNote:'用户规划规则：5 位首领×5分钟；每角色两个通关宝箱；每队每首领2件装备及100共享金，共战额外1件装备，周常宝箱可选。金额与耗时为用户指定参数。'},
  {key:'sect',name:'门派日常 · 勤修不辍',gold:50,minutes:5,sourceKeys:['sect','patch'],rewardNote:'官方历史资料 50 金；当前补丁收益待核对，监本与贡献不自动折算。'},
  {key:'tea',name:'茶馆日常',gold:0,minutes:8,sourceKeys:['daily','patch'],rewardNote:'保留茶馆日常记录入口；当前金币与材料奖励未确认，暂不估值。'},
  {key:'mineral_trade',name:'矿跑联合日常',gold:500,minutes:20,enabled:false,requiresCamp:true,sourceKeys:['camp','trade','patch'],rewardNote:'矿车 + 三次跑商历史参考总额，默认停用。启用时自动停用分项，避免重复预测。'}
 ];
 function defaults(key,ids=[]){const x=templates.find(t=>t.key===key);if(!x)throw new Error('未知默认任务');const base=x.dungeonId?Raids.taskDefaults(x.dungeonId,ids):{type:'role',period:'daily',resetDay:1,resetHour:7,days:[1,2,3,4,5,6,0],target:1,runs:1,shared:0,sharedMode:'batch',prepare:0,onlineExtra:0,otherCost:0,roleIds:ids,maxParallel:3,teamSize:5,externalSeats:0,tank:0,heal:0,minLevel:0,minScore:0,efficiency:1,enabled:true,partyRule:'none',companionLimit:3};
  return M.withPartyRule({...base,...JSON.parse(JSON.stringify(x)),id:'default_'+key,presetKey:key,gameVersion:base.gameVersion||version,referencePatch:patch,checkedAt:x.dungeonId?Raids.bossCountCheckedAt:checkedAt,autoIncludeRoles:true,rewardStatus:x.dungeonId?'user_rule':'reference',rewardConfirmed:!!x.dungeonId,roleIds:[...ids],rewardPerRole:x.dungeonId?true:false,sourceRefs:[...x.sourceKeys.map(k=>sources[k]),...(x.dungeonId?[Raids.find(x.dungeonId).bossCountSource]:[])]});
 }
 function raidDefault(d){const base=Raids.taskDefaults(d.id,[]);return {...base,id:'default_raid_'+d.id,presetKey:'raid_'+d.id,autoIncludeRoles:false,rewardPerRole:true,rewardStatus:base.rewardStatus,rewardConfirmed:base.rewardConfirmed,checkedAt:d.bossCountCheckedAt,referencePatch:patch,sourceRefs:[...Raids.sources,d.bossCountSource],rewardNote:d.id==='luoyang'?base.rewardNote:'用户规划规则：每位首领操作5分钟；每角色两个通关宝箱；每队每首领2件装备及100共享金，共战额外1件装备，周常宝箱可选。首领数按10人普通核对，金额与耗时为用户指定参数。'};}
 function ensureDefaults(s){let changed=false;
  if(s.defaultTasksVersion!==1){const ids=s.roles.filter(r=>r.enabled!==false).map(r=>r.id);for(const x of templates){if(s.tasks.some(t=>t.presetKey===x.key||t.name===x.name||x.dungeonId&&t.dungeonId===x.dungeonId||x.key==='mineral_trade'&&/矿跑/.test(t.name)))continue;const t=defaults(x.key,x.dungeonId?[]:ids);if(x.dungeonId)t.autoIncludeRoles=false;if(s.tasks.some(v=>v.id===t.id))t.id=M.id('preset');s.tasks.push(t);}s.defaultTasksVersion=1;changed=true;}
  if(s.raidTasksVersion!==3){for(const d of Raids.dungeons){const existing=s.tasks.filter(t=>t.dungeonId===d.id&&M.raidCapacity(t)===10);if(existing.length){for(const t of existing){t.seasonId=d.seasonId;const legacy={taiji:'山海源流',gongyue:'丝路风语',yizhiku:'横刀断浪',lenglong:'横刀断浪',jiulao:'横刀断浪',baidi:'奉天证道',aolong:'世外蓬莱',juming:'世外蓬莱',langshen:'日月凌空',huitian:'日月凌空'};if(!t.gameVersion||t.gameVersion===legacy[d.id])t.gameVersion=d.gameVersion;if(t.presetKey)t.autoIncludeRoles=false;}continue;}const t=raidDefault(d);if(s.tasks.some(v=>v.id===t.id))t.id=M.id('preset');s.tasks.push(t);}s.raidTasksVersion=3;changed=true;}if(s.raid25TasksVersion!==3){for(const preset of Raids.raid25Defaults||[]){if(!s.tasks.some(t=>t.presetKey===preset.presetKey||t.dungeonId===preset.dungeonId&&t.difficulty===preset.difficulty))s.tasks.push(M.withPartyRule(M.clone(preset)));}s.raid25TasksVersion=3;changed=true;}if(s.raidCatalogueVersion!==1){
    for(const d of Raids.availableDungeons('raid10'))if(!s.tasks.some(t=>t.dungeonId===d.id&&M.raidCapacity(t)===10))s.tasks.push(M.withPartyRule({...Raids.catalogueTask(d),id:'default_raid_'+d.id,presetKey:'raid_'+d.id}));
    for(const t of s.tasks){if(Raids.isDispatched(t)){t.catalogueRetired='侠客出行';t.enabled=false;}if(t.presetKey==='daily'){t.seasonId=Raids.currentSeasonId;t.gameVersion=version;t.dailyDungeonIds=Raids.dailyDungeons.map(d=>d.id);}}
    s.raidCatalogueVersion=1;changed=true;
  }return changed;
 }
 function planningTasks(s,date,kind='batches'){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||M.dateKey(new Date(date+'T12:00:00+08:00'))!==date)throw new Error('任务日期无效');
  return Raids.sortTasks(s.tasks).filter(t=>t.enabled&&Raids.taskAvailable(t,date)&&(kind==='teams'?t.partyRule==='raid10':t.partyRule!=='raid10')&&(!t.activeFrom||date>=t.activeFrom)&&(!t.activeUntil||date<=t.activeUntil)&&(kind==='teams'||t.days?.includes(M.weekday(date))));
 }
 function assignedTasks(s,scope={}){return Raids.sortTasks(s.tasks).filter(t=>t.enabled&&!Raids.isDispatched(t)&&!t.releasePending&&t.roleIds.some(id=>{const r=s.roles.find(r=>r.id===id),a=r&&s.accounts.find(a=>a.id===r.accountId);return r?.enabled!==false&&r&&M.isMaxLevel(s,r)&&a?.enabled!==false&&a&&M.scopeMatches(r.id,scope.role)&&(!scope.group||a.group===scope.group)&&M.scopeMatches(a.id,scope.account);}));}
 function configuredTasks(s,ids,roleIds,options){
  if(!ids.length)throw new Error('请至少选择一个任务');if(new Set(ids).size!==ids.length||ids.some(id=>!s.tasks.some(t=>t.id===id)))throw new Error('所选任务无效');if(new Set(roleIds).size!==roleIds.length||roleIds.some(id=>!s.roles.some(r=>r.id===id)))throw new Error('参与角色无效');if(options.assignmentMode&&!['keep','add','replace'].includes(options.assignmentMode))throw new Error('分配方式无效');
  const allowed=['raidTeams','raidPlayerSeats','fillCompanionSlots','allowCompanions','preferRanged','runs','companionLimit','tank','heal'],at=new Date().toISOString();
  return ids.map(id=>{const original=s.tasks.find(t=>t.id===id);let t={...original,roleIds:options.assignmentMode==='keep'?[...original.roleIds]:options.assignmentMode==='add'?[...new Set([...original.roleIds,...roleIds])]:[...roleIds],autoIncludeRoles:options.autoIncludeRoles===undefined?original.autoIncludeRoles:options.autoIncludeRoles===true,updatedAt:at};
   if(t.partyRule==='raid10'){const patch=Object.fromEntries(allowed.filter(k=>options[k]!==undefined).map(k=>[k,options[k]]));if(options.raidTeams===undefined&&(options.runs!==undefined||options.raidPlayerSeats!==undefined))patch.raidTeams=[];t=M.withPartyRule({...t,...patch},'raid10');}
   if(options.enabled!==undefined)t.enabled=options.enabled;M.validateTask(t,s);return t;
  });
 }
 function configureTasks(s,ids,roleIds,options={}){
  const updates=configuredTasks(s,ids,roleIds,options);
  M.capturePlanForecasts(s);
  for(const t of updates){Object.assign(s.tasks.find(x=>x.id===t.id),t);}
 }
 // Candidate overrides are view drafts, validated through the same configuration rules.
 const planningFields=['roleIds','raidTeams','raidPlayerSeats','fillCompanionSlots','allowCompanions','preferRanged','runs','companionLimit','tank','heal'];
 function applyPlanningOverrides(s,overrides){
  const tasks=s.tasks.map(t=>{
   const patch=Object.hasOwn(overrides,t.id)&&overrides[t.id];if(!patch)return t;
   return {...t,...Object.fromEntries(planningFields.filter(key=>patch[key]!==undefined).map(key=>[key,M.clone(patch[key])]))};
  });
  const next={...s,tasks};for(const [i,t] of tasks.entries())if(t!==s.tasks[i])M.validateTask(t,next);
  return next;
 }
 function planningView(s,overrides={}){return applyPlanningOverrides(s,overrides);}
 function planningState(s,overrides={}){return applyPlanningOverrides(M.clone(s),overrides);}
 function planningPatch(s,overrides,ids,roleIds,options){
  const view=planningView(s,overrides),next={...overrides};
  for(const t of configuredTasks(view,ids,roleIds,{...options,enabled:undefined,autoIncludeRoles:undefined})){
   next[t.id]=Object.fromEntries(planningFields.filter(k=>t[k]!==undefined).map(k=>[k,M.clone(t[k])]));
  }
  return next;
 }
 // Historical accounting and shared schedules require the original identities.
 function deletionInfo(s,kind,id){
  if(!['account','role'].includes(kind))throw new Error('档案类型无效');
  const entity=(kind==='account'?s.accounts:s.roles).find(x=>x.id===id);if(!entity)throw new Error('档案不存在');
  const roleIds=kind==='account'?s.roles.filter(r=>r.accountId===id).map(r=>r.id):[id],ids=new Set([...roleIds,...(kind==='account'?[id]:[])]);
  const references=value=>typeof value==='string'?ids.has(value):Array.isArray(value)?value.some(references):!!value&&typeof value==='object'&&Object.entries(value).some(([k,v])=>ids.has(k)||references(v));
  const labels={plans:'排程',records:'实测',ledger:'流水',cash:'现金记录',wageClaims:'工资待收',wageReceipts:'工资到账',materials:'材料库存',materialSales:'材料出售',notes:'队伍或回收记录',roiComparisons:'收益组合快照'};
  const blockers=Object.entries(labels).flatMap(([key,label])=>{const count=(s[key]||[]).filter(references).length;return count?[{key,label,count}]:[];});
  return {entity,roleIds,blockers};
 }
 function deleteIdentity(s,kind,id){
  const info=deletionInfo(s,kind,id);if(info.blockers.length)throw new Error('存在关联历史或排程，请先处理关联记录，或停用并保留历史');
  const next=JSON.parse(JSON.stringify(s)),ids=new Set(info.roleIds);
  next.roles=next.roles.filter(r=>!ids.has(r.id));if(kind==='account')next.accounts=next.accounts.filter(a=>a.id!==id);
  for(const t of [...next.tasks,...(next.energyRecipes||[])])t.roleIds=(t.roleIds||[]).filter(id=>!ids.has(id));
  for(const key of ['progress','equipment','balanceSnapshots'])if(next[key])next[key]=next[key].filter(row=>!ids.has(row.roleId));
  for(const archive of next.sourceArchives||[])archive.rows=(archive.rows||[]).filter(row=>!ids.has(row.roleId));
  M.validateState(next);Object.assign(s,next);return info;
 }
 function syncRole(s,r){if(r.creationStatus==='planned')return;for(const t of s.tasks.filter(t=>t.autoIncludeRoles))if(!t.roleIds.includes(r.id))t.roleIds.push(r.id);}
 function toggle(s,t){t.enabled=!t.enabled;if(t.enabled&&t.presetKey==='mineral_trade')for(const v of s.tasks.filter(v=>['camp','trade'].includes(v.presetKey)))v.enabled=false;if(t.enabled&&['camp','trade'].includes(t.presetKey))for(const v of s.tasks.filter(v=>v.presetKey==='mineral_trade'))v.enabled=false;}
 function remaining(a,now=Date.now()){return a.billingType==='monthly'?(a.monthlyExpiresAt?Math.max(0,Math.floor((new Date(a.monthlyExpiresAt).getTime()-now)/1000)):null):(a.balance===undefined?null:Math.floor(a.balance*60));}
 function duration(seconds,monthly=false){if(seconds==null)return '待补';let n=Math.max(0,Math.floor(seconds));const d=Math.floor(n/86400);n%=86400;const h=Math.floor(n/3600);n%=3600;const m=Math.floor(n/60),sec=n%60;return monthly?`${d}天 ${h}小时 ${m}分 ${sec}秒`:`${Math.floor(seconds/3600)}小时 ${m}分`;}
 function insights(s,start,end,scope={}){const roles=s.roles.filter(r=>r.enabled!==false&&s.accounts.find(a=>a.id===r.accountId)?.enabled!==false&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group)&&M.scopeMatches(r.id,scope.role)&&M.scopeMatches(r.accountId,scope.account));const accounts=s.accounts.filter(a=>a.enabled!==false&&M.scopeMatches(a.id,scope.account)&&(!scope.group||a.group===scope.group)&&(!scope.role||roles.some(r=>r.accountId===a.id))),fresh=r=>r.resourceUpdatedAt&&Date.now()-new Date(r.resourceUpdatedAt).getTime()<7*86400000;const energyRoles=roles.filter(r=>r.energy!=null),full=energyRoles.filter(r=>r.energyCap>0&&r.energy/r.energyCap>=.9);return {roles,accounts,knownEnergy:energyRoles.length,energy:energyRoles.reduce((n,r)=>n+r.energy,0),full,stale:roles.filter(r=>!fresh(r)),expiring:accounts.filter(a=>a.billingType==='monthly'&&remaining(a)!=null&&remaining(a)<3*86400),rows:roles.map(r=>({role:r,completion:M.completion(s,start,end,{role:r.id}),actual:M.summary(s,start,end,{role:r.id},'actual'),balance:M.balance(s,r),fresh:fresh(r)}))};}
 return {deletionInfo,deleteIdentity,planningTasks,checkedAt,version,patch,servers,sources,templates,defaults,raidDefault,ensureDefaults,assignedTasks,configureTasks,planningState,planningView,planningPatch,syncRole,toggle,remaining,duration,insights};
});
