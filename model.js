/* Shared, dependency-free business rules. Browser and Node use the same functions. */
(function (root, factory) {
  const api = factory(typeof module !== 'undefined' && module.exports ? require('./catalog.js') : root.JX3Catalog,typeof module !== 'undefined' && module.exports ? require('./raid-catalog.js') : root.JX3Raids);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Workbench = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Catalog,Raids) {
  'use strict';
  // Current-season announcement confirms progression, but publishes no numeric cap
  // or specialization quota. Store observed values without inferring either.
  const lifeSkillCatalog=[['caijin','采金','采集'],['shennong','神农','采集'],['paoding','庖丁','采集'],['zhuzao','铸造','制造'],['yishu','医术','制造'],['pengren','烹饪','制造'],['fengren','缝纫','制造'],['zijiang','梓匠','制造']].map(([id,name,group])=>({id,name,group}));
  const lifeSkillSource='https://jx3.xoyo.com/show-2458-7509-1.html';
  // Deterministic beeswarm in a bounded column. Dense screen neighbours share a
  // count marker; their original values and ownership remain in its rows.
  function distributionSwarm(rows,{width=84,height=210,min=0,max=1,gap=10}={}){
    const points=[],cells=new Map(),span=max-min||1,cell=gap,half=Math.max(0,width/2-gap),offsets=[0];
    for(let x=gap;x<=half;x+=gap)offsets.push(-x,x);
    const sorted=rows.filter(r=>Number.isFinite(r.value)).slice().sort((a,b)=>a.value-b.value||String(a.role?.id||a.id||'').localeCompare(String(b.role?.id||b.id||'')));
    const neighbours=(x,y)=>{const found=[];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)found.push(...(cells.get(Math.floor(x/cell)+dx+','+(Math.floor(y/cell)+dy))||[]));return found;};
    for(const row of sorted){const y=Math.max(6,Math.min(height-6,6+(max-row.value)/span*(height-12)));let point=null;
      for(const offset of offsets){const x=width/2+offset;if(neighbours(x,y).every(p=>(p.x-x)**2+(p.y-y)**2>=gap**2)){point={x,y,rows:[row]};points.push(point);const key=Math.floor(x/cell)+','+Math.floor(y/cell),list=cells.get(key)||[];list.push(point);cells.set(key,list);break;}}
      if(!point){const nearby=neighbours(width/2,y).sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y)||Math.abs(a.x-width/2)-Math.abs(b.x-width/2));(nearby[0]||points.at(-1)).rows.push(row);}
    }
    return points;
  }
  function distributionStats(values){
    const sorted=values.filter(Number.isFinite).slice().sort((a,b)=>a-b),n=sorted.length;
    if(!n)return null;
    const quantile=p=>{const at=(n-1)*p,low=Math.floor(at),fraction=at-low;return sorted[low]+(sorted[Math.min(n-1,low+1)]-sorted[low])*fraction;};
    return {count:n,min:sorted[0],q1:quantile(.25),median:quantile(.5),q3:quantile(.75),max:sorted[n-1]};
  }
  function lifeSkillsAnalysis(roles,accounts){
    const accountIds=new Set(accounts.map(a=>a.id)),created=roles.filter(r=>accountIds.has(r.accountId)&&r.creationStatus!=='planned');
    return {created:created.length,skills:lifeSkillCatalog.map(skill=>{
      const rows=created.map(role=>({role,value:role.lifeSkills?.skills?.[skill.id]||{}})),levels=new Map();
      for(const {value} of rows)if(Number.isInteger(value.level)&&value.level>=0)levels.set(value.level,(levels.get(value.level)||0)+1);
      const known=[...levels.values()].reduce((a,b)=>a+b,0);
      return {...skill,rows,known,distribution:distributionStats(rows.map(x=>x.value.level).filter(v=>Number.isInteger(v)&&v>=0)),missing:created.length-known,specialized:rows.filter(x=>x.value.specialized===true).length,notSpecialized:rows.filter(x=>x.value.specialized===false).length,unknown:rows.filter(x=>x.value.specialized!==true&&x.value.specialized!==false).length,levels:[...levels].sort((a,b)=>a[0]-b[0]).map(([level,count])=>({level,count}))};
    })};
  }
  function validateLifeSkills(value){
    if(value==null)return;
    if(typeof value!=='object'||Array.isArray(value))throw new Error('生活技艺资料格式无效');
    if(value.season!==undefined&&typeof value.season!=='string')throw new Error('生活技艺版本无效');
    if(value.observedAt&&(!/^\d{4}-\d{2}-\d{2}$/.test(value.observedAt)||!Number.isFinite(Date.parse(value.observedAt))))throw new Error('生活技艺采集日期无效');
    if(value.skills===undefined)return;
    if(!value.skills||typeof value.skills!=='object'||Array.isArray(value.skills))throw new Error('生活技艺明细格式无效');
    for(const {id,name} of lifeSkillCatalog){const skill=value.skills[id];if(skill==null)continue;
      if(typeof skill!=='object'||Array.isArray(skill))throw new Error(name+'资料格式无效');
      for(const key of ['level','levelCap','proficiency'])if(skill[key]!=null){if(typeof skill[key]!=='number')throw new Error(name+'数值格式无效');number(skill[key],name+({level:'等级',levelCap:'等级上限',proficiency:'熟练度'}[key]),{integer:true,min:key==='levelCap'?1:0});}
      if(skill.level!=null&&skill.levelCap!=null&&skill.level>skill.levelCap)throw new Error(name+'等级不能超过已登记上限');
      if(skill.specialized!=null&&typeof skill.specialized!=='boolean')throw new Error(name+'专精状态无效');
      for(const key of ['specialization','breakthrough','notes'])if(skill[key]!=null&&(typeof skill[key]!=='string'||skill[key].length>500))throw new Error(name+'备注须为500字以内的文字');
    }
  }
  // Workspace values are JSON data. Keep cloning available in older browsers
  // without changing or polyfilling the browser's structuredClone API.
  function clone(value){return typeof structuredClone==='function'?structuredClone(value):value===undefined?undefined:JSON.parse(JSON.stringify(value));}
  const VERSION = 1;
  const LEVEL_SEASON='cangsheng-2026',CURRENT_LEVEL_CAP=50;
  const levelSource='https://jx3.xoyo.com/show-2458-7515-1.html';
  // Only the officially confirmed 130 → 30 character conversion is automatic.
  // Equipment's subtract-100 rule must not be inferred for other character levels.
  function migrateRoleLevel(r,legacy=false){
    if(r.level==null||r.level===0||r.level===1)return r;
    if(r.level===130||legacy||r.level>CURRENT_LEVEL_CAP){
      const previousLevel=r.level;
      r.level=previousLevel===130?30:null;
      r.levelCompression={season:LEVEL_SEASON,previousLevel,needsReview:r.level===null,source:levelSource};
    }
    return r;
  }
  const id = (prefix = 'id') => prefix + '_' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const beijingDateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
  function dateKey(d = new Date()) { return beijingDateFormat.format(d); }
  function addDays(date, n) { const d = new Date(date + 'T12:00:00+08:00'); d.setUTCDate(d.getUTCDate() + n); return dateKey(d); }
  function weekday(date) { return new Date(date + 'T12:00:00+08:00').getUTCDay(); }
  function weekStart(date) { return addDays(date, -((weekday(date) + 6) % 7)); }
  function dates(start, end) { const list=[]; for(let d=start;d<=end;d=addDays(d,1)){list.push(d);if(list.length>366)throw new Error('统计期间最多 366 天');}return list; }
  function cycle(task, when) {
    const instant = when.length === 10 ? new Date(when+'T12:00:00+08:00') : new Date(when);
    if(!Number.isFinite(instant.getTime())) throw new Error('日期无效');
    const shifted = new Date(instant.getTime() - Number(task.resetHour || 0)*3600000);
    const d=dateKey(shifted);
    if(task.period==='daily')return d;
    const resetDays=task.resetDays?.length?task.resetDays:[Number(task.resetDay??5)];
    const delta=Math.min(...resetDays.map(day=>(weekday(d)-day+7)%7));
    return addDays(d,-delta);
  }
  const dungeonRewardDefaults={dailyBossEquipment:1,dailyEquipmentGold:25,dailyBossGold:10,raidBossEquipment:2,raidEquipmentGold:100,raidBossGold:100,gongzhanExtraEquipment:1,raidClearBoxes:2,raidWeeklyBoxes:1,raidBoxEquipmentGold:100};
  function raidClearBossCount(t){
    const total=t.bossCount??1,reference=(raidCapacity(t)===10?Raids?.clearRewardRules?.[t.dungeonId]?.clearBossCount:null);
    return t.raidClearBossCount??Math.min(total,reference??total);
  }
  function raidExecutionTask(t,completedBossCount){
    if(t.partyRule!=='raid10'||completedBossCount==null||completedBossCount==='')return {...t};
    const total=t.bossCount??1,count=number(completedBossCount,'已击败首领数量',{min:0,max:total,integer:true});
    return {...t,completedBossCount:count,raidClearBossCount:raidClearBossCount(t)};
  }
  function dungeonRewards(t,players,c={}){
    if(!['daily5','raid10'].includes(t.partyRule)||raidCapacity(t)===25||t.dungeonRewardMode!=='auto')return null;
    const r={...dungeonRewardDefaults,...c},raid=t.partyRule==='raid10',bosses=raid?(t.completedBossCount??t.bossCount??1):(t.bossCount??3),extra=players.some(p=>p.gongzhanBuff===true)?r.gongzhanExtraEquipment:0;
    return {direct:raid?(bosses>=raidClearBossCount(t)?(r.raidClearBoxes+(t.raidWeekly? r.raidWeeklyBoxes:0))*r.raidBoxEquipmentGold:0):t.components?.length?t.components.reduce((n,x)=>n+x.quantity*x.price,0):t.gold,
      shared:(externalParty(t)?players.length/(raid?raidCapacity(t):5):1)*(bosses*((raid?r.raidBossEquipment:r.dailyBossEquipment)+extra)*(raid?r.raidEquipmentGold:r.dailyEquipmentGold)+bosses*(raid?r.raidBossGold:r.dailyBossGold))};
  }
  function dungeonGold(t,batches,c){return batches.reduce((sum,players)=>{const r=dungeonRewards(t,players,c);return sum+(r?players.length*r.direct+r.shared:0);},0);}
  function blank() { return {version:VERSION, levelSeason:LEVEL_SEASON, dataKind:'actual', updatedAt:new Date().toISOString(), config:{...dungeonRewardDefaults,levelCap:CURRENT_LEVEL_CAP,goldUnit:10000,goldPrice:8.5,fee:0.02,saleRate:1,concurrency:3,dailyDualTeams:false,cardPrice:30,cardMinutes:4000,discount:1,hourlyValue:20},accounts:[],roles:[],tasks:[],progress:[],records:[],ledger:[],cash:[],equipment:[],plans:[],imports:[],scenarios:[],notes:[],wageClaims:[],wageReceipts:[],materials:[],materialSales:[],sourceArchives:[],priceQuotes:[],energyRecipes:[],roiComparisons:[]}; }
  function demo(today=dateKey()) {
    const s=blank();s.dataKind='simulated';s.config.concurrency=8;
    s.accounts=Array.from({length:8},(_,i)=>({id:'a'+(i+1),name:'账号 '+String(i+1).padStart(2,'0'),group:i<4?'主力组':'日常组',balance:i%3===0?800:1600,balanceExpiry:null,enabled:true}));
    const names=['听雨','云归','照月','长风','青川','暮雪','星河','知秋','南枝','枕流','望舒','归鸿'];
    const schools=['纯阳','七秀','天策','万花','唐门','五毒','藏剑','长歌'];
    const stances=['紫霞功','云裳心经','铁牢律','花间游','天罗诡道','毒经','问水诀','莫问'];
    s.roles=names.map((name,i)=>({id:'r'+(i+1),accountId:'a'+(i%8+1),name,server:'梦江南',school:schools[i%8],stance:stances[i%8],duty:i%8===1?'heal':i%8===2?'tank':'dps',companionIds:['kang-yanbie','mu-qingrou','tang-xiaoke'],level:CURRENT_LEVEL_CAP,score:85000+i*1200,enabled:true,openingGold:18000+i*2500,observedGold:18000+i*2500,tags:'',companion:i%3===0?'沈剑心':'',updatedAt:new Date().toISOString()}));
    // Deliberately synthetic panels make the isolated experience analysis explorable.
    s.roles.forEach((r,i)=>{r.combatStats={attack:32000+i*700,critical:24+i*.7,criticalDamage:175+i,overcome:28+i*.5,haste:3+i*.2,strain:12+i*.4};if(Catalog.profile(r).duty==='dps'){r.referenceDps=180000+i*6500;r.referenceDpsContext='示例木桩 / 180 秒 / 无增益';}});
    s.tasks=[
      {id:'t1',name:'大战日常',period:'daily',type:'role',roleIds:s.roles.map(r=>r.id),days:[1,2,3,4,5,6,0],target:1,gold:1600,shared:0,sharedMode:'batch',minutes:12,prepare:2,onlineExtra:0,maxParallel:3,efficiency:1,otherCost:0,enabled:true,resetHour:7,resetDay:5,minLevel:CURRENT_LEVEL_CAP,minScore:0,tank:0,heal:0,teamSize:5,runs:1},
      {id:'t2',name:'矿跑联合日常',period:'daily',type:'role',roleIds:s.roles.map(r=>r.id),days:[1,2,3,4,5],target:1,gold:900,shared:300,sharedMode:'batch',minutes:6,prepare:1,onlineExtra:0,maxParallel:8,efficiency:1,otherCost:0,enabled:true,resetHour:7,resetDay:5,minLevel:0,minScore:0,tank:0,heal:0,teamSize:5,runs:1,components:[]},
      {id:'t3',name:'10 人副本',period:'weekly',type:'team',roleIds:s.roles.map(r=>r.id),days:[6],target:1,gold:52000,shared:0,sharedMode:'batch',minutes:42,prepare:5,onlineExtra:0,maxParallel:8,efficiency:1,otherCost:2,enabled:true,resetHour:7,resetDay:5,minLevel:CURRENT_LEVEL_CAP,minScore:80000,tank:1,heal:1,teamSize:5,externalSeats:5,runs:2},
      {id:'t4',name:'周常勤修不辍',period:'weekly',type:'role',roleIds:s.roles.slice(0,8).map(r=>r.id),days:[0],target:1,gold:4800,shared:0,sharedMode:'batch',minutes:15,prepare:2,onlineExtra:0,maxParallel:4,efficiency:1,otherCost:0,enabled:true,resetHour:7,resetDay:5,minLevel:0,minScore:0,tank:0,heal:0,teamSize:5,runs:1}
    ];
    upgradeState(s);
    // Demo completion observations are separate from demonstration execution records.
    const monday=weekStart(today);
    for(let d=addDays(today,-6);d<=today;d=addDays(d,1)){
      for(const t of s.tasks.filter(t=>t.type==='role'&&t.days.includes(weekday(d)))) {
        const roles=s.roles.filter(r=>t.roleIds.includes(r.id)).slice(0,d===today?4:s.roles.length);
        for(const r of roles)s.progress.push({id:id('p'),roleId:r.id,taskId:t.id,cycle:cycle(t,d),date:d,completed:1,status:'completed',target:1,source:'示例',updatedAt:new Date().toISOString()});
        if(roles.length){const calc=calculateRole(t,roles,s.config,1);if(calc.batches.length)s.records.push({id:id('rec'),date:d,taskId:t.id,taskName:t.name,roleIds:calc.batches.flat().map(r=>r.id),gold:calc.gold,minutes:calc.minutes,onlineMinutes:calc.onlineMinutes,batches:calc.batches.length,accountMinutes:calc.accountMinutes,snapshot:{...s.config},note:'示例实测；不代表真实游戏收益',source:'示例'});}
      }
    }
    s.cash=[{id:'c1',date:monday,type:'income',amount:65,note:'示例 · 金币兑现'},{id:'c2',date:monday,type:'expense',amount:30,note:'示例 · 点卡充值'}];
    // Pending plans make forecasts, the queue and completion controls immediately usable.
    for(const date of [today,addDays(today,1)])for(const task of s.tasks.filter(t=>t.type==='role'&&t.days.includes(weekday(date)))){
      const result=plan(s,task,date,{},true);
      if(!result.batches.length)continue;
      const saved={id:id('demo_plan'),taskId:task.id,taskName:task.name,date,batches:result.batches.map(b=>b.map(r=>r.id)),companionAssignments:(result.parties||[]).map(p=>p.companions),taskSnapshots:{[task.id]:JSON.parse(JSON.stringify(task))},executedTaskIds:[],executed:false,createdAt:new Date().toISOString()};
      validatePlanCapacity(s,saved);s.plans.push(saved);
    }
    return s;
  }
  function number(value,name,{min=0,max=Infinity,integer=false}={}) {if(value===''||value===null||!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max||(integer&&!Number.isInteger(Number(value))))throw new Error(name+' 必须为'+(integer?'整数':'数字')+'，范围 '+min+'–'+(max===Infinity?'无上限':max));return Number(value);}
  function validateConfig(c) {validateDailyBatchPriorities(c.dailyBatchPriorities);validateDailyDualTeams(c.dailyDualTeams);for(const k of Object.keys(dungeonRewardDefaults))if(c[k]!==undefined)number(c[k],k,{integer:!k.endsWith("Gold")});if(c.levelCap!==undefined)number(c.levelCap,'当前版本满级',{min:1,integer:true});if(c.accountBillingRates)for(const [id,v]of Object.entries(c.accountBillingRates)){if(!/^[-_a-zA-Z0-9]+$/.test(id))throw new Error('账号计价快照 ID 无效');number(v,'账号在线单价');}number(c.goldUnit,'金币换算单位',{min:1});number(c.goldPrice,'人民币价格');number(c.concurrency,'最大并行账号数',{min:1,integer:true});number(c.cardMinutes,'点卡分钟数',{min:1});number(c.cardPrice,'点卡价格');number(c.discount,'点卡折扣',{min:0,max:1});number(c.fee,'手续费',{max:1});number(c.saleRate,'出售率',{max:1});number(c.hourlyValue,'人工时薪');if(c.goldPriceObservedAt&&(!/T/.test(c.goldPriceObservedAt)||!Number.isFinite(Date.parse(c.goldPriceObservedAt))))throw new Error('金币价格采集时点无效');return c;}
  function validateTask(t,s) {
    validateDailyBatchPriorities(t.dailyBatchPriorities);validateDailyDualTeams(t.dailyDualTeams);
    if(!t.name?.trim())throw new Error('请填写任务名称');
    if(!['role','team'].includes(t.type)||!['daily','weekly'].includes(t.period))throw new Error('不支持的任务类型或周期');
    for(const key of ['gold','shared','minutes','prepare','onlineExtra','otherCost','minScore','minLevel'])number(t[key]??0,key);
    if(t.dungeonRewardMode!==undefined&&!['auto','manual'].includes(t.dungeonRewardMode))throw new Error('副本收益模式无效');if(t.raidWeekly!==undefined&&typeof t.raidWeekly!=='boolean')throw new Error('周常任务选项无效');if(t.bossCount!=null)number(t.bossCount,'首领数量',{min:1,integer:true});if(t.raidClearBossCount!=null)number(t.raidClearBossCount,'通关宝箱所需首领数',{min:1,max:t.bossCount??1,integer:true});if(t.partyRule==='raid10'&&t.presetKey&&!t.gameVersion?.trim())throw new Error('默认副本必须绑定资料片版本');
    for(const key of ['target','runs'])number(t[key]??1,key,{integer:true});
    number(t.maxParallel,'任务并行上限',{min:1,integer:true});number(t.efficiency,'并行效率',{min:.01,max:1});number(t.resetHour,'刷新小时',{max:23,integer:true});number(t.resetDay,'刷新星期',{max:6,integer:true});
    number(t.teamSize,'自有角色席位',{min:1,integer:true});number(t.tank,'坦克要求',{integer:true});number(t.heal,'治疗要求',{integer:true});number(t.externalSeats??0,'外部占位',{integer:true});
    if(t.tank+t.heal>(t.partyRule==='raid10'?raidCapacity(t):t.partyRule==='daily5'?5:t.teamSize))throw new Error('坦克和治疗要求不能超过队伍席位');
    if(!Array.isArray(t.days)||t.days.some(d=>!Number.isInteger(d)||d<0||d>6))throw new Error('计划星期无效');
    if(!Array.isArray(t.roleIds)||t.roleIds.some(r=>!s.roles.some(x=>x.id===r)))throw new Error('任务包含不存在的角色');
    if(new Set(t.roleIds).size!==t.roleIds.length)throw new Error('任务参与角色不能重复');
    if(t.components!==undefined){if(!Array.isArray(t.components))throw new Error('收益组成必须是数组');for(const x of t.components){number(x.quantity,'组成数量');number(x.price,'组成单价');}}
    if(t.resetDays!==undefined&&(!Array.isArray(t.resetDays)||!t.resetDays.length||new Set(t.resetDays).size!==t.resetDays.length||t.resetDays.some(d=>!Number.isInteger(d)||d<0||d>6)))throw new Error('刷新星期必须为不重复的 0–6');
    if(t.dungeonId!==undefined&&t.dungeonId!==''&&(typeof t.dungeonId!=='string'||!/^[-_a-zA-Z0-9]+$/.test(t.dungeonId)||t.partyRule!=='raid10'||t.period!=='weekly'||t.target!==1))throw new Error('副本 CD 必须绑定副本任务、按周刷新且每周期目标为 1');
    if(t.partyRule&&!['none','daily5','raid10'].includes(t.partyRule))throw new Error('不支持的组队规则');
    if(t.partyRule==='raid10'&&t.raidPlayerSeats!=='auto')number(t.raidPlayerSeats??8,'副本玩家席位',{min:1,max:raidCapacity(t),integer:true});
    if(t.tankMode!==undefined&&!['auto','player','companion'].includes(t.tankMode))throw new Error('坦克来源无效');
    if(t.raidTeams!==undefined){if(!Array.isArray(t.raidTeams)||t.raidTeams.length>30)throw new Error('逐队配置最多 30 队');for(const c of t.raidTeams){validateTeamConfig(c);if(c.playerSeats>raidCapacity(t))throw new Error('团队玩家人数超过副本容量');if(raidCapacity(t)===25&&c.tankMode==='companion')throw new Error('25 人本不支持侠客 T');}if(t.raidTeams.length&&t.runs!==t.raidTeams.length)throw new Error('目标队数与逐队配置不一致');}
    if(t.companionLimit!==undefined)number(t.companionLimit,'每角色召请上限',{min:0,max:3,integer:true});
    return t;
  }
  function raidCapacity(t){return t?.raidSize===25||/^25/.test(t?.difficulty||'')?25:10;}
  function withPartyRule(t,rule=t.partyRule||'none'){
    if(externalParty(t)&&['daily5','raid10'].includes(rule)){const base=withPartyRule({...t,raidMode:'legacy',participationMode:undefined},rule);return {...base,raidMode:t.raidMode,participationMode:t.participationMode,tank:0,heal:0,dps:0,allowCompanions:false,companionLimit:0,fillCompanionSlots:false};}
    if(rule==='daily5')return {...t,partyRule:rule,type:'role',teamSize:5,externalSeats:0,maxParallel:5,tank:1,heal:1,dps:1,allowCompanions:t.allowCompanions!==false,companionLimit:t.companionLimit??3,preferRanged:false};
    if(rule==='raid10'&&raidCapacity(t)===25){const seats=Number.isInteger(t.raidPlayerSeats)?t.raidPlayerSeats:1;return {...t,partyRule:rule,raidSize:25,type:'team',teamSize:seats,raidPlayerSeats:seats,externalSeats:25-seats,maxParallel:25,tank:t.tankMode==='player'?Math.max(1,t.tank||0):t.tank??0,heal:t.heal??0,dps:0,allowCompanions:false,companionLimit:0,fillCompanionSlots:false,dungeonRewardMode:'manual',preferRanged:t.preferRanged!==false};}
    if(rule==='raid10')return {...t,partyRule:rule,type:'team',teamSize:Number.isInteger(t.raidPlayerSeats)?t.raidPlayerSeats:8,raidPlayerSeats:t.raidPlayerSeats??'auto',externalSeats:0,maxParallel:10,tank:Math.max(1,t.tank||0),heal:Math.max(1,t.heal||0),dps:1,allowCompanions:t.allowCompanions!==false,companionLimit:t.companionLimit??3,preferRanged:t.preferRanged!==false,fillCompanionSlots:t.fillCompanionSlots===true};
    return {...t,partyRule:'none'};
  }
  function validateTeamConfig(c){
    if(!c||typeof c.name!=='string'||!c.name.trim()||c.name.length>80)throw new Error('请填写团队名称（最多 80 字）');
    number(c.playerSeats,'团队玩家人数',{min:1,max:25,integer:true});
    if(!['auto','player','companion'].includes(c.tankMode))throw new Error('团队坦克来源无效');
    if(c.participationMode!==undefined&&c.participationMode!=='external')throw new Error('外部团队类型无效');
    return c;
  }
  function partyTask(task,config){return config?withPartyRule({...task,raidPlayerSeats:config.playerSeats,tankMode:config.tankMode,participationMode:config.participationMode||task.participationMode},task.partyRule):withPartyRule(task);}
  function upgradeState(s){
    for(const r of s.roles)if(r.gongzhanBuff==null||['unknown','待确认'].includes(r.gongzhanBuff))r.gongzhanBuff=false;
    if(s.levelSeason!==LEVEL_SEASON){
      const legacy=s.config.levelCap!==CURRENT_LEVEL_CAP;
      for(const r of s.roles)migrateRoleLevel(r,legacy);
      for(const t of s.tasks)if(t.minLevel>CURRENT_LEVEL_CAP){t.previousMinLevel??=t.minLevel;t.minLevel=CURRENT_LEVEL_CAP;}
      s.config.levelCap=CURRENT_LEVEL_CAP;s.levelSeason=LEVEL_SEASON;
    }
    if(s.dungeonRewardsVersion!==1){for(const t of s.tasks)if(['daily5','raid10'].includes(t.partyRule)&&t.dungeonRewardMode===undefined){t.dungeonRewardMode='auto';if(t.partyRule==='daily5')t.bossCount??=3;}s.dungeonRewardsVersion=1;}
    for(const p of s.plans||[])delete p.requiresReview;
    if(s.partyRulesVersion===3)return s;
    for(const t of s.tasks){let rule=t.partyRule;if(!rule){if(t.name==='大战日常')rule='daily5';else if(t.name==='10 人副本'||t.name==='10人本')rule='raid10';}
      if(rule){t.previousPartyConfig={teamSize:t.teamSize,maxParallel:t.maxParallel,tank:t.tank,heal:t.heal,externalSeats:t.externalSeats};Object.assign(t,withPartyRule(t,rule));}
    }
    s.partyRulesVersion=3;return s;
  }
  function companionAssignments(task,players,totalSlots){
    if(externalParty(task))return [];
    if(task.partyRule==='raid10'&&raidCapacity(task)===25)return players.length<=25?[]:null;
    // Small daily tails join a world party; only 3–4 players use companions.
    if(task.partyRule==='daily5'&&players.length>=1&&players.length<=2)return [];
    const counts={tank:0,heal:0,dps:0};for(const r of players){const d=Catalog.profile(r).duty;if(d in counts)counts[d]++;}
    if(task.tankMode==='player'&&counts.tank<(task.tank||0))return null;
    if(task.tankMode==='companion')counts.tank=0;
    const need=task.partyRule==='raid10'&&!task.fillCompanionSlots?['tank','heal','dps'].reduce((n,d)=>n+Math.max(0,(task[d]||0)-counts[d]),0):totalSlots-players.length;if(need<0||need>players.length*(task.companionLimit??3)||need+players.length>totalSlots)return null;
    const meets=c=>c.tank>=(task.tank||0)&&c.heal>=(task.heal||0)&&c.dps>=(task.dps||0);
    if(!need)return meets(counts)?[]:null;
    if(task.allowCompanions===false)return null;
    const options=[];for(const owner of players)for(const c of Catalog.owned(owner))for(const d of c.duties)if(['tank','heal','dps'].includes(d)&&!(task.tankMode==='player'&&d==='tank'))options.push({companionId:c.id,name:c.name,ownerRoleId:owner.id,ownerName:owner.name,duty:d,range:c.range});
    const scarcity=d=>Math.max(0,(task[d]||0)-counts[d]);options.sort((a,b)=>scarcity(b.duty)-scarcity(a.duty)||Number(a.duty!=='dps')-Number(b.duty!=='dps')||a.name.localeCompare(b.name));
    let solution=null,visits=0;
    function search(index,selected,used,perOwner,c){
      if(++visits>20000||solution)return;
      if(selected.length===need){if(meets(c))solution=selected;return;}
      if(options.length-index<need-selected.length)return;
      for(let i=index;i<options.length&&!solution;i++){const a=options[i];if(used.has(a.companionId)||(perOwner[a.ownerRoleId]||0)>=(task.companionLimit??3))continue;search(i+1,[...selected,a],new Set([...used,a.companionId]),{...perOwner,[a.ownerRoleId]:(perOwner[a.ownerRoleId]||0)+1},{...c,[a.duty]:c[a.duty]+1});}
    }
    search(0,[],new Set(),{},counts);return solution;
  }
  function validateParty(task,players,companions,capacity=Infinity){
    const t=withPartyRule(task),total=t.partyRule==='daily5'?5:t.partyRule==='raid10'?10:t.teamSize;
    if(players.length>Math.min(capacity,t.maxParallel))throw new Error('玩家数量超过并行账号上限');
    if(new Set(players.map(r=>r.accountId)).size!==players.length)throw new Error('同队包含同账号角色');
    if(new Set(players.map(r=>r.id)).size!==players.length)throw new Error('同队玩家角色重复');
    if(players.some(r=>!r.server)||new Set(players.map(r=>r.server)).size!==1)throw new Error('队伍区服缺失或不兼容');
    if(players.some(r=>r.creationStatus==='planned'||t.levelCap&&r.level!==t.levelCap||r.enabled===false||(r.level??0)<t.minLevel||(r.score??0)<t.minScore))throw new Error('成员资格失效');
    if(externalParty(t)){if(!players.length||players.length>(t.partyRule==='daily5'?5:raidCapacity(t)))throw new Error('自有角色人数超出团队容量');if(companions.length)throw new Error('外部团队不安排自有侠客');return true;}
    if(t.partyRule==='raid10'&&raidCapacity(t)===25){
      if(!players.length||players.length!==t.raidPlayerSeats||players.length>25)throw new Error('25 人本自有角色人数与队伍配置不一致');
      if(companions.length)throw new Error('25 人本不使用十人本侠客补位规则');
      for(const d of ['tank','heal'])if(players.filter(r=>Catalog.profile(r).duty===d).length<(t[d]||0))throw new Error('自有角色缺少必需职责 '+d);
      return true;
    }
    if(t.partyRule==='daily5'&&players.length<=2){
      if(!players.length)throw new Error('大战批次至少需要一个角色');
      if(companions.length)throw new Error('1–2 角色大战批次须世界组队，不补充侠客');
      return true;
    }
    if(t.partyRule==='raid10'&&(t.raidPlayerSeats==='auto'?![7,8].includes(players.length):players.length!==t.raidPlayerSeats))throw new Error('10 人本玩家人数与该队配置不一致');
    if(players.length+companions.length>total||(t.partyRule==='daily5'||t.partyRule==='raid10'&&t.fillCompanionSlots)&&players.length+companions.length!==total)throw new Error('玩家与侠客数量不符合队伍总容量');
    if(companions.length&&t.allowCompanions===false)throw new Error('当前任务不允许侠客助战');
    if(new Set(companions.map(c=>c.companionId)).size!==companions.length)throw new Error('同队不能重复召请同名侠客');
    const ownerCount={};for(const c of companions){const owner=players.find(r=>r.id===c.ownerRoleId);if(!owner||!Catalog.owned(owner).some(x=>x.id===c.companionId&&x.duties.includes(c.duty)))throw new Error('侠客归属、拥有状态或职责已变化');ownerCount[owner.id]=(ownerCount[owner.id]||0)+1;if(ownerCount[owner.id]>(t.companionLimit??3))throw new Error('超过单角色召请上限');}
    const duties=[...players.map(r=>Catalog.profile(r).duty),...companions.map(c=>c.duty)];for(const d of ['tank','heal','dps'])if(duties.filter(x=>x===d).length<(t[d]||0))throw new Error('缺少必需职责 '+d);
    if(t.tankMode==='player'&&(players.filter(r=>Catalog.profile(r).duty==='tank').length<(t.tank||0)||companions.some(c=>c.duty==='tank')))throw new Error('该队要求使用玩家 T');
    if(t.tankMode==='companion'&&companions.filter(c=>c.duty==='tank').length<(t.tank||0))throw new Error('该队要求使用侠客 T');
    return true;
  }
  function gongzhanAllocationPolicy(batches,pool=batches.flat()){
    const teams=batches.filter(b=>b.length).length,count=pool.filter(r=>raidGongzhanStatus([r]).covered).length;
    return {teams,count,sufficient:teams>0&&count>=teams,maxPerTeam:teams>0&&count<teams?1:Infinity};
  }
  // Called for new allocations and roster edits, never retroactively on history.
  function validateDailyGongzhan(task,players,batches=[players]){
    if(externalParty(task))return true;
    const max=task.gongzhanMaxPerTeam??gongzhanAllocationPolicy(batches).maxPerTeam;
    if(raidGongzhanStatus(players).count>max)throw new Error('共战不足以覆盖所有队伍时，每队最多安排一名共战江湖角色，请分散到其他队伍');
    return true;
  }
  function validateGongzhanBatches(task,batches){
    if(externalParty(task))return true;
    const policy=gongzhanAllocationPolicy(batches);for(const players of batches)validateDailyGongzhan({...task,gongzhanMaxPerTeam:policy.maxPerTeam},players,batches);
    if(policy.sufficient&&batches.some(b=>b.length&&!raidGongzhanStatus(b).covered))throw new Error('共战角色足够，请先为每个队伍至少安排一名共战江湖角色');
    return true;
  }
  function spreadGongzhanParties(input,rebuild,locked=[],allowResize=false){
    let parties=input.map(p=>({...p,players:[...p.players]}));
    for(let pass=0;pass<parties.length;pass++){
      let changed=false;
      for(let i=0;i<parties.length&&!changed;i++)if(raidGongzhanStatus(parties[i].players).count>1)for(let j=0;j<parties.length&&!changed;j++)if(!raidGongzhanStatus(parties[j].players).covered){
        for(let a=0;a<parties[i].players.length&&!changed;a++)if(raidGongzhanStatus([parties[i].players[a]]).covered)for(let b=0;b<parties[j].players.length&&!changed;b++){
          const next=parties.map(p=>({...p,players:[...p.players]}));[next[i].players[a],next[j].players[b]]=[next[j].players[b],next[i].players[a]];
          if(!locked.every(id=>next[0].players.some(r=>r.id===id)))continue;
          if([i,j].some(k=>new Set(next[k].players.map(r=>r.accountId)).size!==next[k].players.length))continue;
          const left=rebuild(next[i]),right=rebuild(next[j]);if(!left||!right)continue;next[i]=left;next[j]=right;parties=next;changed=true;
        }
      }
      if(!changed&&allowResize)for(let i=0;i<parties.length&&!changed;i++)if(raidGongzhanStatus(parties[i].players).count>1)for(let j=0;j<parties.length&&!changed;j++)if(!raidGongzhanStatus(parties[j].players).covered)for(const role of parties[i].players)if(raidGongzhanStatus([role]).covered&&!parties[j].players.some(r=>r.accountId===role.accountId)){
        const next=parties.map(p=>({...p,players:[...p.players]}));next[i].players=next[i].players.filter(r=>r.id!==role.id);next[j].players.push(role);if(!locked.every(id=>next[0].players.some(r=>r.id===id)))continue;const left=rebuild(next[i]),right=rebuild(next[j]);if(left&&right){next[i]=left;next[j]=right;parties=next;changed=true;break;}
      }
      if(!changed)break;
    }return parties;
  }
  function batchTransition(previous,players){
    const before=new Map(previous.map(r=>[r.accountId,r])),after=new Map(players.map(r=>[r.accountId,r]));
    return {login:players.filter(r=>!before.has(r.accountId)),logout:previous.filter(r=>!after.has(r.accountId)),
      switchRole:players.filter(r=>before.has(r.accountId)&&before.get(r.accountId).id!==r.id).map(r=>({from:before.get(r.accountId),to:r})),
      stay:players.filter(r=>before.get(r.accountId)?.id===r.id)};
  }
  function batchSwitchCost(batches){
    let logins=0,switches=0;for(let i=0;i<batches.length;i++){const change=batchTransition(batches[i-1]||[],batches[i]);logins+=change.login.length;switches+=change.switchRole.length;}
    return {logins,switches};
  }
  // Exact minimum transition order for up to 12 batches. Keep the size at every
  // position and first-batch locks; named teams opt out of reordering entirely.
  function minimumSwitchOrder(parties,locked=[],weight=1){
    const n=parties.length;if(n<2||n>12)return parties;
    const edge=(before,after)=>{const c=batchTransition(before,after),login=c.login.length;return (login+c.switchRole.length)*weight+login;};
    const size=1<<n,cost=new Float64Array(size*n).fill(Infinity),prev=new Int16Array(size*n).fill(-1),counts=new Uint8Array(size);
    for(let mask=1;mask<size;mask++)counts[mask]=counts[mask>>1]+(mask&1);
    for(let i=0;i<n;i++)if(parties[i].players.length===parties[0].players.length&&locked.every(id=>parties[i].players.some(r=>r.id===id)))cost[(1<<i)*n+i]=edge([],parties[i].players);
    const edges=parties.map(a=>parties.map(b=>edge(a.players,b.players)));
    for(let mask=1;mask<size;mask++){
      const at=counts[mask];if(at===n)continue;
      for(let last=0;last<n;last++){const value=cost[mask*n+last];if(!Number.isFinite(value))continue;
        for(let next=0;next<n;next++)if(!(mask&(1<<next))&&parties[next].players.length===parties[at].players.length){const key=(mask|(1<<next))*n+next,valueNext=value+edges[last][next];if(valueNext<cost[key]){cost[key]=valueNext;prev[key]=last;}}
      }
    }
    let mask=size-1,last=0;for(let i=1;i<n;i++)if(cost[mask*n+i]<cost[mask*n+last])last=i;
    if(!Number.isFinite(cost[mask*n+last]))return parties;
    const result=[];while(mask){result.push(parties[last]);const previous=prev[mask*n+last];mask^=1<<last;last=previous;}
    return result.reverse();
  }
  // Improve an already feasible allocation without changing coverage, batch sizes or quotas.
  // Minimize total login/character transitions, then prefer character selection to re-login.
  // Allocation search is bounded for large pools; small fixed-batch orders are exact.
  function optimizeBatchSwitching(input,{rebuild=p=>p,reorder=true,locked=[]}={}){
    let parties=input.map(p=>({...p,players:[...p.players]}));if(parties.length<2)return parties;
    const weight=parties.reduce((n,p)=>n+p.players.length,0)+1;
    const score=ps=>{const c=batchSwitchCost(ps.map(p=>p.players));return (c.logins+c.switches)*weight+c.logins;};
    if(reorder)parties=minimumSwitchOrder(parties,locked,weight);
    let current=score(parties),attempts=0;
    const players=parties.flatMap(p=>p.players),accounts=new Set(players.map(r=>r.accountId)).size;
    const lower=new Set(players.map(r=>r.id)).size*weight+accounts;
    for(let pass=0;pass<8&&attempts<6000&&current>lower;pass++){
      let best=null,bestScore=current;
      const consider=(candidate,changed)=>{
        if(++attempts>6000)return;const cost=score(candidate);if(cost>=bestScore||candidate.filter(p=>raidGongzhanStatus(p.players).covered).length<parties.filter(p=>raidGongzhanStatus(p.players).covered).length)return;
        if(!locked.every(id=>candidate[0].players.some(r=>r.id===id)))return;
        for(const i of changed){const players=candidate[i].players;if(new Set(players.map(r=>r.accountId)).size!==players.length)return;const valid=rebuild(candidate[i]);if(!valid)return;candidate[i]=valid;}
        best=candidate;bestScore=cost;
      };
      for(let i=0;i<parties.length&&attempts<6000;i++)for(let j=i+1;j<parties.length&&attempts<6000;j++){
        // Equal-size batches retain full-party-first ordering. Named raid teams retain their positions.
        if(reorder&&parties[i].players.length===parties[j].players.length){const next=[...parties];[next[i],next[j]]=[next[j],next[i]];consider(next,[]);}
        for(let a=0;a<parties[i].players.length&&attempts<6000;a++)for(let b=0;b<parties[j].players.length&&attempts<6000;b++){
          const next=[...parties],left=[...parties[i].players],right=[...parties[j].players];[left[a],right[b]]=[right[b],left[a]];
          next[i]={...parties[i],players:left};next[j]={...parties[j],players:right};consider(next,[i,j]);
        }
      }
      if(!best)break;parties=best;current=bestScore;
    }
    if(reorder)parties=minimumSwitchOrder(parties,locked,weight);
    // List retained accounts in the same relative order to make each transition easy to scan.
    for(let i=1;i<parties.length;i++){const order=new Map(parties[i-1].players.map((r,n)=>[r.accountId,n]));parties[i].players.sort((a,b)=>(order.get(a.accountId)??Infinity)-(order.get(b.accountId)??Infinity));}
    return parties;
  }
  function partyStats(players){
    const known=players.filter(r=>Number.isFinite(r.score)&&r.score>0),profiles=players.map(r=>Catalog.profile(r)),dps=profiles.filter(p=>p.duty==='dps');
    return {averageScore:known.length?known.reduce((n,r)=>n+r.score,0)/known.length:null,knownScores:known.length,unknownScores:players.length-known.length,melee:dps.filter(p=>p.range==='melee').length,ranged:dps.filter(p=>p.range==='ranged').length,unknownRange:dps.filter(p=>!['melee','ranged'].includes(p.range)).length};
  }
  function dailyPartySynergy(players,weights=new Map()){
    if(Catalog.teamBuffSeason!==LEVEL_SEASON)return {score:0,effects:[],formation:null,season:Catalog.teamBuffSeason,checkedAt:Catalog.teamBuffCheckedAt,unknown:players.length};
    const available=players.filter(r=>r.enabled!==false&&r.creationStatus!=='planned'&&Catalog.profile(r).verified),dps=available.filter(r=>Catalog.profile(r).duty==='dps'),families=new Map(),effects=[];
    const fits=(r,type)=>Catalog.damageType(r)!=='unknown'&&(type==='all'||Catalog.damageType(r)===type);
    for(const buff of Catalog.teamBuffCatalog){
      const providers=available.filter(r=>buff.stances.includes(r.stance));if(!providers.length)continue;
      // Conditional talents are potential only. Missing build/range/uptime data must
      // never become a claimed DPS percentage or a hard feasibility requirement.
      const recipients=dps.filter(r=>fits(r,buff.damage)&&providers.some(p=>p.id!==r.id));
      if(!recipients.length)continue;
      const points=buff.condition ? 0.25 : 1;
      for(const r of recipients){const key=buff.family+'|'+r.id;families.set(key,Math.max(families.get(key)||0,points*(weights.get(r.id)??1)));}
      effects.push({...buff,providerIds:providers.map(r=>r.id),recipientIds:recipients.map(r=>r.id),potential:!!buff.condition});
    }
    // Exactly one formation per party; fifth/sixth-layer self benefits are excluded.
    let formation=null,formationScore=0;
    for(const r of available){const entry=Catalog.dailyFormations.find(x=>x.stance===r.stance);if(!entry)continue;const recipients=dps.filter(x=>x.id!==r.id&&fits(x,entry.damage)),score=recipients.reduce((n,x)=>n+(weights.get(x.id)??1),0);
      if(score>formationScore){formationScore=score;formation={...entry,providerId:r.id,recipientIds:recipients.map(x=>x.id)};}
    }
    return {score:[...families.values()].reduce((a,b)=>a+b,0)+formationScore,effects,formation,season:Catalog.teamBuffSeason,checkedAt:Catalog.teamBuffCheckedAt,unknown:dps.filter(r=>Catalog.damageType(r)==='unknown').length};
  }
  const dailyBatchRules=[
    {id:'accountReuse',name:'账号连续使用',description:'始终先减少登录与换角总次数，再减少重新登录；其他规则不增加切换'},
    {id:'synergy',name:'门派增益与 DPS 协同',description:'匹配可核实增益、阵法与输出角色，奇穴潜力低权重参考'},
    {id:'tankSpread',name:'T 分散',description:'尽量每队一名玩家 T，减少多 T 集中'},
    {id:'gearBalance',name:'装分均衡',description:'分散装分待补角色，再均衡各队平均装分'},
    {id:'rangeBalance',name:'远近战均衡',description:'按候选 DPS 的远近比例分配，不作硬性限制'}
  ];
  function validateDailyDualTeams(value){if(value!==undefined&&typeof value!=='boolean')throw new Error('大战双队模式必须为开启或关闭');}
  // Keep five-seat parties intact; only independent accounts may run together.
  function dailyExecutionWaves(t,batches,c){
    const dual=t.partyRule==='daily5'&&!externalParty(t)&&(t.dailyDualTeams??c.dailyDualTeams)===true&&c.concurrency>=10;
    const pending=batches.map((_,i)=>i),waves=[];
    while(pending.length){const first=pending.shift(),wave=[first];
      if(dual){const accounts=new Set(batches[first].map(r=>r.accountId));const partner=pending.findIndex(i=>batches[first].length+batches[i].length<=10&&batches[i].every(r=>!accounts.has(r.accountId)));
        if(partner>=0)wave.push(pending.splice(partner,1)[0]);
      }waves.push(wave);
    }return waves;
  }
  function dailyBatchPriorities(value){const ids=dailyBatchRules.map(r=>r.id);return [...new Set([...(Array.isArray(value)?value.filter(id=>ids.includes(id)):[]),...ids])];}
  function validateDailyBatchPriorities(value){if(value!==undefined&&(!Array.isArray(value)||value.length!==dailyBatchRules.length||new Set(value).size!==value.length||value.some(id=>!dailyBatchRules.some(r=>r.id===id))))throw new Error('大战分批优先级必须包含全部规则且不能重复');}

  function balanceDailyParties(input,rebuild,locked=[],priorities,reorder=true){
    if(input.length<2)return input;
    let parties=input;
    const groups=new Map();for(const r of input.flatMap(p=>p.players)){const key=r.server;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
    const targets=new Map([...groups].map(([key,players])=>[key,{...partyStats(players),size:players.length}]));
    const all=input.flatMap(p=>p.players),basis=raidPowerBasis(all),peak=Math.max(1,...all.map(r=>roleOutputPower(r,basis))),weights=new Map(all.map(r=>[r.id,1+roleOutputPower(r,basis)/peak])),synergyCache=new Map();
    const synergy=players=>{const key=JSON.stringify(players.map(r=>r.id).sort());if(!synergyCache.has(key))synergyCache.set(key,dailyPartySynergy(players,weights).score);return synergyCache.get(key);};
    const score=ps=>{const tanks=ps.map(p=>p.players.filter(r=>Catalog.profile(r).duty==='tank').length),tankOverflow=tanks.reduce((n,v)=>n+Math.max(0,v-1),0),tankVariance=tanks.reduce((n,v)=>n+v*v,0);let range=0,unknown=0,gear=0;for(const p of ps){const a=partyStats(p.players),t=targets.get(p.players[0]?.server),dps=a.melee+a.ranged,total=t.melee+t.ranged;if(total)range+=(a.melee-dps*t.melee/total)**2;unknown+=(a.unknownScores-p.players.length*t.unknownScores/t.size)**2;if(a.averageScore!==null&&t.averageScore)gear+=((a.averageScore-t.averageScore)/t.averageScore)**2;}const switching=batchSwitchCost(ps.map(p=>p.players));const values={accountReuse:[switching.logins,switching.switches],synergy:[-ps.reduce((n,p)=>n+synergy(p.players),0)],tankSpread:[tankOverflow,tankVariance],gearBalance:[unknown,gear],rangeBalance:[range]};return [switching.logins+switching.switches,switching.logins,...dailyBatchPriorities(priorities).filter(id=>id!=='accountReuse').flatMap(id=>values[id])];};
    const better=(a,b)=>{for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>1e-10)return a[i]<b[i];}return false;};
    let current=score(parties),attempts=0;
    for(let pass=0;pass<12&&attempts<20000;pass++){
      let best=null,bestScore=current;
      for(let i=0;i<parties.length&&attempts<20000;i++)for(let j=i+1;j<parties.length&&attempts<20000;j++){
        if(parties[i].players[0]?.server!==parties[j].players[0]?.server)continue;
        if(reorder&&parties[i].players.length===parties[j].players.length){
          const next=[...parties];[next[i],next[j]]=[next[j],next[i]];const candidate=score(next);
          if(locked.every(id=>next[0].players.some(r=>r.id===id))&&better(candidate,bestScore)){best=next;bestScore=candidate;}
        }
        for(let a=0;a<parties[i].players.length&&attempts<20000;a++)for(let b=0;b<parties[j].players.length&&attempts<20000;b++){
          const from=parties[i].players[a],to=parties[j].players[b];const fromDuty=Catalog.profile(from).duty,toDuty=Catalog.profile(to).duty;if(fromDuty!==toDuty&&fromDuty!=='tank'&&toDuty!=='tank')continue;attempts++;
          const next=[...parties],left=[...parties[i].players],right=[...parties[j].players];[left[a],right[b]]=[right[b],left[a]];
          if(new Set(left.map(r=>r.accountId)).size!==left.length||new Set(right.map(r=>r.accountId)).size!==right.length)continue;
          next[i]={...parties[i],players:left};next[j]={...parties[j],players:right};
          if(!locked.every(id=>next[0].players.some(r=>r.id===id)))continue;
          const candidate=score(next);if(!better(candidate,bestScore)||next.filter(p=>raidGongzhanStatus(p.players).covered).length<parties.filter(p=>raidGongzhanStatus(p.players).covered).length)continue;
          const first=rebuild(next[i]),second=rebuild(next[j]);if(!first||!second)continue;next[i]=first;next[j]=second;best=next;bestScore=candidate;
        }
      }
      if(!best)break;parties=best;current=bestScore;
    }
    return parties;
  }
  const raidModes=['output','balanced','mentor','external'];
  function externalParty(t){return (t?.participationMode||t?.raidMode)==='external'&&(!t?.partyRule||['daily5','raid10'].includes(t.partyRule));}
  function raidGongzhanStatus(players){const count=players.filter(r=>r?.gongzhanBuff===true&&r.enabled!==false&&r.creationStatus!=='planned').length;return {count,covered:count>0,extraEquipmentPerBoss:count>0?1:0};}
  function raidGongzhanWarnings(batches){return batches.flatMap((players,i)=>raidGongzhanStatus(players).covered?[]:['第 '+(i+1)+' 队缺少共战江湖：当前资格、CD、账号、职责或固定成员限制下，未能配置有效共战角色。']);}
  function raidPowerBasis(roles){
    const median=values=>{values.sort((a,b)=>a-b);const n=values.length;return n?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:1;};
    return {scoreMedian:median(roles.filter(r=>r.score>0&&Number.isFinite(r.score)).map(r=>r.score)),dpsMedian:median(roles.filter(r=>Catalog.profile(r).duty==='dps'&&r.referenceDps>0&&Number.isFinite(r.referenceDps)).map(r=>r.referenceDps))};
  }
  function roleOutputPower(role,basis){
    if(Catalog.profile(role).duty!=='dps')return 0;
    const gear=Number.isFinite(role.score)&&role.score>0?role.score/basis.scoreMedian:0;
    return Number.isFinite(role.referenceDps)&&role.referenceDps>=0?100*(.8*role.referenceDps/basis.dpsMedian+.2*gear):50*gear;
  }
  function raidPartyStats(players,basis=raidPowerBasis(players)){
    const dps=players.filter(r=>Catalog.profile(r).duty==='dps'),known=dps.filter(r=>Number.isFinite(r.referenceDps)&&r.referenceDps>=0);
    return {outputIndex:dps.reduce((n,r)=>n+roleOutputPower(r,basis),0),referenceDps:known.reduce((n,r)=>n+r.referenceDps,0),knownDps:known.length,missingDps:dps.length-known.length,unknownOutput:dps.filter(r=>!Number.isFinite(r.referenceDps)&&!(r.score>0)).length,gongzhan:raidGongzhanStatus(players).count};
  }
  function optimizeRaidMode(task,input,roles,capacity,locked=[]){
    const mode=task.raidMode;if(!['output','balanced','mentor'].includes(mode)||!input.length)return input;
    const basis=raidPowerBasis(roles),dps=roles.filter(r=>Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>0).sort((a,b)=>roleOutputPower(b,basis)-roleOutputPower(a,basis)),gear=roles.filter(r=>Number.isFinite(r.score)&&r.score>0).map(r=>r.score).sort((a,b)=>a-b);
    const strongThreshold=dps.length?roleOutputPower(dps[Math.max(0,Math.ceil(dps.length/3)-1)],basis):Infinity,lowThreshold=gear.length?gear[Math.max(0,Math.ceil(gear.length/3)-1)]:-Infinity;
    const anchors=p=>p.players.some(r=>Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>=strongThreshold),novices=p=>p.players.filter(r=>Number.isFinite(r.score)&&r.score>0&&r.score<=lowThreshold&&!(Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>=strongThreshold)).length;
    const covered=ps=>ps.filter(p=>raidGongzhanStatus(p.players).covered).length;
    const objective=ps=>{
      const powers=ps.map(p=>raidPartyStats(p.players,basis).outputIndex),total=powers.reduce((n,x)=>n+x,0),mean=total/ps.length,variance=powers.reduce((n,x)=>n+(x-mean)**2,0),switching=batchSwitchCost(ps.map(p=>p.players));
      if(mode==='mentor')return [-covered(ps),switching.logins+switching.switches,switching.logins,-ps.filter(p=>anchors(p)&&novices(p)>0).length,-ps.reduce((n,p)=>n+(anchors(p)?novices(p):0),0),-ps.filter(anchors).length,-total,switching.logins,switching.switches];
      return [-covered(ps),switching.logins+switching.switches,switching.logins,-total,mode==='balanced'?variance:-variance];
    };
    const better=(a,b)=>{for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>1e-7)return a[i]<b[i];}return false;};
    const rebuild=p=>{try{validateDailyGongzhan(task,p.players);const t=partyTask(task,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig),companions=companionAssignments(t,p.players,10);if(!companions)return null;validateParty(t,p.players,companions,capacity);for(const other of task.routePartyTasks||[])validateParty(partyTask(other,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig),p.players,partyCompanions(partyTask(other,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig),p.players,companions),capacity);return {...p,companions,totalSlots:raidCapacity(task)===25?25:p.players.length+companions.length};}catch{return null;}};
    let parties=input,current=objective(input),attempts=0;
    for(let pass=0;pass<12&&attempts<16000;pass++){
      let best=null,bestScore=current;
      const consider=(next,changed)=>{if(++attempts>16000||!locked.every(id=>next[0].players.some(r=>r.id===id)))return;const value=objective(next);if(!better(value,bestScore))return;for(const i of changed){const p=rebuild(next[i]);if(!p)return;next[i]=p;}best=next;bestScore=value;};
      for(let i=0;i<parties.length&&attempts<16000;i++)for(let j=i+1;j<parties.length&&attempts<16000;j++)for(let a=0;a<parties[i].players.length&&attempts<16000;a++)for(let b=0;b<parties[j].players.length&&attempts<16000;b++){
        const crossDuty=Catalog.profile(parties[i].players[a]).duty!==Catalog.profile(parties[j].players[b]).duty;
        const next=[...parties],left=[...parties[i].players],right=[...parties[j].players];[left[a],right[b]]=[right[b],left[a]];next[i]={...parties[i],players:left};next[j]={...parties[j],players:right};if(!crossDuty||covered(next)>covered(parties))consider(next,[i,j]);
      }
      const used=new Set(parties.flatMap(p=>p.players.map(r=>r.id))),spare=roles.filter(r=>!used.has(r.id));
      for(let i=0;i<parties.length&&attempts<16000;i++)for(let a=0;a<parties[i].players.length&&attempts<16000;a++)for(const r of spare){if(attempts>=16000)break;const crossDuty=Catalog.profile(r).duty!==Catalog.profile(parties[i].players[a]).duty;const next=[...parties],players=[...parties[i].players];players[a]=r;next[i]={...parties[i],players};if(!crossDuty||covered(next)>covered(parties))consider(next,[i]);}
      if(!best)break;parties=best;current=bestScore;
    }
    parties=optimizeBatchSwitching(parties,{rebuild,reorder:!task.raidTeams?.length,locked});
    return parties.map(p=>({...p,powerStats:raidPartyStats(p.players,basis),strongDps:p.players.filter(r=>Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>=strongThreshold).map(r=>r.id),noviceIds:p.players.filter(r=>Number.isFinite(r.score)&&r.score>0&&r.score<=lowThreshold&&!(Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>=strongThreshold)).map(r=>r.id)}));
  }
  // Ten-player raids balance like daily five-player runs: school effects, ranged/melee
  // spread and output parity. Team count changes the emphasis; switching stays first.
  const raidBatchRules=[
    {id:'synergy',name:'门派增益与阵法',description:'把可核实增益、阵法与受益输出分散到各队'},
    {id:'outputBalance',name:'输出均衡',description:'按参考 DPS 与装分均衡各队输出参考指数'},
    {id:'rangeBalance',name:'远近战均衡',description:'按候选 DPS 的远近比例分配'},
    {id:'gearBalance',name:'装分均衡',description:'均衡各队平均装分与待补装分'}
  ];
  function balanceRaidParties(input,rebuild,locked=[]){
    if(input.length<2)return input;
    const base=input.map(p=>({...p,players:[...p.players]}));
    const all=base.flatMap(p=>p.players),basis=raidPowerBasis(all),peak=Math.max(1,...all.map(r=>roleOutputPower(r,basis)));
    const weights=new Map(all.map(r=>[r.id,1+roleOutputPower(r,basis)/peak])),synergyCache=new Map();
    const synergy=players=>{const key=JSON.stringify(players.map(r=>r.id).sort());if(!synergyCache.has(key))synergyCache.set(key,dailyPartySynergy(players,weights).score);return synergyCache.get(key);};
    const target=partyStats(all),targetScore=target.averageScore,teams=base.length;
    // Team count changes the emphasis: two teams favour output parity, three or more
    // favour spreading buffs and ranged/melee. Switching still dominates both.
    const weight=teams>=3?{synergy:2,output:35,range:80,gear:8}:{synergy:1.2,output:60,range:40,gear:8};
    const score=ps=>{
      const switching=batchSwitchCost(ps.map(p=>p.players));
      const powers=ps.map(p=>raidPartyStats(p.players,basis).outputIndex),mean=powers.reduce((n,x)=>n+x,0)/ps.length;
      const outputVar=powers.reduce((n,x)=>n+(x-mean)**2,0)/(ps.length*(mean*mean+1));
      const rows=ps.map(p=>partyStats(p.players)),totalDps=target.melee+target.ranged;
      const rangeDev=totalDps?rows.reduce((n,a)=>{const dps=a.melee+a.ranged,expected=dps*target.melee/totalDps;return n+(a.melee-expected)**2;},0)/(totalDps*totalDps+1):0;
      const synergyTotal=ps.reduce((n,p)=>n+synergy(p.players),0);
      const unknown=rows.reduce((n,a)=>n+a.unknownScores,0);
      const gearDev=targetScore?rows.reduce((n,a)=>n+(a.averageScore===null?0:((a.averageScore-targetScore)/targetScore)**2),0)/ps.length:0;
      const synergyNorm=synergyTotal/(ps.length*20+1);
      const balance=-synergyNorm*weight.synergy+outputVar*weight.output+rangeDev*weight.range+gearDev*weight.gear+unknown;
      return [switching.logins+switching.switches,switching.logins,balance];
    };
    const better=(a,b)=>{for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>1e-10)return a[i]<b[i];}return false;};
    let parties=base,current=score(parties),attempts=0;
    for(let pass=0;pass<10&&attempts<8000;pass++){
      let best=null,bestScore=current;
      for(let i=0;i<parties.length&&attempts<8000;i++)for(let j=i+1;j<parties.length&&attempts<8000;j++){
        if(parties[i].players[0]?.server!==parties[j].players[0]?.server)continue;
        for(let a=0;a<parties[i].players.length&&attempts<8000;a++)for(let b=0;b<parties[j].players.length&&attempts<8000;b++){
          const from=parties[i].players[a],to=parties[j].players[b];
          if(attempts<3)
          if(Catalog.profile(from).duty!==Catalog.profile(to).duty)continue;
          attempts++;
          const next=[...parties],left=[...parties[i].players],right=[...parties[j].players];[left[a],right[b]]=[right[b],left[a]];
          if(new Set(left.map(r=>r.accountId)).size!==left.length||new Set(right.map(r=>r.accountId)).size!==right.length)continue;
          next[i]={...parties[i],players:left};next[j]={...parties[j],players:right};
          if(!locked.every(id=>next[0].players.some(r=>r.id===id)))continue;
          const candidate=score(next);if(!better(candidate,bestScore))continue;
          if(next.filter(p=>raidGongzhanStatus(p.players).covered).length<parties.filter(p=>raidGongzhanStatus(p.players).covered).length)continue;
          const first=rebuild(next[i]),second=rebuild(next[j]);if(!first||!second)continue;
          next[i]=first;next[j]=second;best=next;bestScore=candidate;
        }
      }
      if(!best)break;parties=best;current=bestScore;
    }
    const dps=all.filter(r=>Catalog.profile(r).duty==='dps'),strongThreshold=dps.length?roleOutputPower(dps[Math.max(0,Math.ceil(dps.length/3)-1)],basis):Infinity;
    const gear=all.filter(r=>Number.isFinite(r.score)&&r.score>0).map(r=>r.score).sort((a,b)=>a-b),lowThreshold=gear.length?gear[Math.max(0,Math.ceil(gear.length/3)-1)]:-Infinity;
    return parties.map(p=>({...p,powerStats:raidPartyStats(p.players,basis),strongDps:p.players.filter(r=>Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>=strongThreshold).map(r=>r.id),noviceIds:p.players.filter(r=>Number.isFinite(r.score)&&r.score>0&&r.score<=lowThreshold&&!(Catalog.profile(r).duty==='dps'&&roleOutputPower(r,basis)>=strongThreshold)).map(r=>r.id)}));
  }
  // New candidate plans require full raids; legacy templates and saved plans keep their own rules.
  function planningTask(task){return task.partyRule==='raid10'&&!externalParty(task)?{...task,fillCompanionSlots:true}:task;}
  function savedPartyTask(task,plan){const snapshot=plan.taskSnapshots?.[task.id];if(task.partyRule==='daily5')task={...task,dailyDualTeams:snapshot?.dailyDualTeams??plan.rulesSnapshot?.dailyDualTeams??false};if(snapshot)task={...task,...Object.fromEntries(['dailyDualTeams','dailyBatchPriorities','raidMode','partyRule','difficulty','dungeonId','dungeonName','raidTeams','raidPlayerSeats','fillCompanionSlots','allowCompanions','preferRanged','runs','companionLimit','tank','heal'].filter(k=>snapshot[k]!==undefined).map(k=>[k,snapshot[k]])),...(snapshot.partyRule==='raid10'?{raidSize:raidCapacity(snapshot)}:{})};if(externalParty(plan.rulesSnapshot)||plan.teamConfigs?.length&&plan.teamConfigs.every(externalParty))task={...task,raidMode:'external'};return task.partyRule==='raid10'&&plan.rulesSnapshot?.fillCompanionSlots===true?planningTask(task):task;}
  function optimizeTaskBatches(task,batches,capacity,parties=[],locked=[]){
    if(externalParty(task)){
      const source=batches.map((players,i)=>({...parties[i],players,companions:[]}));
      const rebuild=p=>{try{validateParty(partyTask(task,p.teamConfig),p.players,[],capacity);for(const other of task.routePartyTasks||[])validateParty(partyTask(other,p.teamConfig),p.players,[],capacity);return p;}catch{return null;}};
      const optimized=optimizeBatchSwitching(source,{rebuild,reorder:!task.raidTeams?.length,locked});
      return {batches:optimized.map(p=>p.players),parties:optimized};
    }
    const policy=gongzhanAllocationPolicy(batches),cache=new Map(),hasParty=['daily5','raid10'].includes(task.partyRule);
    const rebuild=(p,relaxGongzhan=false)=>{
      if(!p.players.length||p.players.length>Math.min(capacity,task.maxParallel??Infinity))return null;
      if(!relaxGongzhan&&raidGongzhanStatus(p.players).count>(task.gongzhanMaxPerTeam??policy.maxPerTeam))return null;
      if(task.requireGongzhanPerTeam&&!raidGongzhanStatus(p.players).covered)return null;
      const key=JSON.stringify([relaxGongzhan,p.teamConfig||null,p.players.map(r=>r.id).sort()]);if(cache.has(key))return cache.get(key)?{...p,...cache.get(key)}:null;
      let result=null;
      try{
        if(hasParty){const q=partyTask(task,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig);validateDailyGongzhan(relaxGongzhan?{...q,gongzhanMaxPerTeam:Infinity}:q,p.players);const companions=companionAssignments(q,p.players,q.partyRule==='daily5'?5:10);if(companions===null)throw new Error('无可用侠客');validateParty(q,p.players,companions,capacity);for(const other of task.routePartyTasks||[])validateParty(partyTask(other,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig),p.players,partyCompanions(partyTask(other,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig),p.players,companions),capacity);result={companions,totalSlots:raidCapacity(task)===25?25:p.players.length+companions.length};}
        else if(task.type==='team'){
          if(new Set(p.players.map(r=>r.server)).size!==1||p.players.some(r=>!r.server))throw new Error('区服不兼容');
          for(const d of ['tank','heal'])if(p.players.filter(r=>Catalog.profile(r).duty===d).length<(task[d]||0))throw new Error('职责不足');result={};
        }else result={};
      }catch{}cache.set(key,result);return result?{...p,...result}:null;
    };
    const source=batches.map((players,i)=>{const p={...parties[i],players};if(!hasParty||parties[i])return p;const valid=rebuild(p);if(!valid)throw new Error('原批次不满足队伍条件');return valid;});
    const spread=spreadGongzhanParties(source,p=>rebuild(p,true),locked,!hasParty&&task.type!=='team');
    let optimized=task.partyRule==='daily5'?spread:optimizeBatchSwitching(spread,{rebuild,reorder:!task.raidTeams?.length,locked});
    if(task.partyRule==='daily5'){optimized=optimizeBatchSwitching(optimized,{rebuild,reorder:!task.raidTeams?.length,locked});optimized=balanceDailyParties(optimized,rebuild,locked,task.dailyBatchPriorities,!task.raidTeams?.length);}
    return {batches:optimized.map(p=>p.players),parties:hasParty?optimized.map((p,i)=>({...p,teamIndex:task.raidTeams?.length?p.teamIndex:i})):[]};
  }
  function raid25Candidates(task,roles,locked=[],capacity=Infinity){
    const t=withPartyRule(task),configs=t.raidTeams?.length?t.raidTeams:Array.from({length:t.runs},(_,i)=>({name:'团队 '+(i+1),playerSeats:t.raidPlayerSeats,tankMode:'auto'})),parties=[],reasons=[];let pool=[...roles];
    for(const [i,c]of configs.entries()){
      const q=partyTask(t,c),g=teamCandidates({...q,partyRule:'none',teamSize:c.playerSeats,runs:1},pool,i===0?locked:[],capacity),players=g.teams[0];
      if(!players){reasons.push('第 '+(i+1)+' 队未生成：请检查自有角色人数、账号、职责与区服');continue;}
      validateParty(q,players,[],capacity);parties.push({players,companions:[],totalSlots:25,capacity:25,externalSeats:25-players.length,teamConfig:c,teamIndex:i});const used=new Set(players.map(r=>r.id));pool=pool.filter(r=>!used.has(r.id));
    }
    const spread=optimizeTaskBatches(t,parties.map(p=>p.players),capacity,parties,locked).parties,optimized=optimizeRaidMode({...t,gongzhanMaxPerTeam:gongzhanAllocationPolicy(spread.map(p=>p.players)).maxPerTeam},spread,roles,capacity,locked);
    reasons.push(...raidGongzhanWarnings(optimized.map(p=>p.players)));
    return {teams:optimized.map(p=>p.players),parties:optimized,reasons,powerBasis:raidPowerBasis(roles),unassigned:roles.filter(r=>!optimized.some(p=>p.players.some(v=>v.id===r.id)))};
  }
  function partyCompanions(task,players,saved=[]){return raidCapacity(task)===25?[]:saved.length?saved:companionAssignments(task,players,task.partyRule==='daily5'?5:10);}
  function externalCandidates(task,roles,locked,capacity,coverAll){
    const t=withPartyRule(task),total=t.partyRule==='daily5'?5:raidCapacity(t),seats=number(t.externalPlayerSeats??1,'外部团队自有角色上限',{min:1,max:total,integer:true}),reasons=[];
    let parties=[],pool=[...new Map(roles.map(r=>[r.id,r])).values()].filter(r=>r.accountId&&r.server&&r.enabled!==false&&r.creationStatus!=='planned'&&(!t.levelCap||r.level===t.levelCap)&&(r.level??0)>=(t.minLevel||0)&&(r.score??0)>=(t.minScore||0));
    if(locked.length>Math.min(seats,capacity)||locked.some(id=>!pool.some(r=>r.id===id)))return {teams:[],parties:[],unassigned:roles,reasons:['首队锁定成员超过自有角色上限或不在可用范围']};
    while(pool.length&&(coverAll||parties.length<t.runs)){
      const required=parties.length?[]:locked,players=required.map(id=>pool.find(r=>r.id===id)),limit=Math.min(seats,capacity,t.maxParallel);
      if(!players.length)players.push(pool[0]);
      for(const r of pool)if(players.length<limit&&!players.includes(r)&&r.server===players[0].server&&!players.some(x=>x.accountId===r.accountId))players.push(r);
      const teamConfig={name:'团队 '+(parties.length+1),playerSeats:players.length,tankMode:'auto',participationMode:t.participationMode||t.raidMode};
      try{validateParty(partyTask(t,teamConfig),players,[],capacity);}catch(e){reasons.push(e.message);break;}
      parties.push({players,companions:[],totalSlots:total,capacity:total,externalSeats:total-players.length,teamConfig,teamIndex:parties.length});pool=pool.filter(r=>!players.includes(r));
    }
    if(!coverAll&&parties.length<t.runs)reasons.push('目标 '+t.runs+' 队，仅生成 '+parties.length+' 队；请检查可用角色、账号、区服与 CD。');
    reasons.push('仅记录自有角色参与；外部成员、职责和共战待游戏内确认，外部成员不计入收益、点卡或 CD。');
    parties=optimizeTaskBatches(t,parties.map(p=>p.players),capacity,parties,locked).parties;
    return {teams:parties.map(p=>p.players),parties,reasons,unassigned:roles.filter(r=>!parties.some(p=>p.players.includes(r)))};
  }
  function partyCandidates(task,roles,locked=[],capacity=Infinity,coverAll=task.partyRule==='daily5'){
    if(externalParty(task))return externalCandidates(task,roles,locked,capacity,coverAll);
    if(task.partyRule==='raid10'&&raidCapacity(task)===25)return raid25Candidates(task,roles,locked,capacity);
    const t=withPartyRule(task),total=t.partyRule==='daily5'?5:10,cap=Math.min(capacity,t.maxParallel),reasons=[],seen=new Set();
    const available=roles.filter(r=>{const okay=!seen.has(r.id)&&r.accountId&&r.server&&r.creationStatus!=='planned'&&(!t.levelCap||r.level===t.levelCap)&&r.enabled!==false&&(r.level??0)>=(t.minLevel||0)&&(r.score??0)>=(t.minScore||0);seen.add(r.id);if(!okay)reasons.push(r.name+'：账号 / 区服 / 等级 / 装备信息不足或资格不满足');return okay;});
    if(locked.some(id=>!available.some(r=>r.id===id)))return {teams:[],parties:[],unassigned:roles,reasons:['锁定成员不在可用候选范围']};
    if(t.raidMode!==undefined&&t.raidMode!=='legacy'&&!raidModes.includes(t.raidMode))throw new Error('副本组队模式无效');
    const modeBasis=raidPowerBasis(available),ranked=[...available].sort((a,b)=>roleOutputPower(b,modeBasis)-roleOutputPower(a,modeBasis)||(b.score||0)-(a.score||0)),priority=new Map(ranked.map((r,i)=>[r.id,i]));
    if(t.raidMode==='mentor'){const weak=available.filter(r=>r.score>0).sort((a,b)=>a.score-b.score),mixed=[];for(let i=0;i<Math.max(ranked.length,weak.length);i++)for(const r of [ranked[i],weak[i]])if(r&&!mixed.includes(r))mixed.push(r);mixed.forEach((r,i)=>priority.set(r.id,i));}
    const modePriority=(a,b)=>{if(coverAll||!['output','balanced','mentor'].includes(t.raidMode))return 0;const power=roleOutputPower(b,modeBasis)-roleOutputPower(a,modeBasis),gear=(b.score||0)-(a.score||0);if(!power&&!gear)return 0;return t.raidMode==='mentor'?priority.get(a.id)-priority.get(b.id):power||gear;};
    const configs=coverAll?[]:t.raidTeams?.length?t.raidTeams:Array.from({length:t.runs},(_,i)=>({name:'团队 '+(i+1),playerSeats:t.raidPlayerSeats,tankMode:t.tankMode||'auto'}));
    if(!coverAll&&!t.raidTeams?.length&&t.raidPlayerSeats==='auto'&&cap<7)return {teams:[],parties:[],unassigned:roles,reasons:['自动模式至少需要 7 个并行账号；当前上限 '+cap+'，请调整全局并行数或逐队人数。']};
    // Search the whole allocation, so a feasible first party cannot strand later parties.
    const gongzhanMode=true,buffTotal=raidGongzhanStatus(available).count;let requireGongzhan=!coverAll&&buffTotal>=configs.length,maxGongzhan=!coverAll&&buffTotal<configs.length?1:Infinity,gongzhanSearchLimited=false;
    const profiles=new Map(available.map(r=>[r.id,Catalog.profile(r)])),owned=new Map(available.map(r=>[r.id,Catalog.owned(r)])),cache=new Map(),failed=new Set();
    let visits=0,limited=false,best=[],solution=null;
    const visitLimit=!coverAll&&t.partyRule==='raid10'&&configs.length>=3?60000:300000;
    const tick=()=>{if(++visits>visitLimit){limited=true;return false;}return true;};
    const coverage=ps=>ps.reduce((n,p)=>n+p.players.length,0);
    function remember(path){if((coverAll?coverage(path)>coverage(best):path.length>best.length)||((coverAll?coverage(path)===coverage(best):path.length===best.length)&&coverage(path)>coverage(best)))best=[...path];}
    const sizesFor=q=>coverAll?Array.from({length:Math.min(5,cap)},(_,i)=>Math.min(5,cap)-i):q.raidPlayerSeats==='auto'?[8,7].filter(n=>n<=cap):[q.raidPlayerSeats].filter(n=>n<=cap);
    // Fast partition for three or more ten-player teams. The exact search can hit its
    // visit budget on large pools; this greedy seed is then refined by balanceRaidParties.
    function greedyTeams(){
      const groups=new Map();for(const r of available){if(!groups.has(r.server))groups.set(r.server,[]);groups.get(r.server).push(r);}
      let pool=[...available],teams=[];
      for(const [index,config] of configs.entries()){
        const q=partyTask(t,config?.playerSeats==='auto'?undefined:config);
        if(q.tankMode==='companion')return null;
        const size=config?.playerSeats==='auto'?(t.raidPlayerSeats==='auto'?8:t.raidPlayerSeats):(Number.isInteger(config?.playerSeats)?config.playerSeats:(t.raidPlayerSeats==='auto'?8:t.raidPlayerSeats));
        const counts={};for(const r of pool)counts[r.server]=(counts[r.server]||0)+1;
        const server=Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]?.[0];if(!server)return null;
        const chosen=[],accounts=new Set(),rangeCount={melee:0,ranged:0};
        const pick=(duty,preferRange)=>{
          const rows=pool.filter(r=>r.server===server&&!accounts.has(r.accountId)&&!chosen.includes(r)&&Catalog.profile(r).duty===duty);
          return rows.sort((a,b)=>Number(Catalog.profile(b).range===preferRange)-Number(Catalog.profile(a).range===preferRange)||(b.score||0)-(a.score||0)||a.id.localeCompare(b.id))[0];
        };
        const needTank=Math.max(0,q.tank||0),needHeal=Math.max(0,q.heal||0);
        for(let i=0;i<needTank;i++){const r=pick('tank');if(!r){if(q.tankMode==='player')return null;break;}chosen.push(r);accounts.add(r.accountId);}
        for(let i=0;i<needHeal;i++){const r=pick('heal');if(!r)break;chosen.push(r);accounts.add(r.accountId);}
        while(chosen.length<size){
          const prefer=rangeCount.melee<=rangeCount.ranged?'melee':'ranged',r=pick('dps',prefer)||pick('dps');
          if(!r)return null;chosen.push(r);accounts.add(r.accountId);const range=Catalog.profile(r).range;if(range in rangeCount)rangeCount[range]++;
        }
        if(index===0&&locked.some(id=>!chosen.some(r=>r.id===id)))return null;
        let companions;
        try{companions=companionAssignments(q,chosen,10);if(!companions)return null;validateParty(q,chosen,companions,capacity);}catch{return null;}
        teams.push({players:chosen,companions,totalSlots:10,capacity:10,teamConfig:config?{...config}:undefined,teamIndex:index,teamName:config?.name});
        const used=new Set(chosen.map(r=>r.id));pool=pool.filter(r=>!used.has(r.id));
      }
      return teams.length===configs.length?teams:null;
    }
    function* candidates(pool,q,required,config,index,previous=[],reserveBuffs=0){
      const poolBuffs=pool.filter(r=>raidGongzhanStatus([r]).covered).length;
      const worldTail=q.partyRule==='daily5'&&pool.length<=2;
      for(const duty of ['tank','heal','dps']){
        const potential=pool.reduce((n,r)=>n+Number(profiles.get(r.id).duty===duty)+(q.allowCompanions===false?0:Math.min(q.companionLimit??3,owned.get(r.id).filter(c=>c.duties.includes(duty)).length)),0);
        if(!worldTail&&potential<(q[duty]||0))return;
      }
      if(q.tankMode==='player'&&pool.filter(r=>profiles.get(r.id).duty==='tank').length<(q.tank||0))return;
      if(q.tankMode==='companion'&&(q.allowCompanions===false||!q.companionLimit||!pool.some(r=>owned.get(r.id).some(c=>c.duties.includes('tank')))))return;
      const frequencies={};for(const r of pool)frequencies[r.accountId]=(frequencies[r.accountId]||0)+1;
      const rank=r=>{const d=profiles.get(r.id).duty;return d==='heal'||d==='tank'&&q.tankMode!=='companion'?0:d==='dps'?1:2;};
      const previousAccounts=new Set(previous.map(r=>r.accountId));
      const ordered=[...pool].sort((a,b)=>Number(required.includes(b.id))-Number(required.includes(a.id))||(!coverAll&&t.raidMode&&t.raidMode!=='legacy'?rank(a)-rank(b):0)||modePriority(a,b)||Number(previousAccounts.has(b.accountId))-Number(previousAccounts.has(a.accountId))||rank(a)-rank(b)||
        (q.preferRanged?Number(profiles.get(b.id).range==='ranged')-Number(profiles.get(a.id).range==='ranged'):0)||
        frequencies[b.accountId]-frequencies[a.accountId]||a.id.localeCompare(b.id));
      for(const size of sizesFor(q)){
        if(size>pool.length||required.length>size)continue;
        // Do not split an infeasible larger party into many world-party batches.
        if(q.partyRule==='daily5'&&size<=2&&!worldTail)continue;
        if(q.tankMode==='companion'&&size+(q.tank||0)>total)continue;
        const preferred=Math.min(size,(q.tankMode==='companion'?0:q.tank||0)+(q.heal||0)),budgets=[preferred,...Array.from({length:preferred},(_,i)=>preferred-i-1),...Array.from({length:size-preferred},(_,i)=>preferred+i+1)];
        for(const supportBudget of budgets){
        function* build(from,players,accounts,server){
          if(!tick())return;
          if(raidGongzhanStatus(players).count>maxGongzhan)return;
          if(requireGongzhan){const count=raidGongzhanStatus(players).count;if(count>poolBuffs-reserveBuffs||!count&&!ordered.slice(from).some(r=>raidGongzhanStatus([r]).covered))return;}
          const support=players.filter(r=>['tank','heal'].includes(profiles.get(r.id).duty)).length;
          if(support>supportBudget||support+size-players.length<supportBudget)return;
          if(players.length===size){
            if(!required.every(id=>players.some(r=>r.id===id))||requireGongzhan&&!raidGongzhanStatus(players).covered)return;
            const key=[q.tankMode,q.raidPlayerSeats,q.tank,q.heal,q.allowCompanions,q.fillCompanionSlots,q.companionLimit,...players.map(r=>r.id).sort()].join('|');
            if(!cache.has(key))cache.set(key,companionAssignments(q,players,total));
            const companions=cache.get(key);if(companions&&(t.routePartyTasks||[]).every(other=>{try{validateParty(partyTask(other,config?.playerSeats==='auto'?undefined:config),players,partyCompanions(partyTask(other,config?.playerSeats==='auto'?undefined:config),players,companions),capacity);return true;}catch{return false;}}))yield {players,companions,totalSlots:players.length+companions.length,capacity:total,teamConfig:t.raidTeams?.length?config:undefined,teamName:config?.name,teamIndex:index};return;
          }
          if(ordered.length-from<size-players.length)return;
          for(let i=from;i<ordered.length&&!limited;i++){const r=ordered[i];if(accounts.has(r.accountId)||server&&r.server!==server)continue;yield* build(i+1,[...players,r],new Set([...accounts,r.accountId]),server||r.server);}
        }
        yield* build(0,[],new Set(),null);
        }
      }
    }
    function search(pool,path,left,index){
      if(!tick())return false;remember(path);
      if(coverAll?!pool.length:!left){solution=[...path];return true;}
      if(!left||!pool.length)return false;
      if(requireGongzhan&&pool.filter(r=>raidGongzhanStatus([r]).covered).length<left)return false;
      if(coverAll){
        if(pool.length>left*cap)return false;
        const accounts={},servers={};for(const r of pool){accounts[r.accountId]=(accounts[r.accountId]||0)+1;servers[r.server]=(servers[r.server]||0)+1;}
        if(Math.max(...Object.values(accounts))>left||Object.values(servers).reduce((n,count)=>n+Math.ceil(count/cap),0)>left)return false;
        for(const duty of ['tank','heal','dps']){
          const potential=pool.reduce((n,r)=>n+Number(profiles.get(r.id).duty===duty)+(t.allowCompanions===false?0:Math.min(t.companionLimit??3,owned.get(r.id).filter(c=>c.duties.includes(duty)).length)),0);
          if(potential<Math.max(0,left-(t.partyRule==='daily5'?1:0))*(t[duty]||0))return false;
        }
      }else{
        const minimum=configs.slice(index).reduce((n,c)=>n+(c.playerSeats==='auto'?7:c.playerSeats),0);
        if(pool.length<minimum)return false;
        const playerT=configs.slice(index).filter(c=>c.tankMode==='player').length*(t.tank||0);
        if(pool.filter(r=>profiles.get(r.id).duty==='tank').length<playerT)return false;
        for(const duty of ['tank','heal','dps']){
          const potential=pool.reduce((n,r)=>n+Number(profiles.get(r.id).duty===duty)+(t.allowCompanions===false?0:Math.min(t.companionLimit??3,owned.get(r.id).filter(c=>c.duties.includes(duty)).length)),0);
          if(potential<left*(t[duty]||0))return false;
        }
      }
      const key=[left,index,...pool.map(r=>r.id).sort()].join('|');if(failed.has(key))return false;
      const config=coverAll?undefined:configs[index],q=partyTask(t,config?.playerSeats==='auto'?undefined:config);
      let required=!path.length?[...locked]:[];
      if(coverAll&&!required.length){const freq={};for(const r of pool)freq[r.accountId]=(freq[r.accountId]||0)+1;const anchor=[...pool].sort((a,b)=>freq[b.accountId]-freq[a.accountId]||owned.get(a.id).length-owned.get(b.id).length||a.id.localeCompare(b.id))[0];required=[anchor.id];}
      for(const p of candidates(pool,q,required,config,index,path.at(-1)?.players,requireGongzhan?left-1:0)){
        const used=new Set(p.players.map(r=>r.id));
        if(search(pool.filter(r=>!used.has(r.id)),[...path,p],left-1,index+1))return true;
        if(limited)break;
      }
      failed.add(key);return false;
    }
    if(coverAll&&cap>0){const freq={};for(const r of available)freq[r.accountId]=(freq[r.accountId]||0)+1;const lower=Math.max(Math.ceil(available.length/cap),0,0,...Object.values(freq));for(let groups=lower;groups<=available.length&&!limited;groups++){requireGongzhan=buffTotal>=groups;maxGongzhan=buffTotal<groups?1:Infinity;failed.clear();if(search(available,[],groups,0))break;if(requireGongzhan&&!limited){requireGongzhan=false;failed.clear();best=[];if(search(available,[],groups,0))break;}}}
    else if(!coverAll){search(available,[],configs.length,0);if(requireGongzhan&&!solution){gongzhanSearchLimited=limited;requireGongzhan=false;visits=0;limited=false;failed.clear();best=[];search(available,[],configs.length,0);}}
    let parties=solution||best,searchLimited=limited,greedyUsed=false;
    // Keep useful partial output when full coverage is impossible or the search is bounded.
    if(!solution&&!coverAll&&t.partyRule==='raid10'&&raidCapacity(t)===10&&configs.length>=3){const greedy=greedyTeams();if(greedy){parties=greedy;greedyUsed=true;searchLimited=false;limited=false;}}
    if(!solution&&!parties.length){limited=false;visits=0;let pool=[...available],partial=[];for(let i=0;i<(coverAll?available.length:configs.length)&&pool.length&&!limited;i++){
      const config=coverAll?undefined:configs[i],q=partyTask(t,config?.playerSeats==='auto'?undefined:config),p=candidates(pool,q,i===0?locked:[],config,i,partial.at(-1)?.players).next().value;
      if(!p){if(coverAll)break;continue;}partial.push(p);const used=new Set(p.players.map(r=>r.id));pool=pool.filter(r=>!used.has(r.id));
    }if((coverAll?coverage(partial)>coverage(parties):partial.length>parties.length))parties=partial;
    }
    if(coverAll&&t.partyRule==='daily5'){
      if(!locked.length)parties.sort((a,b)=>b.players.length-a.players.length);
      parties.forEach((p,i)=>p.teamIndex=i);
    }
    parties=optimizeTaskBatches({...t,gongzhanMaxPerTeam:maxGongzhan,requireGongzhanPerTeam:gongzhanMode&&parties.length>0&&parties.every(p=>raidGongzhanStatus(p.players).covered)},parties.map(p=>p.players),capacity,parties,locked).parties;
    if(t.partyRule==='daily5'){const tanks=parties.map(p=>p.players.filter(r=>Catalog.profile(r).duty==='tank').length),totalT=tanks.reduce((a,b)=>a+b,0);if(tanks.some(n=>n>1))reasons.push(totalT>parties.length?'玩家 T '+totalT+' 名，超过 '+parties.length+' 支队伍，允许同队多 T。':'当前分配仍有多 T 队伍，请复核账号、区服、固定成员与侠客职责。');}
    if(!coverAll)parties=optimizeRaidMode({...t,gongzhanMaxPerTeam:maxGongzhan},parties,available,capacity,locked);
    if(t.partyRule==='raid10'&&raidCapacity(t)===10&&parties.length>1){
      const before=JSON.stringify(parties.map(p=>p.players.map(r=>r.id)));
      const rebuildBalance=p=>{try{
        const q=partyTask(t,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig);
        validateDailyGongzhan({...q,gongzhanMaxPerTeam:maxGongzhan},p.players);
        const companions=companionAssignments(q,p.players,10);if(!companions)return null;
        validateParty(q,p.players,companions,capacity);
        for(const other of t.routePartyTasks||[]){const oq=partyTask(other,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig);validateParty(oq,p.players,partyCompanions(oq,p.players,companions),capacity);}
        return {...p,companions};
      }catch{return null;}};
      parties=balanceRaidParties(parties,rebuildBalance,locked);
      if(JSON.stringify(parties.map(p=>p.players.map(r=>r.id)))!==before)reasons.push('已按门派增益、远近战与输出平衡 '+parties.length+' 支队伍；账号连续使用与首队锁定优先。');
    }
    for(const p of parties)validateParty(partyTask(t,p.teamConfig?.playerSeats==='auto'?undefined:p.teamConfig),p.players,p.companions,capacity);
    if(gongzhanMode){reasons.push(...raidGongzhanWarnings(parties.map(p=>p.players)));if(gongzhanSearchLimited&&parties.some(p=>!raidGongzhanStatus(p.players).covered))reasons.push('共战分配搜索达到上限，请复核缺少共战的队伍。');}
    const used=new Set(parties.flatMap(p=>p.players.map(r=>r.id))),unassigned=roles.filter(r=>!used.has(r.id));
    if(unassigned.some(r=>r.gongzhanBuff===true))reasons.push('部分共战角色未安排，请检查职责、账号与区服限制；共战充足时允许同队多人，不为多余共战增加队伍。');
    if(unassigned.length)reasons.push('未安排 '+unassigned.length+' 个角色：'+unassigned.map(r=>r.name).join('、')+'。请复核账号互斥、区服、职责、侠客归属与并行上限。');
    if(!solution&&coverAll)reasons.push('未找到覆盖全部角色的方案；可调整成员职责或侠客资料后重算。');
    if(greedyUsed)reasons.push('已用快速分队生成 '+parties.length+' 支队伍，再按门派增益、远近战与输出平衡。');
    else if(searchLimited||limited)reasons.push('搜索达到上限，当前建议未保证完整或最优；请调整逐队配置或缩小角色范围后重算。');
    if(!coverAll)for(const [i,c]of configs.entries())if(!parties.some(p=>p.teamIndex===i))reasons.push(c.name+' 未生成：需要 '+c.playerSeats+' 名玩家（'+({auto:'自动补 T',player:'玩家 T',companion:'侠客 T'}[c.tankMode]||'自动补 T')+'），请复核剩余 CD、召请者和并行上限 '+cap+'。');
    if(!solution&&!coverAll&&!greedyUsed){reasons.push('目标 '+configs.length+' 队，仅生成 '+parties.length+' 队。');if(t.fillCompanionSlots)reasons.push('每队必须由玩家与已拥有侠客补满 10 席；请检查侠客数量、同名互斥、召请上限和所需职责。');}
    if(t.partyRule==='raid10'&&t.raidMode&&t.raidMode!=='legacy'){if(available.some(r=>Catalog.profile(r).duty==='dps'&&!Number.isFinite(r.referenceDps)))reasons.push('部分角色缺少参考 DPS，输出指数使用装分参考；未推算真实 DPS，也不计侠客或共战增益。');if(t.raidMode==='mentor'&&parties.some(p=>!p.strongDps?.length||!p.noviceIds?.length))reasons.push('部分队伍无法同时安排强力 DPS 与已知低装分角色，请复核成员、账号和职责限制。');if(t.raidMode==='output'&&locked.length)reasons.push('首队固定成员保持在首队，在不增加登录与换角次数的前提下优先配置输出。');}
    return {teams:parties.map(p=>p.players),parties,unassigned,reasons,powerBasis:t.partyRule==='raid10'&&t.raidMode&&t.raidMode!=='legacy'?modeBasis:undefined};
  }
  function splitBatches(roles,capacity) {
    number(capacity,'并行容量',{min:1,integer:true});
    const groups=new Map();for(const r of roles){if(!r.accountId)throw new Error('角色 '+r.name+' 尚未分配账号');if(!groups.has(r.accountId))groups.set(r.accountId,[]);groups.get(r.accountId).push(r);}
    const batches=[];
    while([...groups.values()].some(v=>v.length)){
      const batch=[...groups.entries()].filter(([,v])=>v.length).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).slice(0,capacity).map(([,v])=>v.shift());batches.push(batch);
    }
    return optimizeTaskBatches({partyRule:'none',type:'role'},batches,capacity).batches;
  }
  function costs(gold,minutes,onlineMinutes,config,other=0,accountMinutes={}) {
    const rate=config.cardPrice*config.discount/config.cardMinutes,entries=Object.entries(accountMinutes),allocated=entries.reduce((n,[,m])=>n+m,0);
    const card=entries.length&&config.accountBillingRates?entries.reduce((n,[id,m])=>n+m*(config.accountBillingRates[id]??rate),0)+Math.max(0,onlineMinutes-allocated)*rate:onlineMinutes*rate;
    const gross=gold*config.goldPrice/config.goldUnit*config.saleRate,fee=gross*config.fee,cost=fee+card+other,net=gross-cost;
    const netGold=config.goldPrice>0?gold*config.saleRate*(1-config.fee)-(card+other)*config.goldUnit/config.goldPrice:null;return {gold,netGold,hourlyGold:minutes>0&&netGold!==null?netGold/(minutes/60):null,minutes,onlineMinutes,gross,fee,card,other,cost,net,hourly:minutes>0?net/(minutes/60):null,roi:cost>0?net/cost*100:null,timeNet:net-minutes/60*config.hourlyValue};
  }
  // A batch's direct rewards belong to its players; only that batch's shared pot is split.
  function batchRoleAllocation(t,batches,c){
    const allocations={},online={},accounts={},waveSizes=new Map(dailyExecutionWaves(t,batches,c).flatMap(wave=>{const n=wave.reduce((n,i)=>n+batches[i].length,0);return wave.map(i=>[i,n]);}));
    for(const [i,batch]of batches.entries()){
      if(!batch.length)continue;const n=batch.length,duration=t.minutes/t.efficiency,rewards=dungeonRewards(t,batch,c),base=t.components?.length?t.components.reduce((sum,x)=>sum+x.quantity*x.price,0):t.gold;
      const direct=rewards?rewards.direct:t.type!=='team'||t.rewardPerRole?base:0;
      const shared=rewards?rewards.shared:(t.type==='team'&&!t.rewardPerRole?base:0)+(t.sharedMode==='person'?n:n?1:0)*(t.shared||0);
      for(const r of batch){const a=allocations[r.id]??={gold:0,directGold:0,sharedGold:0,minutes:0,onlineMinutes:0,otherCost:0};
        a.directGold+=direct;a.sharedGold+=shared/n;a.gold+=direct+shared/n;a.minutes+=duration/waveSizes.get(i)+(i===0?t.prepare||0:0)/n;a.onlineMinutes+=duration+(t.onlineExtra||0);a.otherCost+=(i===0?t.otherCost||0:0)/n;
        online[r.id]=a.onlineMinutes;accounts[r.accountId]=(accounts[r.accountId]||0)+duration+(t.onlineExtra||0);
      }
    }return {roleAllocations:allocations,roleOnlineMinutes:online,accountMinutes:accounts};
  }
  function recordBatches(s,r){
    if(r.allocationBatches?.length)return r.allocationBatches.map(b=>[...b]);
    const p=planById(s,r.planId);if(p){const indices=r.planBatchIndices||p.batches.map((_,i)=>i),batches=indices.map(i=>p.batches[i]).filter(Boolean).map(b=>b.filter(id=>r.roleIds.includes(id))).filter(b=>b.length);if(batches.length===(r.batches||1)&&r.roleIds.every(id=>batches.some(b=>b.includes(id))))return batches;}
    if((r.batches||1)===1&&new Set(r.roleIds.map(id=>recordAccount(s,r,id))).size===r.roleIds.length)return [[...r.roleIds]];
    return null;
  }
  // Quantities are frozen when possible; legacy rows use the execution task and batch roster.
  function merchantUnits(s,r){
    if(r.merchantUnits)return r.merchantUnits;
    const p=planById(s,r.planId),task=r.allocationTask||p?.taskSnapshots?.[r.taskId]||s.tasks.find(t=>t.id===r.taskId),ids=recordBatches(s,r);
    if(!task||!ids||!['daily5','raid10'].includes(task.partyRule)||raidCapacity(task)===25||task.dungeonRewardMode==='manual')return null;
    const c={...dungeonRewardDefaults,...r.snapshot},raid=task.partyRule==='raid10',t=raidExecutionTask(task,r.completedBossCount),bosses=t.completedBossCount??t.bossCount??(raid?1:3),out={};
    for(const batch of ids){
      const buff=batch.some(id=>s.roles.find(x=>x.id===id)?.gongzhanBuff===true),pieces=bosses*((raid?c.raidBossEquipment:c.dailyBossEquipment)+(buff?c.gongzhanExtraEquipment:0));
      for(const id of batch){const u=out[id]??={dailyEquipmentGold:0,raidEquipmentGold:0,raidBoxEquipmentGold:0};u[raid?'raidEquipmentGold':'dailyEquipmentGold']+=pieces/batch.length;u.raidBoxEquipmentGold+=raid&&bosses>=raidClearBossCount(t)?c.raidClearBoxes+(t.raidWeekly?c.raidWeeklyBoxes:0):0;}
    }
    // A saved allocation preserves the original shared pot, including the buff at execution.
    if(r.allocationBasis)for(const id of Object.keys(out)){const a=r.allocationBasis[id],visits=ids.filter(b=>b.includes(id)),fixed=visits.reduce((n,b)=>n+bosses*(raid?c.raidBossGold:c.dailyBossGold)/b.length,0),price=raid?c.raidEquipmentGold:c.dailyEquipmentGold;if(a&&price>0)out[id][raid?'raidEquipmentGold':'dailyEquipmentGold']=Math.max(0,(a.sharedGold-fixed)/price);if(raid&&a&&c.raidBoxEquipmentGold>0)out[id].raidBoxEquipmentGold=a.directGold/c.raidBoxEquipmentGold;}
    return out;
  }
  function revalueMerchantRecord(s,r){
    if(r.financialEvent&&!r.incompleteMeasurement||!r.snapshot||r.incompleteMeasurement&&r.measurements?.gold==null)return r;
    const units=merchantUnits(s,r);if(!units)return r;
    const keys=['dailyEquipmentGold','raidEquipmentGold','raidBoxEquipmentGold'],old={...dungeonRewardDefaults,...r.snapshot},current={...old,...s.config},deltas={};let delta=0;
    for(const [id,u]of Object.entries(units)){deltas[id]=keys.reduce((n,k)=>n+(u[k]||0)*(current[k]-old[k]),0);delta+=deltas[id];}
    if(Math.abs(delta)<1e-9&&Object.values(deltas).every(n=>Math.abs(n)<1e-9))return r;
    const roleAllocations=r.roleAllocations&&Object.fromEntries(Object.entries(r.roleAllocations).map(([id,a])=>[id,{...a,gold:a.gold+(deltas[id]||0),...(a.directGold!==undefined?{directGold:a.directGold+(units[id]?.raidBoxEquipmentGold||0)*(current.raidBoxEquipmentGold-old.raidBoxEquipmentGold),sharedGold:a.sharedGold+(units[id]?.dailyEquipmentGold||0)*(current.dailyEquipmentGold-old.dailyEquipmentGold)+(units[id]?.raidEquipmentGold||0)*(current.raidEquipmentGold-old.raidEquipmentGold)}:{})}]));
    return {...r,gold:r.gold+delta,originalGold:r.originalGold??r.gold,merchantAdjustment:(r.merchantAdjustment||0)+delta,merchantUnits:units,snapshot:{...r.snapshot,...Object.fromEntries(keys.map(k=>[k,current[k]]))},...(roleAllocations?{roleAllocations}:{}),allocationBasis:r.allocationBasis&&Object.fromEntries(Object.entries(r.allocationBasis).map(([id,a])=>{const u=units[id]||{},direct=(u.raidBoxEquipmentGold||0)*(current.raidBoxEquipmentGold-old.raidBoxEquipmentGold),shared=(u.dailyEquipmentGold||0)*(current.dailyEquipmentGold-old.dailyEquipmentGold)+(u.raidEquipmentGold||0)*(current.raidEquipmentGold-old.raidEquipmentGold);return [id,{...a,directGold:a.directGold+direct,sharedGold:a.sharedGold+shared,gold:a.gold+direct+shared}];}))};
  }
  function calibrateMerchant(s,start,end,observed){
    dates(start,end);number(observed,'实际金币增长');let pieces=0,boxes=0,missing=0;
    for(const r of recordsInRange(s,start,end)){const units=merchantUnits(s,r);if(!units){const t=s.tasks.find(t=>t.id===r.taskId);if(t?.partyRule==='raid10'&&raidCapacity(t)===10)missing++;continue;}for(const u of Object.values(units)){pieces+=u.raidEquipmentGold;boxes+=u.raidBoxEquipmentGold;}}
    if(missing)throw new Error('有 '+missing+' 条副本记录缺少可还原的批次或自动收益规则');
    if(pieces+boxes<=0)throw new Error('所选期间没有可校准的十人副本装备或宝箱记录');
    const baseline=summary(s,start,end,{},'actual').gold,delta=(observed-baseline)/(pieces+boxes),equipment=(s.config.raidEquipmentGold??100)+delta,box=(s.config.raidBoxEquipmentGold??100)+delta;
    if(equipment<0||box<0)throw new Error('校准结果小于零，请核对日期、收支和实际增长');
    return {pieces,boxes,baseline,observed,equipment,box};
  }
  function allocatedRecord(s,r){
    r=revalueMerchantRecord(s,r);
    if(r._roleAccounting||r.unallocated||!r.roleIds?.length||['manual','manual-none'].includes(r.allocationMethod)||r.roleAllocations&&!['attendance','task'].includes(r.allocationMethod))return r;
    const p=planById(s,r.planId),task=r.allocationTask||p?.taskSnapshots?.[r.taskId]||s.tasks.find(t=>t.id===r.taskId),ids=recordBatches(s,r);
    if(!task||!ids||r.financialEvent&&!r.completionOnly&&!r.incompleteMeasurement&&!r.planId)return r;
    const batches=ids.map(b=>b.map(id=>({...s.roles.find(x=>x.id===id),id,accountId:recordAccount(s,r,id)}))),config=r.snapshot||s.config,rule={...historicalRewardTask(task,config),enabled:true,prepare:0,otherCost:0};
    const basis=r.allocationBasis?{roleAllocations:r.allocationBasis}:batchRoleAllocation(rule,batches,config);
    if(!r.allocationBasis&&r.merchantUnits){const c={...dungeonRewardDefaults,...config},raid=task.partyRule==='raid10',bosses=task.completedBossCount??task.bossCount??(raid?1:3);for(const [id,u]of Object.entries(r.merchantUnits)){const a=basis.roleAllocations[id];if(!a)continue;if(raid)a.directGold=u.raidBoxEquipmentGold*c.raidBoxEquipmentGold;const fixed=ids.filter(b=>b.includes(id)).reduce((n,b)=>n+bosses*(raid?c.raidBossGold:c.dailyBossGold)/b.length,0);a.sharedGold=u.dailyEquipmentGold*c.dailyEquipmentGold+u.raidEquipmentGold*c.raidEquipmentGold+fixed;a.gold=a.directGold+a.sharedGold;}}
    const roleIds=r.roleIds,totalGold=Object.values(basis.roleAllocations).reduce((n,a)=>n+a.gold,0),directTotal=Object.values(basis.roleAllocations).reduce((n,a)=>n+a.directGold,0),sharedTotal=Object.values(basis.roleAllocations).reduce((n,a)=>n+a.sharedGold,0),operationTotal=Object.values(basis.roleAllocations).reduce((n,a)=>n+a.minutes,0);
    const weights=Object.fromEntries(roleIds.map(id=>[id,ids.filter(b=>b.includes(id)).length])),totalWeight=Object.values(weights).reduce((n,x)=>n+x,0);
    const oldUniform=!!r.roleOnlineMinutes&&roleIds.every(id=>Math.abs(r.roleOnlineMinutes[id]-(r.onlineMinutes||0)*weights[id]/totalWeight)<1e-6);
    const manualTime=r.onlineAllocationMethod==='manual'||r.roleOnlineMinutes&&!oldUniform&&r.allocationMethod!=='task';
    // Only a complete, known batch timeline can replace the old mistaken per-batch total.
    const durationKnown=!r.incompleteMeasurement&&Number.isFinite(r.minutes),onlineTotal=manualTime?r.onlineMinutes:durationKnown?ids.reduce((n,b)=>n+b.length*r.minutes/ids.length,0):r.onlineMinutes;
    const onlineByRole={},accountMinutes={},roleAllocations={},roleBillableMinutes={},roleCoveredMinutes={};
    for(const id of roleIds){const a=basis.roleAllocations[id],weight=weights[id]/totalWeight,goldWeight=totalGold?a.gold/totalGold:weight,minutes=manualTime?(r.roleOnlineMinutes?.[id]??onlineTotal*weight):onlineTotal*weight,account=recordAccount(s,r,id);
      onlineByRole[id]=minutes;accountMinutes[account]=(accountMinutes[account]||0)+minutes;
      const directGold=directTotal?Math.min(r.gold||0,directTotal)*a.directGold/directTotal:0,sharedGold=Math.max(0,(r.gold||0)-directTotal)*(sharedTotal?a.sharedGold/sharedTotal:totalGold?goldWeight:weight);
      roleAllocations[id]={gold:directGold+sharedGold,directGold,sharedGold,minutes:(r.minutes||0)*(operationTotal?a.minutes/operationTotal:weight),onlineMinutes:minutes,otherCost:(r.otherCost||0)*weight};
      const oldRole=r.roleOnlineMinutes?.[id]??((r.onlineMinutes||0)*weight),oldAccount=r.accountMinutes?.[account],base=config.cardPrice*config.discount/config.cardMinutes;
      const fraction=r.roleBillableMinutes?.[id]!==undefined&&oldRole>0?r.roleBillableMinutes[id]/oldRole:r.billableAccountMinutes?.[account]!==undefined&&oldAccount>0?r.billableAccountMinutes[account]/oldAccount:base>0?(config.accountBillingRates?.[account]??base)/base:1;
      roleBillableMinutes[id]=minutes*Math.max(0,Math.min(1,fraction));roleCoveredMinutes[id]=minutes-roleBillableMinutes[id];
    }
    const billableAccountMinutes={},coveredAccountMinutes={};for(const id of roleIds){const account=recordAccount(s,r,id);billableAccountMinutes[account]=(billableAccountMinutes[account]||0)+roleBillableMinutes[id];coveredAccountMinutes[account]=(coveredAccountMinutes[account]||0)+roleCoveredMinutes[id];}
    const rate=config.cardPrice*config.discount/config.cardMinutes,snapshot={...config,accountBillingRates:Object.fromEntries(Object.entries(accountMinutes).map(([id,m])=>[id,m?rate*(billableAccountMinutes[id]/m):0]))};
    const allocated={...r,onlineMinutes:onlineTotal,roleAllocations,roleOnlineMinutes:onlineByRole,accountMinutes,billableAccountMinutes,coveredAccountMinutes,roleBillableMinutes,roleCoveredMinutes,snapshot,allocationMethod:'task',onlineAllocationMethod:manualTime?'manual':'batch-duration',allocationBatches:ids,allocationBasis:clone(basis.roleAllocations),allocationTask:clone(task),allocationSource:r.allocationTask||p?.taskSnapshots?.[r.taskId]?'执行任务快照':'历史任务参数参考',...(Math.abs(onlineTotal-(r.onlineMinutes||0))>1e-6?{originalOnlineMinutes:r.originalOnlineMinutes??r.onlineMinutes}:{}),billingWarnings:[...(r.billingWarnings||[]),...(!r.billableAccountMinutes&&config.discount===0&&config.accountBillingRates?['历史零折扣记录缺少计费分钟，月卡覆盖无法还原，按计时参考价估算']:[])]};Object.defineProperty(allocated,'_roleAccounting',{value:true});return allocated;
  }
  function scopedPrediction(result,selected){
    const all=Object.keys(result.roleAllocations||{}),ids=all.filter(id=>selected.has(id));if(ids.length===all.length)return result;
    const accountMinutes={},billableAccountMinutes={},coveredAccountMinutes={};let gold=0,minutes=0,onlineMinutes=0,other=0;
    for(const id of ids){const a=result.roleAllocations[id],account=result.roleAccounts[id];gold+=a.gold;minutes+=a.minutes;onlineMinutes+=a.onlineMinutes;other+=a.otherCost;
      accountMinutes[account]=(accountMinutes[account]||0)+a.onlineMinutes;billableAccountMinutes[account]=(billableAccountMinutes[account]||0)+(result.roleBillableMinutes[id]||0);coveredAccountMinutes[account]=(coveredAccountMinutes[account]||0)+(result.roleCoveredMinutes[id]||0);}
    const base=result.billingConfig,rate=base.cardPrice*base.discount/base.cardMinutes,config={...base,accountBillingRates:Object.fromEntries(Object.entries(accountMinutes).map(([id,m])=>[id,m?rate*(billableAccountMinutes[id]/m):0]))};
    return {...result,...costs(gold,minutes,onlineMinutes,config,other,accountMinutes),accountMinutes,billableAccountMinutes,coveredAccountMinutes,batches:result.batches.map(b=>b.filter(r=>selected.has(r.id))).filter(b=>b.length),executions:result.executions*(all.length?ids.length/all.length:0)};
  }
  function calculateRole(t,roles,c,rounds=t.target) {
    validateConfig(c);number(rounds,'覆盖轮次',{integer:true});
    if(t.partyRule==='daily5'){
      t={...t,dailyBatchPriorities:dailyBatchPriorities(t.dailyBatchPriorities??c.dailyBatchPriorities)};
      const generated=t.enabled===false||!roles.length||!rounds?{teams:[],parties:[],reasons:[],unassigned:[]}:partyCandidates(t,roles,[],c.concurrency,true),batches=generated.teams,covered=batches.flat(),duration=t.minutes/t.efficiency,accountMinutes={};
      for(const r of covered)accountMinutes[r.accountId]=(accountMinutes[r.accountId]||0)+rounds*(duration+t.onlineExtra);
      const perGold=t.components?.length?t.components.reduce((n,x)=>n+x.quantity*x.price,0):t.gold,shared=t.sharedMode==='person'?covered.length*rounds*t.shared:(externalParty(t)?covered.length/5:batches.length)*rounds*t.shared;
      return {...costs((dungeonRewards(t,[],c)?dungeonGold(t,batches,c)*rounds:covered.length*rounds*perGold+shared),dailyExecutionWaves(t,batches,c).length*rounds*duration+(batches.length?t.prepare:0),covered.length*rounds*(duration+t.onlineExtra),c,batches.length?t.otherCost:0,accountMinutes),batches,parties:generated.parties,accountMinutes,reasons:generated.reasons,unassigned:generated.unassigned,executions:covered.length*rounds};
    }
    const batches=t.enabled===false||!roles.length||!rounds?[]:splitBatches(roles,Math.min(c.concurrency,t.maxParallel));
    const duration=t.minutes/t.efficiency;
    const perGold=t.components?.length?t.components.reduce((n,x)=>n+x.quantity*x.price,0):t.gold;
    const shared=t.sharedMode==='person'?roles.length*rounds*t.shared:batches.length*rounds*t.shared;
    const gold=batches.length?roles.length*rounds*perGold+shared:0;
    const minutes=batches.length*rounds*duration+(batches.length?t.prepare:0);
    const onlineMinutes=batches.length?roles.length*rounds*(duration+t.onlineExtra):0;
    const accountMinutes={};if(batches.length)for(const r of roles)accountMinutes[r.accountId]=(accountMinutes[r.accountId]||0)+rounds*(duration+t.onlineExtra);
    return {...costs(gold,minutes,onlineMinutes,c,batches.length?t.otherCost:0,accountMinutes),batches,accountMinutes,executions:roles.length*rounds};
  }
  function teamCandidates(t,roles,locked=[],capacity=Infinity) {
    if(t.partyRule==='raid10')return partyCandidates(t,roles,locked,capacity,false);
    if(t.teamSize>Math.min(capacity,t.maxParallel))return {teams:[],reasons:['自有席位 '+t.teamSize+' 超过当前并行账号上限 '+Math.min(capacity,t.maxParallel)+'，请调整规则。']};
    const filtered=roles.filter(r=>r.creationStatus!=='planned'&&(!t.levelCap||r.level===t.levelCap)&&(r.level??0)>=t.minLevel&&(r.score??0)>=t.minScore);
    const reject=roles.filter(r=>!filtered.includes(r)).map(r=>r.name+'：等级或装备门槛未满足');
    if(locked.some(r=>!filtered.some(x=>x.id===r)))return {teams:[],reasons:['锁定成员不在可用候选范围']};
    const candidates=filtered.sort((a,b)=>Number(locked.includes(b.id))-Number(locked.includes(a.id))|| (Catalog.profile(a).duty==='dps')-(Catalog.profile(b).duty==='dps'));
    const teams=[];let available=[...candidates];const buffTotal=raidGongzhanStatus(candidates).count,maxBuffs=buffTotal<t.runs?1:Infinity;let requireBuff=buffTotal>=t.runs;
    for(let run=0;run<t.runs;run++){
      let solution=null;let visits=0,reserveSupport=true;const feasibleTeams=Math.min(t.runs-run,Math.floor(available.length/t.teamSize),...['tank','heal'].filter(d=>t[d]>0).map(d=>Math.floor(available.filter(r=>Catalog.profile(r).duty===d).length/t[d])));
      function search(index,team,accounts,server){
        if(++visits>100000||raidGongzhanStatus(team).count>maxBuffs)return;
        if(reserveSupport&&['tank','heal'].some(d=>t[d]>0&&team.filter(r=>Catalog.profile(r).duty===d).length>available.filter(r=>Catalog.profile(r).duty===d).length-Math.max(0,feasibleTeams-1)*t[d]))return;
        if(requireBuff&&raidGongzhanStatus(team).count>raidGongzhanStatus(available).count-(t.runs-run-1))return;
        if(team.length===t.teamSize){if((!requireBuff||raidGongzhanStatus(team).covered)&&team.filter(r=>Catalog.profile(r).duty==='tank').length>=t.tank&&team.filter(r=>Catalog.profile(r).duty==='heal').length>=t.heal&&(!teams.length?locked.every(id=>team.some(r=>r.id===id)):true))solution=team;return;}
        if(solution||available.length-index<t.teamSize-team.length)return;
        for(let i=index;i<available.length&&!solution;i++){const r=available[i];if(accounts.has(r.accountId)||!r.server||server&&r.server!==server)continue;search(i+1,[...team,r],new Set([...accounts,r.accountId]),server||r.server);}
      }
      search(0,[],new Set(),null);
      if(!solution&&requireBuff){requireBuff=false;visits=0;search(0,[],new Set(),null);}
      if(!solution&&reserveSupport){reserveSupport=false;visits=0;search(0,[],new Set(),null);}
      if(!solution)break;teams.push(solution);available=available.filter(r=>!solution.some(x=>x.id===r.id));
    }
    const reasons=[...reject];if(teams.length<t.runs)reasons.push('目标 '+t.runs+' 队，仅找到 '+teams.length+' 队。请检查独立账号、自有席位、区服、CD、坦克 '+t.tank+' / 治疗 '+t.heal+' 及装备门槛。');
    return {teams:optimizeTaskBatches(t,teams,capacity,[],locked).batches,reasons,unassigned:roles.filter(r=>!teams.some(b=>b.some(x=>x.id===r.id)))};
  }
  function calculateTeam(t,teams,c) {
    const active=t.enabled===false?[]:teams,k=active.length,players=active.flat(),duration=t.minutes/t.efficiency;
    const accountMinutes={};for(const r of players)accountMinutes[r.accountId]=(accountMinutes[r.accountId]||0)+duration+t.onlineExtra;
    const perGold=t.components?.length?t.components.reduce((n,x)=>n+x.quantity*x.price,0):t.gold;
    const shared=(t.sharedMode==='person'?players.length:externalParty(t)?players.length/raidCapacity(t):k)*(t.shared||0);
    return {...costs(dungeonRewards(t,[],c)?dungeonGold(t,active,c):(t.rewardPerRole?players.length:externalParty(t)?players.length/raidCapacity(t):k)*perGold+shared,k*duration+(k?t.prepare:0),Object.values(accountMinutes).reduce((a,b)=>a+b,0),c,k?t.otherCost:0,accountMinutes),batches:active,accountMinutes,executions:k};
  }
  function calculateBatches(t,batches,c){
    if(t.enabled===false)batches=[];
    if(t.type==='team')return calculateTeam(t,batches,c);
    const duration=t.minutes/t.efficiency,accountMinutes={},players=batches.flat(),perGold=t.components?.length?t.components.reduce((n,x)=>n+x.quantity*x.price,0):t.gold;
    for(const r of players)accountMinutes[r.accountId]=(accountMinutes[r.accountId]||0)+duration+t.onlineExtra;
    const shared=(t.sharedMode==='person'?players.length:externalParty(t)?players.length/(t.partyRule==='daily5'?5:raidCapacity(t)):batches.length)*t.shared;
    return {...costs(dungeonRewards(t,[],c)?dungeonGold(t,batches,c):players.length*perGold+shared,dailyExecutionWaves(t,batches,c).length*duration+(batches.length?t.prepare:0),players.length*(duration+t.onlineExtra),c,batches.length?t.otherCost:0,accountMinutes),batches,accountMinutes,executions:players.length};
  }
  function levelCap(s){return s.config.levelCap??CURRENT_LEVEL_CAP;}
  function isMaxLevel(s,r){return r.creationStatus!=='planned'&&r.level===levelCap(s);}
  // Directory-only analysis: plans are not owned characters; unknown data is never zero.
  // Panel values use raw attack and percentage points, never inferred from score.
  const combatStatCatalog=[{key:'attack',name:'攻击',unit:'',max:null},{key:'critical',name:'会心',unit:'%',max:100},{key:'criticalDamage',name:'会心效果',unit:'%',max:null},{key:'overcome',name:'破防',unit:'%',max:100},{key:'haste',name:'加速',unit:'%',max:100},{key:'strain',name:'无双',unit:'%',max:100}];
  function validateCombatStats(stats){
    if(stats==null)return;
    if(typeof stats!=='object'||Array.isArray(stats))throw new Error('装备面板属性格式无效');
    for(const x of combatStatCatalog)if(stats[x.key]!=null){if(typeof stats[x.key]!=='number')throw new Error(x.name+'必须为数字');number(stats[x.key],x.name,{...(x.max==null?{}:{max:x.max})});}
  }
  function roleCombatAnalysis(s,roles=s.roles,accounts=s.accounts,options={}){
    const owners=new Set(accounts.map(a=>a.id)),created=roles.filter(r=>owners.has(r.accountId)&&r.creationStatus!=='planned');
    const scored=created.filter(r=>Number.isFinite(r.score)&&r.score>0).slice().sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'zh-CN'));
    const median=values=>{const a=values.slice().sort((a,b)=>a-b),n=a.length;return n?(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2:null;};
    const scoreMedian=median(scored.map(r=>r.score)),targetScore=Number.isFinite(options.targetScore)&&options.targetScore>0?options.targetScore:scoreMedian;
    let scoreRank=0;const scoreRanks=scored.map((role,i)=>{if(i===0||role.score!==scored[i-1].score)scoreRank=i+1;return {role,rank:scoreRank};});
    const bins=[];
    if(scored.length){const low=scored.at(-1).score,high=scored[0].score,step=high===low?1:Math.max(1,Math.ceil((high-low)/5));
      for(let i=0;i<(high===low?1:5);i++){const min=low+i*step,max=low+(i+1)*step;bins.push({min,max,last:high===low||i===4,count:scored.filter(r=>r.score>=min&&(i===4||high===low?r.score<=max:r.score<max)).length});}
    }
    const dps=created.filter(r=>{const p=Catalog.profile(r);return p.verified&&p.duty==='dps';});
    const contexts=[...new Set(dps.map(r=>r.referenceDpsContext?.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
    const context=options.context&&contexts.includes(options.context)?options.context:contexts[0]||'';
    const samples=dps.filter(r=>r.score>0&&Number.isFinite(r.score)&&r.referenceDps>0&&Number.isFinite(r.referenceDps)&&context&&r.referenceDpsContext?.trim()===context).map(role=>({role,value:role.referenceDps*targetScore/role.score}));
    const groups=new Map();
    for(const row of samples){const key=(Catalog.school(row.role.school)?.name||row.role.school)+' / '+row.role.stance,list=groups.get(key)||[];list.push(row);groups.set(key,list);}
    const simulations=[...groups].map(([name,rows])=>({name,role:rows[0].role,count:rows.length,value:rows.reduce((n,r)=>n+r.value,0)/rows.length,min:Math.min(...rows.map(r=>r.value)),max:Math.max(...rows.map(r=>r.value))})).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'zh-CN'));
    simulations.forEach(x=>{x.rank=simulations.findIndex(y=>y.value===x.value)+1;});
    const attributes=combatStatCatalog.map(x=>{const values=created.map(r=>r.combatStats?.[x.key]).filter(v=>Number.isFinite(v)&&v>=0);return {...x,count:values.length,median:median(values),peak:values.length?Math.max(...values):null};});
    return {samples,created:created.length,scored:scored.length,missingScore:created.length-scored.length,scoreMedian,scoreRanks,bins,targetScore,attributes,contexts,context,simulations,sampleCount:samples.length,dpsCount:dps.length,missingDps:dps.length-samples.length};
  }
  function accountRoleAnalysis(s,roles=s.roles,accounts=s.accounts){
    const owners=new Map(accounts.map(a=>[a.id,a])),selected=roles.filter(r=>owners.has(r.accountId)),created=selected.filter(r=>r.creationStatus!=='planned'),cap=levelCap(s);
    const dutyOf=r=>{const p=Catalog.profile(r);return p.verified&&['tank','dps','heal'].includes(p.duty)?p.duty:'unknown';};
    const levelOf=r=>r.levelCompression?.needsReview||r.level!=null&&(!Number.isInteger(r.level)||r.level<0||r.level>cap)?'review':r.level==null?'unknown':r.level===cap?'max':'below';
    const active=r=>r.enabled!==false&&owners.get(r.accountId)?.enabled!==false;
    const ready=r=>active(r)&&levelOf(r)==='max';
    const duties=['tank','dps','heal','unknown'].map(key=>({key,count:created.filter(r=>dutyOf(r)===key).length,ready:created.filter(r=>dutyOf(r)===key&&ready(r)).length}));
    const schoolMap=new Map();
    for(const r of created){const school=Catalog.school(r.school),key=school?.name||'门派待确认',row=schoolMap.get(key)||{name:key,index:school?Catalog.schools.indexOf(school):20,count:0,ready:0};row.count++;if(ready(r))row.ready++;schoolMap.set(key,row);}
    const schools=[...schoolMap.values()].sort((a,b)=>b.count-a.count||a.index-b.index);
    const levels=[['max','满级 '+cap+' 级'],['below','未满级'],['unknown','等级待补'],['review','等级待核对']].map(([key,name])=>({key,name,count:created.filter(r=>levelOf(r)===key).length}));
    const byAccount=accounts.map(account=>{const owned=created.filter(r=>r.accountId===account.id);return {account,total:owned.length,ready:owned.filter(ready).length,planned:selected.filter(r=>r.accountId===account.id&&r.creationStatus==='planned').length,duties:duties.map(d=>({...d,count:owned.filter(r=>dutyOf(r)===d.key).length,ready:owned.filter(r=>dutyOf(r)===d.key&&ready(r)).length}))};}).sort((a,b)=>b.ready-a.ready||b.total-a.total||a.account.name.localeCompare(b.account.name,'zh-CN'));
    return {total:selected.length,created:created.length,planned:selected.length-created.length,disabled:created.filter(r=>!active(r)).length,ready:created.filter(ready).length,readyAccounts:byAccount.filter(a=>a.ready>0).length,schoolCount:schools.filter(x=>x.index!==20).length,schools,levels,duties,byAccount,needsSchool:created.filter(r=>!Catalog.school(r.school)).length};
  }
  function taskForVersion(s,t){return {...t,...(t.partyRule==='daily5'?{dailyDualTeams:t.dailyDualTeams??s.config.dailyDualTeams??false,dailyBatchPriorities:dailyBatchPriorities(t.dailyBatchPriorities??s.config.dailyBatchPriorities)}:{}),levelCap:levelCap(s),minLevel:Math.min(t.minLevel||0,levelCap(s))};}
  function scopeMatches(id,selected){if(Array.isArray(selected))return !selected.length||selected.includes(id);return !selected||id===selected;}
  function eligible(s,t,scope={}) {t=taskForVersion(s,t);return s.roles.filter(r=>r.enabled!==false&&isMaxLevel(s,r)&&t.roleIds.includes(r.id)&&s.accounts.some(a=>a.id===r.accountId&&a.enabled!==false)&&(!t.requiresCamp||['hao','e'].includes(r.camp))&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group)&&scopeMatches(r.id,scope.role)&&scopeMatches(r.accountId,scope.account)&&(r.level??0)>=(t.minLevel||0)&&(r.score??0)>=(t.minScore||0));}
  function cdKey(t){return t.dungeonId?'raid_'+t.dungeonId+'_'+(t.difficulty||'10人普通'):t.id;}
  // Build read-only partitions lazily. Calendar dates and game refresh cycles
  // are separate because a late recording can belong to the previous cycle.
  const taskHistories=new WeakMap();
  function groupRows(rows,keyFor){
    const groups=new Map();
    for(const row of rows){const key=keyFor(row);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
    return groups;
  }
  function createTaskHistory(){return new Map();}
  function withTaskHistory(s,read,history=createTaskHistory()){
    if(taskHistories.has(s))return read();
    taskHistories.set(s,history);
    try{return read();}finally{taskHistories.delete(s);}
  }
  function historyLookup(s,key,build){
    const history=taskHistories.get(s);if(!history)return build();
    if(!history.has(key))history.set(key,build());
    return history.get(key);
  }
  function dateRows(s,key,rows,start,end){
    if(!start&&!end)return rows();
    const inRange=r=>(!start||r.date>=start)&&(!end||r.date<=end);
    if(!taskHistories.has(s))return rows().filter(inRange);
    const weeks=historyLookup(s,'weeks:'+key,()=>{
      const dates=new Map();
      return groupRows(rows().map((row,index)=>({row,index})),({row})=>{
        const d=row.date;if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T12:00:00+08:00')))return '';
        if(!dates.has(d))dates.set(d,weekStart(d));return dates.get(d);
      });
    });
    const first=start&&weekStart(start);
    const selected=(weeks.get('')||[]).slice();
    // Probe the requested weeks directly. Open-ended requests can use all
    // existing partitions, even for histories with large gaps.
    if(start&&end){
      for(let week=first;week<=end;week=addDays(week,7))for(const entry of weeks.get(week)||[])selected.push(entry);
    }else for(const [week,bucket]of weeks)if(week&&(!end||week<=end)&&(!first||week>=first))for(const entry of bucket)selected.push(entry);
    return selected.sort((a,b)=>a.index-b.index).map(({row})=>row).filter(inRange);
  }
  function plansInRange(s,start,end){return dateRows(s,'plans',()=>s.plans,start,end);}
  function recordsInRange(s,start,end){return dateRows(s,'records',()=>s.records,start,end);}
  function progressInRange(s,start,end){return dateRows(s,'progress',()=>s.progress,start,end);}
  function measuredForPlan(s,planId){
    if(!taskHistories.has(s))return s.records.filter(r=>r.planId===planId);
    return historyLookup(s,'measuredByPlan',()=>groupRows(s.records,r=>r.planId)).get(planId)||[];
  }
  function planById(s,id){
    if(!taskHistories.has(s))return s.plans?.find(p=>p.id===id);
    return historyLookup(s,'planById',()=>new Map((s.plans||[]).map(p=>[p.id,p]))).get(id);
  }
  function recordById(s,id){
    if(!taskHistories.has(s))return s.records.find(r=>r.id===id);
    return historyLookup(s,'recordById',()=>new Map(s.records.map(r=>[r.id,r]))).get(id);
  }
  function cycleLookup(s,t,when){
    return historyLookup(s,'cycle:'+JSON.stringify([t.period,t.resetHour||0,t.resetDays,t.resetDay??5,when]),()=>cycle(t,when));
  }
  function progressForCycle(s,key,period){
    const rows=historyLookup(s,'progressByCycle',()=>{
      const tasks=new Map(s.tasks.map(t=>[t.id,t]));
      return groupRows(s.progress,p=>JSON.stringify([p.cdKeySnapshot||cdKey(tasks.get(p.taskId)||{}),p.cycle]));
    });
    return rows.get(JSON.stringify([key,period]))||[];
  }
  function getProgress(s,t,r,date){
    const key=cdKey(t),period=cycleLookup(s,t,date);
    if(!taskHistories.has(s))return s.progress.find(p=>p.roleId===r.id&&(p.cdKeySnapshot||cdKey(s.tasks.find(x=>x.id===p.taskId)||{}))===key&&p.cycle===period);
    return progressForCycle(s,key,period).find(p=>p.roleId===r.id);
  }
  // A measured batch supersedes its completion fact, even across date partitions.
  function planCompletionRecords(s,p){
    if(!p.completionFacts?.length)return [];
    return historyLookup(s,'facts:'+p.id,()=>{
      const measured=groupRows(measuredForPlan(s,p.id),r=>r.taskId);
      return p.completionFacts.filter(f=>!(measured.get(f.taskId)||[]).some(r=>!r.planBatchIndices||r.planBatchIndices.includes(f.planBatchIndices[0])));
    });
  }
  function completionRecords(s,start,end){
    return withTaskHistory(s,()=>dateRows(s,'facts',()=>historyLookup(s,'completionRecords',()=>s.plans.flatMap(p=>planCompletionRecords(s,p))),start,end));
  }
  function planExecutionRows(s,p){return [...measuredForPlan(s,p.id),...planCompletionRecords(s,p)];}
  function executionRecords(s,start,end){
    if(start||end)return [...recordsInRange(s,start,end),...completionRecords(s,start,end)];
    return historyLookup(s,'executionRecords',()=>[...s.records,...completionRecords(s)]);
  }
  function cycleRecords(s,t,period,cdOnly=false){
    const key=cdKey(t);
    const groups=historyLookup(s,'executionByTask',()=>groupRows(executionRecords(s),r=>JSON.stringify([!!r.dungeonId,r.dungeonId?cdKey(r):r.taskId])));
    const rules=JSON.stringify([t.period,t.resetHour||0,t.resetDays,t.resetDay??5]);
    const buckets=historyLookup(s,'executionByCycle:'+JSON.stringify([key,t.id,cdOnly,rules]),()=>{
      const raid=groups.get(JSON.stringify([true,key]))||[],ordinary=cdOnly?[]:groups.get(JSON.stringify([false,t.id]))||[];
      // Keep execution order where ordinary and dungeon records can coexist.
      const order=raid.length&&ordinary.length?historyLookup(s,'executionOrder',()=>new Map(executionRecords(s).map((r,i)=>[r,i]))):null;
      const rows=order?[...raid,...ordinary].sort((a,b)=>order.get(a)-order.get(b)):[...raid,...ordinary];
      return groupRows(rows,r=>r.cycle||cycleLookup(s,t,cdOnly?r.date:r.startedAt||r.date));
    });
    return buckets.get(period)||[];
  }
  function cdRecord(s,t,roleId,date){
    if(!t.dungeonId)return null;
    return withTaskHistory(s,()=>cycleRecords(s,t,cycleLookup(s,t,date),true).find(r=>r.roleIds.includes(roleId)));
  }
  function effectiveProgress(s,t,r,when,lookup){
    const manual=lookup?lookup.manual.get(r.id):getProgress(s,t,r,when),target=manual?.target??t.target,period=lookup?.period||cycleLookup(s,t,when);
    const records=lookup?lookup.records.get(r.id)||[]:cycleRecords(s,t,period).filter(x=>x.roleIds.includes(r.id));
    const actualCompleted=records.reduce((n,x)=>n+(x.attendanceWeights?.[r.id]??(x.planBatchIndices?x.planBatchIndices.reduce((k,i)=>k+Number(planById(s,x.planId)?.batches[i]?.includes(r.id)),0):1)),0);
    const completed=Math.max(manual?.completed||0,actualCompleted),status=completed>=target&&completed>0?'completed':completed>0?'progressing':manual?.status||'planned';
    const completionOnly=records.some(x=>x.completionOnly),measuredCompleted=records.filter(x=>!x.completionOnly).length;
    return {...manual,target,completed,status,actualCompleted,measuredCompleted,completionOnly,manualStatus:manual?.status,source:actualCompleted?(completionOnly?'完成登记'+(measuredCompleted?' / 实测':''):'实测')+(manual?' / 手工':''):manual?.source||''};
  }
  // Every plan remains executable until its task refreshes, including after midnight.
  function planExecutionValid(s,p,t,when,rules=t,plannedStart=null){
    // Single-副本 plans start at their saved date; only later route stops need
    // the full previous-stop calculation.
    const planned=plannedStart||((p.routeTaskIds?.length||1)<=1||p.routeTaskIds[0]===t.id?(p.startedAt||p.date):planStart(s,p,t.id));
    return cycle(rules,when)===cycle(rules,planned);
  }
  function planExecutionDeadline(s,p,t,rules=t){
    const planned=planStart(s,p,t.id),period=cycle(rules,planned),date=dateKey(new Date(planned));
    for(let offset=0;offset<=7;offset++){
      const at=addDays(date,offset)+'T'+String(rules.resetHour||0).padStart(2,'0')+':00:00+08:00';
      if(Date.parse(at)>Date.parse(planned)&&cycle(rules,at)!==period)return new Date(at).toISOString();
    }
    throw new Error('任务刷新规则无效');
  }
  function planTaskOverdue(s,p,taskId,when=new Date().toISOString()){
    const t=s.tasks.find(t=>t.id===taskId);if(!t)return false;
    return cycle(t,planStart(s,p,taskId))<cycle(t,when);
  }
  function recordedBatchIndices(s,p,taskId=p.taskId){
    const stored=planById(s,p.id),rows=(stored?planExecutionRows(s,stored):measuredForPlan(s,p.id)).filter(r=>r.taskId===taskId);
    if(rows.some(r=>!r.planBatchIndices)||!rows.length&&!p.closedBatches?.[taskId]?.length&&(p.executed||p.executedTaskIds?.includes(taskId)))return p.batches.map((_,i)=>i);
    return [...new Set(rows.flatMap(r=>r.planBatchIndices||[]))];
  }
  function pendingBatchIndices(s,p,taskId=p.taskId){if(p.cancelled)return [];const used=new Set([...recordedBatchIndices(s,p,taskId),...(p.closedBatches?.[taskId]||[])]);return p.batches.map((_,i)=>i).filter(i=>!used.has(i));}
  function reservedCount(s,t,roleId,when,excludePlanId=null){
    const key=cdKey(t),period=cycleLookup(s,t,when);
    const routes=historyLookup(s,'routesByTask',()=>{
      const tasks=new Map(s.tasks.map(t=>[t.id,t])),rows=[];
      for(const p of s.plans)if(!p.cancelled)for(const id of p.routeTaskIds||[p.taskId]){
        const task=tasks.get(id);if(task)rows.push({p,task});
      }
      return groupRows(rows,x=>cdKey(x.task));
    });
    const cycles=historyLookup(s,'routeCycles:'+key,()=>groupRows(routes.get(key)||[],({p,task})=>cycleLookup(s,task,planStart(s,p,task.id))));
    const reserved=historyLookup(s,'reservations:'+JSON.stringify([key,period]),()=>{
      const roles=new Map();
      for(const {p,task} of cycles.get(period)||[])for(const i of pendingBatchIndices(s,p,task.id))for(const id of new Set(p.batches[i])){
        if(!roles.has(id))roles.set(id,new Map());
        const plans=roles.get(id);plans.set(p.id,(plans.get(p.id)||0)+1);
      }
      return roles;
    }).get(roleId);
    return reserved?[...reserved.values()].reduce((sum,count)=>sum+count,0)-(reserved.get(excludePlanId)||0):0;
  }
  function availableCount(s,t,r,when,excludePlanId=null){return withTaskHistory(s,()=>{const p=effectiveProgress(s,t,r,when);return p.status==='skipped'?0:Math.max(0,p.target-p.completed-reservedCount(s,t,r.id,when,excludePlanId));});}
  function availableRoles(s,t,when,scope={},excludePlanId=null){return withTaskHistory(s,()=>eligible(s,t,scope).filter(r=>availableCount(s,t,r,when,excludePlanId)>0));}
  function validatePlanCapacity(s,p,excludePlanId=p.id){return withTaskHistory(s,()=>validatePlanCapacityInHistory(s,p,excludePlanId));}
  function validatePlanCapacityInHistory(s,p,excludePlanId=p.id){
    const seen=new Map();for(const id of p.routeTaskIds||[p.taskId]){const t=s.tasks.find(t=>t.id===id);if(!t?.enabled)throw new Error('任务已停用');const when=planStart(s,p,id);for(const i of pendingBatchIndices(s,{...p,executed:false,executedTaskIds:[]},id))for(const roleId of p.batches[i]){const r=eligible(s,t).find(r=>r.id===roleId);if(!r)throw new Error('角色资格待确认或不满足任务要求');const key=[roleId,cdKey(t),cycle(t,when)].join('|'),count=(seen.get(key)||0)+1;seen.set(key,count);if(count>availableCount(s,t,r,when,excludePlanId))throw new Error(r.name+'：周期 '+cycle(t,when)+' 目标已完成或被其他排程占用，请查看原方案');}}
    return true;
  }
  function canRun(s,t,roleId,date){const role=s.roles.find(r=>r.id===roleId),p=role&&effectiveProgress(s,t,role,date);return !!role&&!cdRecord(s,t,roleId,date)&&p.status!=='skipped'&&p.completed<p.target;}
  function remainingRoles(s,t,date,scope={}) {return eligible(s,t,scope).filter(r=>{return canRun(s,t,r.id,date);});}
  function instant(when){return typeof when==='string'&&when.length===10?Date.parse(when+'T12:00:00+08:00'):new Date(when).getTime();}
  function pricingConfig(s,when=new Date()){const at=instant(when),rate=s.config.cardPrice*s.config.discount/s.config.cardMinutes;return {...s.config,accountBillingRates:Object.fromEntries(s.accounts.map(a=>[a.id,a.billingType==='monthly'&&a.monthlyExpiresAt&&Date.parse(a.monthlyExpiresAt)>at?0:rate]))};}
  // Price actual online intervals, including a monthly expiry within a batch.
  // Date-only plans explicitly assume noon Beijing time; precise starts override it.
  function pricePrediction(s,t,result,when,timeline=result.batches){
    const start=instant(when),duration=t.minutes/t.efficiency,billableAccountMinutes={},coveredAccountMinutes={},roleBillableMinutes={},roleCoveredMinutes={},warnings=[];
    const waves=dailyExecutionWaves(t,timeline,s.config),offsets=new Map(waves.flatMap((wave,i)=>wave.map(index=>[timeline[index],i])));
    let cursor=start;
    for(const batch of timeline){cursor=start+((timeline.length?t.prepare||0:0)+(offsets.get(batch)||0)*duration)*60000;if(result.batches.includes(batch))for(const r of batch){const a=s.accounts.find(a=>a.id===r.accountId),minutes=duration+(t.onlineExtra||0),expiry=a?.monthlyExpiresAt?Date.parse(a.monthlyExpiresAt):null;
      const covered=a?.billingType==='monthly'&&expiry!==null?Math.min(minutes,Math.max(0,(expiry-cursor)/60000)):0;
      billableAccountMinutes[r.accountId]=(billableAccountMinutes[r.accountId]||0)+minutes-covered;
      coveredAccountMinutes[r.accountId]=(coveredAccountMinutes[r.accountId]||0)+covered;roleBillableMinutes[r.id]=(roleBillableMinutes[r.id]||0)+minutes-covered;roleCoveredMinutes[r.id]=(roleCoveredMinutes[r.id]||0)+covered;
      if(a?.billingType==='monthly'&&expiry===null)warnings.push(a.name+'：月卡到期未知，全部在线分钟暂按计时套餐估算');
    }}
    const rate=s.config.cardPrice*s.config.discount/s.config.cardMinutes,config={...s.config,accountBillingRates:Object.fromEntries(Object.entries(result.accountMinutes).map(([id,m])=>[id,m?rate*(billableAccountMinutes[id]||0)/m:0]))};
    const ownWaves=dailyExecutionWaves(t,result.batches,s.config),allocation=batchRoleAllocation(t,result.batches,s.config);
    const minutes=t.partyRule==='daily5'&&(t.dailyDualTeams??s.config.dailyDualTeams)===true?ownWaves.length*duration+(result.batches.length?t.prepare||0:0):result.minutes;
    return {...result,executionWaves:ownWaves,...allocation,...costs(result.gold,minutes,result.onlineMinutes,config,result.other,result.accountMinutes),billingConfig:config,billableAccountMinutes,coveredAccountMinutes,roleBillableMinutes,roleCoveredMinutes,roleAccounts:Object.fromEntries(result.batches.flat().map(r=>[r.id,r.accountId])),billingWarnings:[...new Set(warnings)]};
  }
  function timerActiveSegments(start,end,pauses=[]){
    if(!Array.isArray(pauses))throw new Error('暂停计时记录无效');
    const finish=end==null?null:Date.parse(end);let cursor=Date.parse(start);const segments=[];
    for(const [i,p]of pauses.entries()){
      const a=Date.parse(p?.startedAt),b=p?.endedAt==null?null:Date.parse(p.endedAt);
      if(!Number.isFinite(cursor)||!Number.isFinite(a)||a<cursor||b!==null&&(!Number.isFinite(b)||b<a)||b===null&&i!==pauses.length-1||finish!==null&&(a>finish||b!==null&&b>finish))throw new Error('暂停时段必须按时间排序，且位于本次开始与结束之间');
      if(finish!==null)segments.push([cursor,a]);cursor=b??finish??a;
    }
    if(finish!==null&&Number.isFinite(cursor)&&finish>=cursor)segments.push([cursor,finish]);
    return segments;
  }
  function executionPricing(s,record,batches=null){
    const timeline=batches||[record.roleIds],start=instant(record.startedAt||record.date),billableAccountMinutes={},coveredAccountMinutes={},roleBillableMinutes={},roleCoveredMinutes={},warnings=[];
    const visits={};for(const batch of timeline)for(const id of batch){const r=s.roles.find(r=>r.id===id);visits[r.accountId]=(visits[r.accountId]||0)+1;}
    const fallback=pricingConfig(s,record.startedAt||record.date);
    for(const [i,batch]of timeline.entries())for(const id of batch){const r=s.roles.find(r=>r.id===id),a=s.accounts.find(a=>a.id===r.accountId),minutes=(record.accountMinutes[r.accountId]||0)/visits[r.accountId],at=start+i*record.minutes/timeline.length*60000,expiry=a.monthlyExpiresAt?Date.parse(a.monthlyExpiresAt):null;
      let covered=a.billingType==='monthly'&&expiry!==null?Math.min(minutes,Math.max(0,(expiry-at)/60000)):0;
      if(a.billingType==='monthly'&&expiry!==null&&record.timerPauses?.length&&timeline.length===1&&record.startedAt&&record.endedAt){const spans=timerActiveSegments(record.startedAt,record.endedAt,record.timerPauses),active=spans.reduce((n,[a,b])=>n+b-a,0),monthly=spans.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,expiry)-a),0);covered=active?minutes*monthly/active:0;}
      billableAccountMinutes[a.id]=(billableAccountMinutes[a.id]||0)+minutes-covered;coveredAccountMinutes[a.id]=(coveredAccountMinutes[a.id]||0)+covered;roleBillableMinutes[id]=(roleBillableMinutes[id]||0)+minutes-covered;roleCoveredMinutes[id]=(roleCoveredMinutes[id]||0)+covered;
      if(a.billingType==='monthly'&&expiry===null)warnings.push(a.name+'：月卡到期未知，使用计时参考单价');
    }
    const rate=s.config.cardPrice*s.config.discount/s.config.cardMinutes;
    const config={...s.config,accountBillingRates:Object.fromEntries(s.accounts.map(a=>{const minutes=record.accountMinutes[a.id]||0;return [a.id,minutes?rate*(billableAccountMinutes[a.id]||0)/minutes:fallback.accountBillingRates[a.id]];}))};
    return {config,billableAccountMinutes,coveredAccountMinutes,roleBillableMinutes,roleCoveredMinutes,billingWarnings:[...new Set(warnings)]};
  }
  function plan(s,t,date,scope={},remaining=false) {t=taskForVersion(s,t);
    if(!t.enabled||!scheduled(t,date))return {...costs(0,0,0,s.config),batches:[],accountMinutes:{},executions:0,reasons:[]};
    const roles=(remaining?remainingRoles(s,t,date,scope):eligible(s,t,scope)).filter(r=>{const p=getProgress(s,t,r,date);return p?.status!=='skipped'&&(p?.target??t.target)>0;});
    if(t.type==='team') {const {teams,reasons,parties,unassigned}=teamCandidates(t,roles,[],s.config.concurrency);return pricePrediction(s,t,{...calculateTeam(t,teams,pricingConfig(s,date)),reasons,parties:parties||[],unassigned:unassigned||[]},date);}
    // Custom per-role targets may require different coverage counts; aggregate by round.
    const counts=roles.map(r=>{const p=remaining?effectiveProgress(s,t,r,date):getProgress(s,t,r,date);return {r,n:Math.max(0,(p?.target??t.target)-(remaining?p?.completed||0:0))};});
    const results=[];for(let round=0;round<Math.max(0,...counts.map(x=>x.n));round++) results.push(calculateRole({...t,prepare:round?0:t.prepare,otherCost:round?0:t.otherCost},counts.filter(x=>x.n>round).map(x=>x.r),pricingConfig(s),1));
    const total=sum(results,s.config),ordered=optimizeTaskBatches(t,results.flatMap(x=>x.batches),s.config.concurrency,results.flatMap(x=>x.parties||[]));return pricePrediction(s,t,{...total,...ordered,executions:results.reduce((n,x)=>n+x.executions,0),reasons:[...new Set(results.flatMap(x=>x.reasons||[]))],unassigned:results.flatMap(x=>x.unassigned||[])},date);
  }
  function scheduled(t,date){if(t.activeFrom&&date<t.activeFrom||t.activeUntil&&date>t.activeUntil)return false;if(!t.days.includes(weekday(date)))return false;if(t.period==='daily')return true;const start=cycle(t,date);for(let d=start;d<date;d=addDays(d,1))if(t.days.includes(weekday(d)))return false;return true;}
  function routePlan(s,taskIds,date,locks=[],scope={},excludePlanId=null,{fullRaid=false,raidMode='legacy',externalPlayerSeats=1}={}){
    const tasks=taskIds.map(id=>{const t=s.tasks.find(t=>t.id===id);return t&&{...(fullRaid?planningTask(taskForVersion(s,t)):taskForVersion(s,t)),raidMode,externalPlayerSeats};});
    if(!tasks.length||tasks.some(t=>!t||!t.enabled||t.partyRule!=='raid10'))throw new Error('串本路线只能选择启用的副本任务');
    if(new Set(tasks.map(cdKey)).size!==tasks.length)throw new Error('同一路线不能重复选择相同副本 CD');
    const available=withTaskHistory(s,()=>{
      const [first,...rest]=tasks.map(t=>availableRoles(s,t,date,scope,excludePlanId)),members=rest.map(roles=>new Set(roles.map(r=>r.id)));
      return first.filter(r=>members.every(ids=>ids.has(r.id)));
    });
    const compatible=tasks.filter(t=>raidCapacity(t)===raidCapacity(tasks[0]));
    const primary={...tasks[0],runs:Math.min(...tasks.map(t=>t.runs)),...(raidMode!=='legacy'?{routePartyTasks:tasks,tank:Math.max(...compatible.map(t=>t.tank||0)),heal:Math.max(...compatible.map(t=>t.heal||0)),allowCompanions:compatible.every(t=>t.allowCompanions!==false),companionLimit:Math.min(...compatible.map(t=>t.companionLimit??3))}:{})},g=teamCandidates(primary,available,locks,s.config.concurrency),parties=[];
    for(const party of g.parties||[]){try{for(const t of tasks)validateParty(partyTask(t,party.teamConfig?.playerSeats==='auto'?undefined:party.teamConfig),party.players,partyCompanions(partyTask(t,party.teamConfig?.playerSeats==='auto'?undefined:party.teamConfig),party.players,party.companions),s.config.concurrency);parties.push(party);}catch{}}
    const batches=parties.map(p=>p.players);let start=instant(date);const taskResults=tasks.map(task=>{const result=pricePrediction(s,task,calculateBatches(task,batches,pricingConfig(s,date)),new Date(start));start+=result.minutes*60000;return {task,result};});
    const reasons=[...g.reasons];if(available.length<eligible(s,tasks[0],scope).length)reasons.push('已剔除任一所选副本 CD 已用、跳过或不符合参与范围的角色');if(parties.length<(g.parties||[]).length)reasons.push('部分队伍不满足其他副本的职责或侠客约束，请调整规则后重新生成');
    return {...sum(taskResults.map(x=>x.result),s.config),batches,parties,taskResults,reasons,powerBasis:g.powerBasis,unassigned:available.filter(r=>!batches.flat().some(x=>x.id===r.id))};
  }
  function sum(results,c) {
    const fields=['goldCost','gold','minutes','onlineMinutes','gross','fee','card','other','cost','net','timeNet','executions'];const out=Object.fromEntries(fields.map(k=>[k,results.reduce((n,x)=>n+(x[k]||0),0)]));for(const key of ['accountMinutes','billableAccountMinutes','coveredAccountMinutes']){out[key]={};for(const x of results)for(const [a,m]of Object.entries(x[key]||{}))out[key][a]=(out[key][a]||0)+m;}out.billingWarnings=[...new Set(results.flatMap(x=>x.billingWarnings||[]))];
    out.incompleteMeasurement=results.some(x=>x.incompleteMeasurement);out.netGold=results.some(x=>x.netGold===null)?null:results.reduce((n,x)=>n+(x.netGold||0),0);out.hourlyGold=out.minutes>0&&out.netGold!==null?out.netGold/(out.minutes/60):null;out.hourly=out.minutes>0?out.net/(out.minutes/60):null;out.roi=out.cost>0?out.net/out.cost*100:null;if(out.incompleteMeasurement){for(const k of ['net','timeNet','netGold','hourly','hourlyGold','roi'])out[k]=null;}return out;
  }
  function recordAccount(s,r,id){const keys=Object.keys(r.accountMinutes||{}),fullyKnown=Math.abs(Object.values(r.accountMinutes||{}).reduce((n,v)=>n+v,0)-(r.onlineMinutes||0))<1e-6;return r.roleAccounts?.[id]||(keys.length===1&&fullyKnown?keys[0]:s.roles.find(x=>x.id===id)?.accountId);}
  function freezeRecord(s,r){
    if(!r.roleAccounts){const accounts=Object.keys(r.accountMinutes||{});r.roleAccounts=Object.fromEntries(r.roleIds.map(id=>[id,recordAccount(s,r,id)]));r.ownershipSource=accounts.length===1?'执行用量':'保存时档案';}
    r.roleGroups??=Object.fromEntries(r.roleIds.map(id=>[id,s.accounts.find(a=>a.id===r.roleAccounts[id])?.group||'']));const units=merchantUnits(s,r);if(units)r.merchantUnits??=clone(units);return r;
  }
  function freezeHistory(s){
    for(const r of s.records)freezeRecord(s,r);
    for(const e of [...(s.wageReceipts||[]),...(s.materialSales||[]),...s.ledger]){
      const material=(s.materials||[]).find(m=>m.id===e.materialId),r=s.records.find(r=>r.id===(e.recordId||material?.recordId)),ids=e.roleId?[e.roleId]:r?.roleIds||[];
      e.roleAccounts??=Object.fromEntries(ids.map(id=>[id,r?.roleAccounts[id]||s.roles.find(r=>r.id===id)?.accountId]));e.roleGroups??=Object.fromEntries(ids.map(id=>[id,r?.roleGroups[id]??s.accounts.find(a=>a.id===e.roleAccounts[id])?.group??'']));
      if(e.direction==='out'&&e.category==='consumption'&&e.roiCost!==false&&!e.snapshot){e.snapshot={...s.config,saleRate:1,fee:0};e.pricingSource='旧流水迁移时计价，原始币价未知';}
    }return s;
  }
  // Revalue only the point-card discount; recorded prices and billing coverage remain facts.
  function recordPricing(r,currentConfig){
    const original=r.snapshot;
    if(!currentConfig||currentConfig.discount===undefined||currentConfig.discount===original.discount)return original;
    const discount=number(currentConfig.discount,'点卡折扣',{min:0,max:1}),base=original.cardPrice*original.discount/original.cardMinutes,rate=original.cardPrice*discount/original.cardMinutes;
    const ids=new Set([...Object.keys(original.accountBillingRates||{}),...Object.keys(r.billableAccountMinutes||{})]);
    const accountBillingRates=Object.fromEntries([...ids].map(id=>{
      const minutes=r.accountMinutes?.[id],fraction=minutes>0&&r.billableAccountMinutes?.[id]!==undefined?r.billableAccountMinutes[id]/minutes:base>0?(original.accountBillingRates?.[id]??base)/base:1;
      return [id,rate*Math.max(0,fraction)];
    }));
    return {...original,discount,...(ids.size?{accountBillingRates}:{})};
  }
  function recordResult(r,currentConfig){
    if(currentConfig&&r.merchantUnits)r=revalueMerchantRecord({config:currentConfig},r);
    const config=recordPricing(r,currentConfig),goldCost=r.goldCost||0,result=costs(r.gold,r.minutes,r.onlineMinutes,config,(r.otherCost||0)+goldCost*r.snapshot.goldPrice/r.snapshot.goldUnit,r.accountMinutes||{});
    if(r.incompleteMeasurement)for(const k of ['net','timeNet','netGold','hourly','hourlyGold','roi'])result[k]=null;return {...result,incompleteMeasurement:!!r.incompleteMeasurement,goldCost,accountMinutes:r.accountMinutes||{},...(r.billableAccountMinutes?{billableAccountMinutes:r.billableAccountMinutes,coveredAccountMinutes:r.coveredAccountMinutes||{}}:{}),billingWarnings:[...(r.billingWarnings||[]),...(currentConfig?.discount>0&&r.snapshot.discount===0&&!r.billableAccountMinutes&&r.snapshot.accountBillingRates?['原记录为零折扣且缺少计费分钟，月卡覆盖无法还原，暂按计时单价估算']:[]),...(r.pricingSource?[r.pricingSource]:[])]};
  }
  function selectedRecordRoles(s,r,scope={}){return r.roleIds.filter(id=>{const role=s.roles.find(x=>x.id===id);return role&&scopeMatches(id,scope.role)&&scopeMatches(recordAccount(s,r,id),scope.account)&&(!scope.group||(r.roleGroups?.[id]??s.accounts.find(a=>a.id===recordAccount(s,r,id))?.group)===scope.group);});}
  function scopedRecord(s,r,scope={}){
    r=allocatedRecord(s,r);
    if(r.unallocated&&[scope.role,scope.account,scope.group].some(v=>Array.isArray(v)?v.length:!!v))return null;const ids=selectedRecordRoles(s,r,scope);if(!ids.length&&!r.unallocated)return null;
    if(ids.length===r.roleIds.length)return r;
    if(!r.roleAllocations||ids.some(id=>!r.roleAllocations[id]))return null;
    const amounts={gold:0,minutes:0,onlineMinutes:0,otherCost:0},accountMinutes={};
    for(const id of ids){const a=r.roleAllocations[id],accountId=recordAccount(s,r,id);for(const k of Object.keys(amounts))amounts[k]+=a[k]||0;accountMinutes[accountId]=(accountMinutes[accountId]||0)+(a.onlineMinutes||0);}
    const billableAccountMinutes={},coveredAccountMinutes={};for(const id of ids){const account=recordAccount(s,r,id),m=r.roleAllocations[id].onlineMinutes||0,fraction=m/(r.accountMinutes?.[account]||m||1);billableAccountMinutes[account]=(billableAccountMinutes[account]||0)+(r.roleBillableMinutes?.[id]??(r.billableAccountMinutes?.[account]||0)*fraction);coveredAccountMinutes[account]=(coveredAccountMinutes[account]||0)+(r.roleCoveredMinutes?.[id]??(r.coveredAccountMinutes?.[account]||0)*fraction);}
    const rate=r.snapshot.cardPrice*r.snapshot.discount/r.snapshot.cardMinutes,snapshot=r.billableAccountMinutes?{...r.snapshot,accountBillingRates:Object.fromEntries(Object.entries(accountMinutes).map(([id,m])=>[id,m?rate*(billableAccountMinutes[id]/m):0]))}:r.snapshot;
    return {...r,...amounts,roleIds:ids,accountMinutes,snapshot,...(r.merchantUnits?{merchantUnits:Object.fromEntries(ids.map(id=>[id,r.merchantUnits[id]]))}:{}),...(r.billableAccountMinutes?{billableAccountMinutes,coveredAccountMinutes}:{})};
  }
  function inScope(s,r,scope={}){return !!scopedRecord(s,r,scope);}
  function planStart(s,p,taskId=p.taskId){
    if(!taskHistories.has(s))return calculatePlanStart(s,p,taskId);
    const plans=historyLookup(s,'planStart',()=>new WeakMap());
    if(!plans.has(p))plans.set(p,new Map());
    const times=plans.get(p);if(!times.has(taskId))times.set(taskId,calculatePlanStart(s,p,taskId));
    return times.get(taskId);
  }
  function calculatePlanStart(s,p,taskId){
    let at=instant(p.startedAt||p.date);
    for(const id of p.routeTaskIds||[p.taskId]){if(id===taskId)break;const t=p.taskSnapshots?.[id]||s.tasks.find(t=>t.id===id),records=measuredForPlan(s,p.id).filter(r=>r.taskId===id),done=new Set(records.flatMap(r=>r.planBatchIndices||p.batches.map((_,i)=>i))),pending=p.batches.filter((_,i)=>!done.has(i)&&!p.closedBatches?.[id]?.includes(i));if(t){const predicted=calculateBatches({...t,prepare:done.size?0:t.prepare,otherCost:0},pending.map(b=>b.map(id=>s.roles.find(r=>r.id===id))),s.config).minutes;at=Math.max(at+records.reduce((n,r)=>n+r.minutes,0)*60000,...records.map(r=>instant(r.startedAt||new Date(at))+r.minutes*60000))+predicted*60000;}}
    return new Date(at).toISOString();
  }
  // Keep the confirmed template for historical plan/actual comparisons. Archives
  // are read only; no completion, income, pricing or recycle evidence is edited.
  function capturePlanForecasts(s,archives=[]){
    let changed=s.workflowVersion!==2;s.workflowVersion=2;
    const sources=[...archives].sort((a,b)=>(a.savedAt||'').localeCompare(b.savedAt||''));
    for(const p of s.plans){
      if(p.requiresReview!==undefined){delete p.requiresReview;changed=true;}
      for(const id of p.routeTaskIds||[p.taskId]){
        if(p.taskSnapshots?.[id])continue;
        const archive=sources.find(row=>row.data?.plans?.some(old=>old.id===p.id)&&row.data.tasks?.some(t=>t.id===id));
        const task=(archive?.data||s).tasks.find(t=>t.id===id);if(!task)continue;
        p.taskSnapshots??={};p.taskSnapshots[id]={...JSON.parse(JSON.stringify(savedPartyTask(task,p))),roleIds:[...new Set(p.batches?.flat()||task.roleIds)]};changed=true;
      }
    }
    return changed;
  }
  function historicalRewardTask(t,c){
    // Old plan snapshots predate reward modes. Recognize only the original raid recipe;
    // retain its shared pot (and therefore its historical gongzhan count).
    const bosses=t.bossCount??1;
    if(t.partyRule!=='raid10'||raidCapacity(t)===25||t.dungeonRewardMode!==undefined||t.sharedMode!=='batch'||![200,300].includes(t.gold)||![bosses*300,bosses*400].includes(t.shared))return t;
    return {...t,gold:t.gold/100*(c.raidBoxEquipmentGold??100),shared:bosses*100+(t.shared-bosses*100)/100*(c.raidEquipmentGold??100)};
  }
  function forecastEntries(s){
    return historyLookup(s,'forecastEntries',()=>{
      const tasks=new Map(s.tasks.map(t=>[t.id,t]));
      const plans=s.plans.filter(p=>!p.cancelled).sort((a,b)=>instant(a.startedAt||a.date)-instant(b.startedAt||b.date)||(a.createdAt||'').localeCompare(b.createdAt||''));
      return plans.flatMap(p=>{
        const entries=groupRows(planExecutionRows(s,p),r=>r.taskId);
        return (p.routeTaskIds||[p.taskId]).flatMap(taskId=>{
          const current=tasks.get(taskId);if(!current)return [];
          const taskWhen=planStart(s,p,taskId),when=instant(taskWhen),date=dateKey(new Date(when));
          const t=historicalRewardTask(taskForVersion(s,p.taskSnapshots?.[taskId]||current),s.config),taskKey=cdKey(t);
          const batchRows=[],keys=new Set(),events=entries.get(taskId)||[];
          for(const [i,ids] of p.batches.entries()){
            if(p.closedBatches?.[taskId]?.includes(i))continue;
            const event=events.find(r=>!r.planBatchIndices||r.planBatchIndices.includes(i)),period=event?.cycle||cycleLookup(s,t,taskWhen);
            const key=id=>[id,taskKey,period].join('|');
            for(const id of ids)keys.add(key(id));
            batchRows.push({i,ids,event,key});
          }
          return [{p,taskId,taskWhen,when,date,current,t,batchRows,keys:[...keys]}];
        });
      });
    });
  }
  function confirmedForecast(s,start,end,scope={}){return withTaskHistory(s,()=>confirmedForecastInHistory(s,start,end,scope));}
  function confirmedForecastInHistory(s,start,end,scope={}){
    const started=performance.now(),usage=new Map(),warnings=[],participation=[],rows=new Map(s.tasks.map(t=>[t.id,[]])),roleById=new Map(s.roles.map(r=>[r.id,r]));
    const targets=new Map(),manualCompleted=new Map(),eligibleTasks=new Map();
    for(const d of dates(start,end))for(const t of s.tasks)if(t.enabled&&t.days.includes(weekday(d))){
      if(!eligibleTasks.has(t.id))eligibleTasks.set(t.id,eligible(s,t,scope));
      const period=cycleLookup(s,t,d),key=cdKey(t);
      for(const r of eligibleTasks.get(t.id)){
        const unique=[r.id,key,period].join('|');if(targets.has(unique))continue;
        const manual=getProgress(s,t,r,d);targets.set(unique,manual?.status==='skipped'?0:manual?.target??t.target);
        if(manual?.completed)manualCompleted.set(unique,manual.completed);
      }
    }
    const candidates=forecastEntries(s).filter(({p})=>p.date<=end);
    const relevant=new Set(targets.keys()),selectedEntries=[];
    // Work backwards through possible quota dependencies. A historical team
    // may affect a later plan in the same refresh cycle via any of its members.
    for(let i=candidates.length-1;i>=0;i--){
      const entry=candidates[i],inRange=entry.date>=start&&entry.date<=end;
      if(!inRange&&!entry.keys.some(key=>relevant.has(key)))continue;
      selectedEntries.push(entry);
      for(const key of entry.keys)relevant.add(key);
    }
    for(const {p,taskId,taskWhen,when,date:taskDate,current,t,batchRows} of selectedEntries.reverse()){
        const validationTask=taskForVersion(s,{...current,...p.taskSnapshots?.[taskId],enabled:current.enabled}),batches=[],fullBatches=[],fullBatchIndices=[],selectedIds=new Set(),done=new Set(recordedBatchIndices(s,p,taskId)),full=eligible(s,validationTask),selected=new Set(eligible(s,validationTask,scope).map(r=>r.id));
        for(const {i,ids,event,key} of batchRows){
          const completed=done.has(i);
          // Completed batches are evidence. Current membership, caps, manual
          // progress and duty edits must never erase their confirmed baseline.
          const allowed=completed?ids.map(id=>{const r=roleById.get(id);return r&&{...r,accountId:event?.roleAccounts?.[id]||r.accountId};}).filter(Boolean):ids.map(id=>full.find(r=>r.id===id)).filter(r=>{
            if(!r)return false;const progress=getProgress(s,validationTask,r,taskWhen),record=cdRecord(s,validationTask,r.id,taskWhen);
            return progress?.status!=='skipped'&&(usage.get(key(r.id))||0)<(progress?.target??validationTask.target)&&(!record||record.planId===p.id);
          });
          try{
            if(!completed){
              if(!validationTask.enabled)continue;
              if(validationTask.type==='team'||validationTask.partyRule==='daily5'){
                if(allowed.length!==ids.length)throw new Error('成员资格、跳过状态或 CD 已变化');
                if(['raid10','daily5'].includes(validationTask.partyRule))validateParty(partyTask(savedPartyTask(validationTask,p),p.teamConfigs?.[i]),allowed,raidCapacity(validationTask)===raidCapacity(s.tasks.find(t=>t.id===p.taskId))?(p.companionAssignments?.[i]||[]):partyCompanions(partyTask(savedPartyTask(validationTask,p),p.teamConfigs?.[i]),allowed)||[],s.config.concurrency);
                else if(!teamCandidates({...validationTask,runs:1},allowed,[],s.config.concurrency).teams.length)throw new Error('队伍已失效');
              }
              if(new Set(allowed.map(r=>r.accountId)).size!==allowed.length||allowed.length>Math.min(s.config.concurrency,validationTask.maxParallel))throw new Error('账号互斥或并行容量已变化');
            }
            if(!allowed.length)continue;
            for(const r of allowed)usage.set(key(r.id),(usage.get(key(r.id))||0)+1);
            fullBatches.push(allowed);fullBatchIndices.push(i);
            const scoped=completed?new Set(selectedRecordRoles(s,event||{roleIds:ids},scope)):selected;
            for(const r of allowed)if(scoped.has(r.id))selectedIds.add(r.id);batches.push(allowed);
          }catch(e){if(taskDate>=start&&taskDate<=end)warnings.push(t.name+'：'+e.message+'，该批次未计入预测');}
        }
        if(taskDate<start||taskDate>end)continue;
        const scopedTask={...t,enabled:true,prepare:batches.includes(fullBatches[0])?t.prepare:0,otherCost:batches.includes(fullBatches[0])?t.otherCost:0};
        const result=scopedPrediction(pricePrediction(s,t,calculateBatches(scopedTask,batches,pricingConfig(s,new Date(when))),new Date(when),fullBatches),selectedIds);
        rows.get(taskId).push(result);
        if(![scope.role,scope.account,scope.group].some(v=>Array.isArray(v)?v.length:!!v)&&fullBatches.length){
          const waves=dailyExecutionWaves(t,fullBatches,s.config);
          participation.push({planId:p.id,taskId,date:taskDate,startedAt:taskWhen,prepare:t.prepare||0,batchMinutes:t.minutes/t.efficiency,batchWaveIndices:fullBatches.map((_,i)=>waves.findIndex(w=>w.includes(i))),batchIndices:fullBatchIndices,onlinePerVisit:t.minutes/t.efficiency+t.onlineExtra,batches:fullBatches.map(batch=>batch.map(r=>({roleId:r.id,accountId:r.accountId}))),result});
        }
    }
    const tasks=s.tasks.filter(t=>t.enabled||rows.get(t.id)?.length).map(task=>({task,...sum(rows.get(task.id)||[],s.config),hasData:true}));
    let unassignedTargets=0;for(const [key,target]of targets)unassignedTargets+=Math.max(0,target-Math.max(manualCompleted.get(key)||0,usage.get(key)||0));
    globalThis.WorkbenchBoot?.timing?.('预测-总计',performance.now()-started);
    return {...sum(tasks,s.config),tasks,participation,hasData:true,unassignedTargets,forecastWarnings:[...new Set(warnings)],start,end};
  }
  function incomeRecords(s,start,end){return withTaskHistory(s,()=>incomeRecordsInHistory(s,start,end));}
  function incomeRecordsInHistory(s,start,end){
    const ownership=(e,r,ids)=>({roleAccounts:Object.fromEntries(ids.map(id=>[id,e.roleAccounts?.[id]||r?.roleAccounts?.[id]||s.roles.find(x=>x.id===id)?.accountId])),roleGroups:Object.fromEntries(ids.map(id=>[id,e.roleGroups?.[id]??r?.roleGroups?.[id]??s.accounts.find(a=>a.id===(r?.roleAccounts?.[id]||s.roles.find(x=>x.id===id)?.accountId))?.group??'']))});
    const wage=dateRows(s,'wageReceipts',()=>s.wageReceipts||[],start,end).map(e=>{const r=recordById(s,e.recordId),ids=e.roleId?[e.roleId]:r?.roleIds||[];return {...e,...ownership(e,r,ids),taskId:r?.taskId||'wage_income',roleIds:ids,gold:e.gold,minutes:0,onlineMinutes:0,otherCost:0,accountMinutes:{},financialEvent:true};});
    const sales=dateRows(s,'materialSales',()=>s.materialSales||[],start,end).map(e=>{const m=s.materials.find(m=>m.id===e.materialId),r=recordById(s,m.recordId),ids=e.roleId?[e.roleId]:r?.roleIds||s.roles.map(r=>r.id);return {...e,...ownership(e,r,ids),taskId:r?.taskId||'material_income',roleIds:ids,unallocated:!e.roleId&&!r,gold:e.quantity*e.unitGold-e.feeGold,minutes:0,onlineMinutes:0,otherCost:0,accountMinutes:{},financialEvent:true};});
    const expenses=dateRows(s,'ledger',()=>s.ledger,start,end).filter(e=>e.direction==='out'&&!e.linkedEventId&&(e.roiCost===true||e.category==='consumption'&&e.roiCost!==false)&&!['transfer','adjustment'].includes(e.category)).map(e=>{const r=recordById(s,e.recordId),ids=[e.roleId];return {...e,...ownership(e,r,ids),taskId:r?.taskId||'operating_cost',roleIds:ids,gold:0,goldCost:e.gold,snapshot:e.snapshot||{...s.config,saleRate:1,fee:0},minutes:0,onlineMinutes:0,otherCost:0,accountMinutes:{},financialEvent:true,expense:true};});
    const inherit=e=>{if(e.roleIds.length<=1||e.unallocated)return e;const source=recordById(s,e.recordId||(s.materials||[]).find(m=>m.id===e.materialId)?.recordId),parent=source&&allocatedRecord(s,source);if(!parent?.roleAllocations)return e;const batches=recordBatches(s,parent),weights=Object.fromEntries(e.roleIds.map(id=>[id,parent.allocationMethod==='manual'?parent.roleAllocations[id]?.gold||0:batches?batches.reduce((n,b)=>n+(b.includes(id)?1/b.length:0),0):1])),total=Object.values(weights).reduce((n,x)=>n+x,0);return {...e,allocationMethod:'manual',roleAllocations:Object.fromEntries(e.roleIds.map(id=>[id,{gold:e.gold*(total?weights[id]/total:1/e.roleIds.length),minutes:0,onlineMinutes:0,otherCost:0}]))};};
    return [...(start||end?recordsInRange(s,start,end):s.records),...completionRecords(s,start,end).filter(f=>f.measurements).map(partialMeasurementRecord)].map(r=>allocatedRecord(s,r)).concat(wage.map(inherit),sales.map(inherit),expenses);
  }
  function hasIndependentIncome(s,taskId){
    if(taskId==='material_income')return (s.materialSales||[]).some(e=>{
      const material=s.materials.find(m=>m.id===e.materialId);return !recordById(s,material?.recordId);
    });
    return s.ledger.some(e=>e.direction==='out'&&!e.linkedEventId&&(e.roiCost===true||e.category==='consumption'&&e.roiCost!==false)&&!['transfer','adjustment'].includes(e.category)&&!recordById(s,e.recordId));
  }
  function summary(s,start,end,scope={},mode='estimated'){return withTaskHistory(s,()=>summaryInHistory(s,start,end,scope,mode));}
  function summaryInHistory(s,start,end,scope={},mode='estimated'){
    if(mode==='estimated'){dates(start,end);return confirmedForecast(s,start,end,scope);}
    const ds=dates(start,end),actualRows=mode==='actual'?incomeRecords(s,start,end):[],estimateUsage=new Set(),actualTasks=mode==='actual'?[...s.tasks,...[{id:'material_income',name:'独立材料出售'},{id:'operating_cost',name:'未关联任务的经营费用'}].filter(t=>actualRows.some(r=>r.taskId===t.id)||hasIndependentIncome(s,t.id))]:s.tasks,perTask=actualTasks.filter(t=>t.enabled||mode==='actual').map(t=>{
      const list=mode==='actual'?actualRows.filter(r=>r.taskId===t.id&&r.date>=start&&r.date<=end).map(r=>scopedRecord(s,r,scope)).filter(Boolean).map(r=>recordResult(r,s.config)):ds.map(d=>{if(!t.dungeonId)return plan(s,t,d,scope);const key=id=>[id,cdKey(t),cycle(t,d)].join('|'),filtered={...t,roleIds:t.roleIds.filter(id=>!estimateUsage.has(key(id)))},result=plan(s,filtered,d,scope);for(const role of result.batches.flat())estimateUsage.add(key(role.id));return result;});
      return {task:t,...sum(list,s.config),hasData:mode!=='actual'||list.length>0};
    });
    const hasData=mode!=='actual'||actualRows.some(r=>r.date>=start&&r.date<=end&&inScope(s,r,scope));
    return {...sum(perTask,s.config),tasks:perTask,hasData,start,end};
  }
  // Calendar review uses confirmed execution only; completion facts and measurements
  // are reconciled by executionRecords, so measuring a fact never counts it twice.
  function reviewPeriod(date,unit='week'){
    if(!['week','month','quarter'].includes(unit)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(new Date(date+'T12:00:00+08:00').getTime())||dateKey(new Date(date+'T12:00:00+08:00'))!==date)throw new Error('周期日期无效');
    if(unit==='week'){const start=weekStart(date);return {start,end:addDays(start,6)};}
    const year=Number(date.slice(0,4)),month=Number(date.slice(5,7)),step=unit==='quarter'?3:1,first=unit==='quarter'?Math.floor((month-1)/3)*3+1:month;
    const start=year+'-'+String(first).padStart(2,'0')+'-01',next=dateKey(new Date(Date.UTC(year,first-1+step,1)));
    return {start,end:addDays(next,-1)};
  }
  function periodReview(s,start,end,scope={}){return withTaskHistory(s,()=>periodReviewInHistory(s,start,end,scope));}
  function periodReviewInHistory(s,start,end,scope={}){
    const rows=new Map(),active=new Set(),roles=new Set(),accounts=new Set(),cds=new Set(),daily=new Map(),roleRows=new Map();
    let batches=0,unknownBatches=0,unknownRoleRuns=0,roleRuns=0,pending=0,recordCount=0,raid10=0,raid25=0;
    for(const r of executionRecords(s,start,end)){const ids=selectedRecordRoles(s,r,scope);if(!ids.length)continue;recordCount++;
      const p=planById(s,r.planId),task={...(s.tasks.find(t=>t.id===r.taskId)||{}),...(p?.taskSnapshots?.[r.taskId]||{}),...(r.allocationTask||{})};
      // Prefer frozen dungeon identity and difficulty over today's edited template.
      const dungeonId=r.dungeonId||task.dungeonId,difficulty=r.difficulty||task.difficulty,raid=!!dungeonId||task.partyRule==='raid10',raidTask={...task,difficulty,...(r.difficulty?{raidSize:/^25/.test(r.difficulty)?25:10}:{})};
      const row=rows.get(r.taskId)||{id:r.taskId,name:task.name||'历史任务（名称待补）',batches:0,unknownBatches:0,roleRuns:0,cd:0,pending:0,kind:raid?(raidCapacity(raidTask)===25?'25 人副本':'10 人副本'):task.partyRule==='daily5'?'大战日常':task.period==='weekly'?'其他周常':task.period==='daily'?'其他日常':'其他任务'};
      const roster=recordBatches(s,r),count=roster?roster.filter(b=>b.some(id=>ids.includes(id))).length:ids.length===r.roleIds.length?Number(r.batches)||1:null;
      if(count===null){unknownBatches++;row.unknownBatches++;}else{batches+=count;row.batches+=count;}
      const visits=roster?roster.reduce((n,b)=>n+b.filter(id=>ids.includes(id)).length,0):ids.length;
      if(!roster&&Number(r.batches)>1)unknownRoleRuns++;roleRuns+=visits;row.roleRuns+=visits;active.add(r.date);ids.forEach(id=>{roles.add(id);accounts.add(recordAccount(s,r,id));});
      for(const id of ids){const entry=roleRows.get(id)||{role:s.roles.find(r=>r.id===id),roleRuns:0,cd:0,unknownRoleRuns:0,dates:new Set(),tasks:new Set()};entry.roleRuns+=roster?roster.filter(b=>b.includes(id)).length:1;entry.unknownRoleRuns+=!roster&&Number(r.batches)>1?1:0;entry.dates.add(r.date);entry.tasks.add(r.taskId);roleRows.set(id,entry);}
      const isPending=recordById(s,r.id)!==r||r.measurementStatus!=='confirmed'||r.incompleteMeasurement;if(isPending){pending++;row.pending++;}
      if(raid&&dungeonId)for(const id of ids){const key=[id,cdKey({dungeonId,difficulty}),r.cycle||cycle({...task,period:task.period||'weekly'},r.startedAt||r.date)].join('|');if(!cds.has(key)){cds.add(key);row.cd++;roleRows.get(id).cd++;if(raidCapacity(raidTask)===25)raid25++;else raid10++;}}
      rows.set(r.taskId,row);const d=daily.get(r.date)||{date:r.date,batches:0,roleRuns:0,unknownBatches:0};d.batches+=count||0;d.roleRuns+=visits;d.unknownBatches+=count===null?1:0;daily.set(r.date,d);
    }
    const types=new Map();for(const row of rows.values()){const group=types.get(row.kind)||{name:row.kind,roleRuns:0,batches:0,taskCount:0,cd:0};for(const key of ['roleRuns','batches','cd'])group[key]+=row[key];group.taskCount++;types.set(row.kind,group);}
    return {batches,unknownBatches,unknownRoleRuns,roleRuns,pending,recordCount,types:[...types.values()].sort((a,b)=>b.roleRuns-a.roleRuns),roleDetails:[...roleRows.values()].map(r=>({...r,activeDays:r.dates.size,taskCount:r.tasks.size,dates:[...r.dates],tasks:[...r.tasks]})).sort((a,b)=>b.roleRuns-a.roleRuns||a.role.id.localeCompare(b.role.id)),raid10,raid25,activeDays:active.size,roles:roles.size,accounts:accounts.size,tasks:[...rows.values()].sort((a,b)=>b.roleRuns-a.roleRuns||a.name.localeCompare(b.name)),daily:[...daily.values()].sort((a,b)=>a.date.localeCompare(b.date))};
  }
  // Attribution follows the existing financial allocation contract; unknown shares
  // never become a zero-income role or an invented equal split.
  // Lightweight best net-hour role for the overview hero; does not build the
  // full review analysis (weekday rhythm, task efficiency, quality metrics).
  function topHourlyRole(s,start,end,scope={}){
    const totals=new Map();
    for(const r of recordsInRange(s,start,end)){
      const ids=selectedRecordRoles(s,r,scope);if(!ids.length)continue;
      const allocations=r.roleAllocations||{},gold=r.gold||0,minutes=r.minutes||0;
      for(const id of ids){const a=allocations[id];const row=totals.get(id)||{id,gold:0,minutes:0};row.gold+=a?Number(a.gold)||0:gold/ids.length;row.minutes+=a?Number(a.minutes)||0:minutes/ids.length;totals.set(id,row);}
    }
    const candidates=[...totals.values()].filter(x=>x.minutes>0).sort((a,b)=>b.gold/(b.minutes/60)-a.gold/(a.minutes/60)).slice(0,8);
    let best=null;
    for(const candidate of candidates){const v=summary(s,start,end,{...scope,role:candidate.id},'actual');if(v.hasData&&v.hourly!=null&&(!best||v.hourly>best.hourly))best={role:s.roles.find(r=>r.id===candidate.id),hourly:v.hourly,net:v.net,netGold:v.netGold,minutes:v.minutes};}
    return best;
  }

  function reviewAnalysis(s,start,end,scope={}){return withTaskHistory(s,()=>reviewAnalysisInHistory(s,start,end,scope));}
  function reviewAnalysisInHistory(s,start,end,scope={}){
    const execution=periodReview(s,start,end,scope),income=summary(s,start,end,scope,'actual'),byRole=new Map(execution.roleDetails.map(r=>[r.role.id,{...r,gold:0,net:0,netGold:0,minutes:0,hasGold:false,hasTime:false,incomplete:false,unallocated:0}]));
    let unallocated=0,legacy=0,missingGold=0;const efficiencyRows=new Map();
    const ensure=id=>{if(!byRole.has(id))byRole.set(id,{role:s.roles.find(r=>r.id===id),roleRuns:0,activeDays:0,taskCount:0,cd:0,unknownRoleRuns:0,gold:0,net:0,netGold:0,minutes:0,hasGold:false,hasTime:false,incomplete:false,unallocated:0});return byRole.get(id);};
    for(const r of incomeRecords(s,start,end)){
      if(r.date<start||r.date>end)continue;
      const ids=selectedRecordRoles(s,r,scope);if(!ids.length){if(r.unallocated&&![scope.account,scope.role,scope.group].some(v=>Array.isArray(v)?v.length:!!v))unallocated++;continue;}
      const complete=(r.measurementStatus==='confirmed'||r.financialEvent)&&!r.incompleteMeasurement,whole=complete?scopedRecord(s,r,scope):null;if(whole){const list=efficiencyRows.get(r.taskId)||[];list.push(recordResult(whole,s.config));efficiencyRows.set(r.taskId,list);}
      let unresolved=false;const goldKnown=!r.incompleteMeasurement||r.measurements?.gold!=null,timeKnown=!r.incompleteMeasurement||r.measurements?.minutes!=null;
      if(!r.financialEvent&&r.measurementStatus!=='confirmed')legacy++;if(!goldKnown)missingGold++;
      for(const id of ids){const role=ensure(id),scoped=scopedRecord(s,r,{...scope,role:id});if(!scoped){role.unallocated++;role.incomplete=true;unresolved=true;continue;}
        const result=recordResult(scoped,s.config);if(goldKnown){role.gold+=result.gold;role.hasGold=true;}else role.incomplete=true;
        if(timeKnown&&(!r.financialEvent||r.measurements)){role.minutes+=result.minutes;role.hasTime=true;}
        if(result.incompleteMeasurement||result.net==null)role.incomplete=true;else{role.net+=result.net;role.netGold+=result.netGold||0;}
      }
      if(unresolved)unallocated++;
    }
    const roles=[...byRole.values()].map(r=>({...r,net:r.incomplete?null:r.net,hourlyGold:!r.incomplete&&r.hasTime&&r.minutes>0?r.netGold/(r.minutes/60):null}));
    const roleIncome=roles.filter(r=>r.hasGold).sort((a,b)=>b.gold-a.gold||a.role.id.localeCompare(b.role.id)),roleActivity=roles.filter(r=>r.roleRuns).sort((a,b)=>b.roleRuns-a.roleRuns||b.activeDays-a.activeDays||a.role.id.localeCompare(b.role.id)),attributedGold=roleIncome.reduce((n,r)=>n+r.gold,0),positiveGold=roleIncome.reduce((n,r)=>n+Math.max(0,r.gold),0);
    const weekdays=Array.from({length:7},(_,i)=>({name:['周一','周二','周三','周四','周五','周六','周日'][i],roleRuns:0,days:0,average:0}));for(const d of dates(start,end)){const row=weekdays[(weekday(d)+6)%7];row.days++;row.roleRuns+=execution.daily.find(r=>r.date===d)?.roleRuns||0;}for(const row of weekdays)row.average=row.days?row.roleRuns/row.days:0;
    const taskEfficiency=[...efficiencyRows].map(([id,rows])=>({task:s.tasks.find(t=>t.id===id)||{id,name:'历史任务（名称待补）'},...sum(rows,s.config)})).filter(t=>t.minutes>0&&Number.isFinite(t.hourlyGold)&&!t.incompleteMeasurement).sort((a,b)=>b.hourlyGold-a.hourlyGold),coverage=execution.recordCount?(execution.recordCount-execution.pending)/execution.recordCount*100:null;
    return {execution,income,roles,roleIncome,roleActivity,weekdays,taskEfficiency,attributedGold,unallocated,missingGold,legacy,coverage,top3IncomeShare:positiveGold?roleIncome.slice(0,3).reduce((n,r)=>n+Math.max(0,r.gold),0)/positiveGold*100:null,averageRuns:execution.roles?execution.roleRuns/execution.roles:null};
  }
  function confirmMeasurements(s,recordId,values){
    const original=s.records.find(r=>r.id===recordId);if(!original)throw new Error('实测记录已不存在');
    let next=clone(original);for(const key of ['gold','minutes','onlineMinutes','otherCost']){if(values[key]==null||values[key]==='')throw new Error('请补齐金额、耗时与成本，已知为零请填 0');next[key]=number(values[key],key);}
    const online={},accountMinutes={};for(const id of next.roleIds){const raw=values.roleOnlineMinutes?.[id];if(raw==null||raw==='')throw new Error('请补齐每个角色的参与分钟');online[id]=number(raw,'角色参与分钟');const account=recordAccount(s,next,id);accountMinutes[account]=(accountMinutes[account]||0)+online[id];}
    if(Math.abs(Object.values(online).reduce((n,v)=>n+v,0)-next.onlineMinutes)>1e-6)throw new Error('角色参与分钟合计须等于账号总在线分钟');
    if(!['preserve','task','none'].includes(values.allocation))throw new Error('请选择收益归属方式');
    if(values.allocation==='preserve'&&['gold','minutes','otherCost'].some(k=>Math.abs(next[k]-(original[k]||0))>1e-6))throw new Error('金额或操作时间改变后，请重新选择按任务归属或暂不分配');
    next.roleOnlineMinutes=online;next.accountMinutes=accountMinutes;next.onlineAllocationMethod='manual';
    if(next.billableAccountMinutes){const billable={},covered={};for(const [id,m]of Object.entries(accountMinutes)){const old=original.accountMinutes?.[id]||0;if(!old&&m)throw new Error('历史计费分钟缺少基线，请先核对账号参与时间');const ratio=old?(original.billableAccountMinutes[id]||0)/old:0;billable[id]=m*ratio;covered[id]=m-billable[id];}next.billableAccountMinutes=billable;next.coveredAccountMinutes=covered;next.roleBillableMinutes=Object.fromEntries(next.roleIds.map(id=>{const a=recordAccount(s,next,id);return [id,online[id]*(accountMinutes[a]?billable[a]/accountMinutes[a]:0)];}));next.roleCoveredMinutes=Object.fromEntries(next.roleIds.map(id=>[id,online[id]-next.roleBillableMinutes[id]]));}
    next.measurementStatus='confirmed';delete next.incompleteMeasurement;next.measurements={gold:next.gold,minutes:next.minutes,onlineMinutes:next.onlineMinutes,otherCost:next.otherCost};
    if(values.allocation==='task'){next.allocationMethod='task';delete next.roleAllocations;next=allocatedRecord(s,next);}else if(values.allocation==='none'){next.allocationMethod='manual-none';delete next.roleAllocations;}else if(next.roleAllocations)for(const id of next.roleIds)if(next.roleAllocations[id])next.roleAllocations[id].onlineMinutes=online[id];
    next.measurementConfirmedAt=new Date().toISOString();return next;
  }
  // Compare only confirmed, fully measured batches against their saved task
  // definition. No template-only forecasts or unmatched records enter a delta.
  function matchedTaskComparison(s,start,end,scope={}){return withTaskHistory(s,()=>matchedTaskComparisonInHistory(s,start,end,scope));}
  function matchedTaskComparisonInHistory(s,start,end,scope={}){
    const groups=new Map(),excluded=[];
    for(const raw of recordsInRange(s,start,end)){
      if(raw.date<start||raw.date>end||!selectedRecordRoles(s,raw,scope).length)continue;
      const p=s.plans.find(p=>p.id===raw.planId),t=p?.taskSnapshots?.[raw.taskId],actual=scopedRecord(s,allocatedRecord(s,raw),scope);
      const indices=raw.planBatchIndices||p?.batches?.map((_,i)=>i);
      if(raw.measurementStatus!=='confirmed'||raw.incompleteMeasurement||!actual||!p||!t||!indices?.length||indices.some(i=>!p.batches[i])){excluded.push(raw.id);continue;}
      // Legacy whole-plan rows are usable only when their roster is known.
      const roster=recordBatches(s,raw);if(!roster||roster.length!==indices.length||indices.some((index,i)=>p.batches[index].length!==roster[i].length||p.batches[index].some(id=>!roster[i].includes(id)))||raw.roleIds.some(id=>recordAccount(s,raw,id)!==s.roles.find(r=>r.id===id)?.accountId)){excluded.push(raw.id);continue;}
      const key=p.id+'|'+raw.taskId,g=groups.get(key)||{p,t,ids:new Set(),indices:new Set(),actual:[],recordIds:[],invalid:false};
      if(indices.some(i=>g.indices.has(i)))g.invalid=true;
      indices.forEach(i=>g.indices.add(i));selectedRecordRoles(s,raw,scope).forEach(id=>g.ids.add(id));g.actual.push(recordResult(actual,s.config));g.recordIds.push(raw.id);groups.set(key,g);
    }
    const tasks=new Map();
    for(const g of groups.values()){
      if(g.invalid){excluded.push(...g.recordIds);continue;}
      const batches=[...g.indices].sort((a,b)=>a-b).map(i=>g.p.batches[i].map(id=>s.roles.find(r=>r.id===id)).filter(Boolean));
      if(batches.some((b,i)=>b.length!==g.p.batches[[...g.indices].sort((a,b)=>a-b)[i]].length)){excluded.push(...g.recordIds);continue;}
      const at=new Date(instant(planStart(s,g.p,g.t.id))),task={...historicalRewardTask(taskForVersion(s,g.t),s.config),prepare:g.indices.has(0)?g.t.prepare:0,otherCost:g.indices.has(0)?g.t.otherCost:0};
      try{
        const predicted=scopedPrediction(pricePrediction(s,task,calculateBatches(task,batches,pricingConfig(s,at)),at,batches),g.ids),actual=sum(g.actual,s.config);
        if(predicted.incompleteMeasurement||actual.incompleteMeasurement||!Number.isFinite(predicted.net)||!Number.isFinite(actual.net))throw new Error('incomplete');
        const row=tasks.get(task.id)||{task:g.t,predicted:[],actual:[],batches:0,records:0};row.predicted.push(predicted);row.actual.push(actual);row.batches+=g.indices.size;row.records+=g.recordIds.length;tasks.set(task.id,row);
      }catch{excluded.push(...g.recordIds);}
    }
    return {rows:[...tasks.values()].map(r=>({...r,predicted:sum(r.predicted,s.config),actual:sum(r.actual,s.config)})),excluded:[...new Set(excluded)]};
  }
  // Matrix cells describe evidence, not inferred play or eligibility.
  function executionMatrix(s,start,end,scope={}){return withTaskHistory(s,()=>executionMatrixInHistory(s,start,end,scope));}
  function executionMatrixInHistory(s,start,end,scope={}){
    const cells=new Map(),put=(role,date)=>{const key=role+'|'+date;if(!cells.has(key))cells.set(key,{roleId:role,date,done:0,pending:0,unmeasured:0,recordIds:[],plans:[]});return cells.get(key);};
    for(const r of executionRecords(s,start,end)){
      const roster=recordBatches(s,r),unmeasured=recordById(s,r.id)!==r||r.measurementStatus!=='confirmed'||r.incompleteMeasurement;
      for(const id of selectedRecordRoles(s,r,scope)){const cell=put(id,r.date);cell.done+=roster?roster.filter(b=>b.includes(id)).length:1;cell.unmeasured+=unmeasured?1:0;cell.recordIds.push(r.id);}
    }
    const ids=new Set(s.roles.filter(r=>scopeMatches(r.id,scope.role)&&scopeMatches(r.accountId,scope.account)&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group)).map(r=>r.id));
    const occurrences=()=>s.plans.filter(p=>!p.cancelled).flatMap(p=>(p.routeTaskIds||[p.taskId]).map(taskId=>({p,taskId,date:dateKey(new Date(planStart(s,p,taskId)))})));
    for(const {p,taskId,date} of dateRows(s,'plannedOccurrences',occurrences,start,end)){
      for(const i of pendingBatchIndices(s,p,taskId))for(const id of p.batches[i])if(ids.has(id)){const cell=put(id,date);cell.pending++;cell.plans.push({planId:p.id,taskId,index:i});}
    }
    return {days:dates(start,end),cells:[...cells.values()]};
  }
  function completion(s,start,end,scope={}){return withTaskHistory(s,()=>completionInHistory(s,start,end,scope));}
  function completionInHistory(s,start,end,scope={}){
    let total=0,done=0;const seen=new Set(),lookups=new Map(),roles=new Map();
    // Build each task/cycle lookup once instead of rescanning all history for every role/day.
    for(const d of dates(start,end))for(const t of s.tasks.filter(t=>t.enabled&&t.days.includes(weekday(d)))){
      const period=cycleLookup(s,t,d),key=cdKey(t),cacheKey=t.id+'|'+period;
      if(!roles.has(t.id))roles.set(t.id,eligible(s,t,scope));
      if(!lookups.has(cacheKey)){
        const lookup={period,manual:new Map(),records:new Map()};
        for(const p of progressForCycle(s,key,period))if(!lookup.manual.has(p.roleId))lookup.manual.set(p.roleId,p);
        for(const x of cycleRecords(s,t,period))for(const id of new Set(x.roleIds)){if(!lookup.records.has(id))lookup.records.set(id,[]);lookup.records.get(id).push(x);}
        lookups.set(cacheKey,lookup);
      }
      for(const r of roles.get(t.id)){
        const unique=[r.id,key,period].join('|');if(seen.has(unique))continue;seen.add(unique);
        const p=effectiveProgress(s,t,r,d,lookups.get(cacheKey)),target=p.target;if(p?.status==='skipped')continue;
        total+=target;done+=Math.min(target,p?.completed||(cdRecord(s,t,r.id,d)?1:0));
      }
    }
    return {total,done,rate:total?done/total*100:null};
  }
  function cashSummary(s,start,end) {const list=dateRows(s,'cash',()=>s.cash,start,end),income=list.filter(c=>c.type==='income').reduce((n,c)=>n+c.amount,0),expense=list.filter(c=>c.type==='expense').reduce((n,c)=>n+c.amount,0);return {income,expense,net:income-expense,roi:expense?((income-expense)/expense*100):null,hasData:list.length>0};}
  function budget(s,summary) {return s.accounts.filter(a=>a.enabled!==false).map(a=>{
    const minutes=summary.accountMinutes[a.id]||0,monthly=a.billingType==='monthly',known=Object.prototype.hasOwnProperty.call(summary.billableAccountMinutes||{},a.id),expiry=a.monthlyExpiresAt?Date.parse(a.monthlyExpiresAt):null;
    const covered=known?summary.coveredAccountMinutes?.[a.id]||0:monthly&&expiry>instant(summary.start||dateKey())&&(!summary.end||expiry>=instant(summary.end)+12*3600000)?minutes:0;
    const billable=known?summary.billableAccountMinutes[a.id]:minutes-covered,balanceExpired=!!a.balanceExpiry&&a.balanceExpiry<(summary.start||dateKey()),balance=balanceExpired?0:a.balance||0,gap=Math.max(0,billable-balance),packs=Math.ceil(gap/s.config.cardMinutes);
    const unknown=monthly?expiry===null||!known&&billable>0||billable>0&&(a.balanceExpiry===undefined||a.balance===undefined):a.balanceExpiry===undefined||a.balance===undefined;
    return {account:a,minutes,coveredMinutes:covered,billableMinutes:billable,balance,gap,packs,cash:packs*s.config.cardPrice*s.config.discount,left:balance+packs*s.config.cardMinutes-billable,unknown,expired:monthly?expiry!==null&&expiry<=instant(summary.start||dateKey()):balanceExpired,monthly};
  });}
  function balance(s,r) {const events=historyLookup(s,'confirmedGoldEvents',()=>confirmedGoldEvents(s.plans&&s.records?s:{...s,plans:s.plans||[],records:s.records||[]})).filter(e=>e.roleId===r.id&&(!r.openingGoldDate||e.date>=r.openingGoldDate)),delta=events.reduce((n,e)=>n+e.amount,0),expected=r.openingGold==null?null:r.openingGold+delta;return {expected,observed:r.observedGold,unexplained:expected===null||r.observedGold==null?null:r.observedGold-expected};}
  // Resource observations are facts; differences are derived and never booked as income.
  function resourceBatches(s,scope={}) {
    const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00+08:00'))&&dateKey(new Date(d+'T12:00:00+08:00'))===d;
    const roles=s.roles.filter(r=>scopeMatches(r.id,scope.role)&&scopeMatches(r.accountId,scope.account)&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group)),ids=new Set(s.roles.map(r=>r.id)),observations=[];
    const add=(x,order)=>{if(!ids.has(x.roleId)||x.gold==null||!Number.isFinite(Number(x.gold))||Number(x.gold)<0||!validDate(x.date))return;const at=x.capturedAt||x.date+'T12:00:00+08:00';if(!Number.isFinite(Date.parse(at)))return;observations.push({...x,gold:Number(x.gold),at,time:Date.parse(at),order,precision:x.capturedAt?'instant':'date'});};
    // Import archives retain all recognized numeric resources, not only gold.
    for(const [i,a]of (s.sourceArchives||[]).entries())for(const row of a.rows||[]){const values=Object.fromEntries(Object.entries(row.changes||{}).map(([k,v])=>[k,v.after]));if(values.observedGold!=null)add({id:a.id+'_'+row.roleId,roleId:row.roleId,gold:values.observedGold,date:a.date,capturedAt:a.capturedAt,importedAt:a.updatedAt,source:'截图',resources:values},i);}
    for(const [i,x]of (s.balanceSnapshots||[]).entries())add(x,(s.sourceArchives||[]).length+i);
    for(const r of s.roles){if(r.observedGold!=null&&r.observedDate&&!observations.some(x=>x.roleId===r.id&&x.date===r.observedDate))add({id:'current_'+r.id,roleId:r.id,gold:r.observedGold,date:r.observedDate,source:'历史角色观测'},-1);if(r.openingGold!=null&&r.openingGoldDate&&!observations.some(x=>x.roleId===r.id&&x.date===r.openingGoldDate))add({id:'opening_'+r.id,roleId:r.id,gold:r.openingGold,date:r.openingGoldDate,source:'已注明日期的期初'},-2);}
    const unique=new Map();for(const x of observations.sort((a,b)=>(Date.parse(a.importedAt)||0)-(Date.parse(b.importedAt)||0)||a.order-b.order)){const key=x.roleId+'|'+x.time,old=unique.get(key);unique.set(key,{...old,...x,resources:{...(old?.resources||{}),...(x.resources||{})}});}
    const groups=new Map();for(const x of unique.values()){const key=x.precision==='date'?x.date:x.at;let batch=groups.get(key);if(!batch){batch={id:key,time:x.time,date:x.date,at:x.at,precision:x.precision,observations:[]};groups.set(key,batch);}batch.observations.push(x);}
    return [...groups.values()].sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id)).map(b=>({...b,observations:b.observations.filter(x=>roles.some(r=>r.id===x.roleId))}));
  }
  // Period reports use observed balances, never task forecasts or inferred income.
  function resourceRange(s,start,end,scope={}) {
    const batches=resourceBatches(s,scope),observations=batches.flatMap(b=>b.observations).sort((a,b)=>a.time-b.time);
    const rows=s.roles.filter(r=>scopeMatches(r.id,scope.role)&&scopeMatches(r.accountId,scope.account)&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group)).map(role=>{
      const history=observations.filter(x=>x.roleId===role.id),before=history.filter(x=>x.date<=start).at(-1),now=history.filter(x=>x.date>=start&&x.date<=end).at(-1),comparable=!!before&&!!now&&now.time>before.time;
      return {role,before,now,comparable,delta:comparable?now.gold-before.gold:null,status:!now?'期内未采集':!before?'缺少期初观测':!comparable?'仅一次观测':''};
    });
    rows.sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||a.role.name.localeCompare(b.role.name));
    const valid=rows.filter(r=>r.comparable);
    return {rows,count:valid.length,total:rows.length,delta:valid.length?valid.reduce((n,r)=>n+r.delta,0):null,opening:valid.length?valid.reduce((n,r)=>n+r.before.gold,0):null,closing:valid.length?valid.reduce((n,r)=>n+r.now.gold,0):null};
  }
  function confirmedGoldEvents(s) {
    const events=[],seen=new Set();
    for(const e of s.ledger||[]){const key=e.linkedEventId||e.eventKey||e.id;if(key&&seen.has(key+'|'+e.roleId+'|'+e.direction))continue;if(key)seen.add(key+'|'+e.roleId+'|'+e.direction);events.push({...e,amount:e.direction==='in'?e.gold:-e.gold});}
    const add=(e,roleId,gold)=>{if(roleId&&!events.some(x=>x.roleId===roleId&&(x.id===e.id||x.linkedEventId===e.id||x.recordId===e.id&&x.direction==='in')))events.push({id:e.id,roleId,date:e.date,capturedAt:e.receivedAt,amount:gold,category:'reward',source:'已确认执行',recordId:e.id});};
    for(const r of (s.records||[]).map(r=>allocatedRecord(s,r)))if(r.measurementStatus==='confirmed'){if(r.roleAllocations)for(const [id,a]of Object.entries(r.roleAllocations))add(r,id,a.gold);else if(r.roleIds.length===1)add(r,r.roleIds[0],r.gold);}
    for(const f of completionRecords(s))if(f.measurements?.gold!=null){const r=allocatedRecord(s,partialMeasurementRecord(f));if(r.roleAllocations)for(const [id,a]of Object.entries(r.roleAllocations))add(f,id,a.gold);else if(f.roleIds.length===1)add(f,f.roleIds[0],f.measurements.gold);}
    if(s.wageReceipts?.length||s.materialSales?.length){const ids=new Set([...(s.wageReceipts||[]),...(s.materialSales||[])].map(e=>e.id));for(const e of incomeRecords(s).filter(e=>ids.has(e.id))){if(e.roleAllocations)for(const [id,a]of Object.entries(e.roleAllocations))add(e,id,a.gold);else if(e.roleIds.length===1)add(e,e.roleIds[0],e.gold);}}
    return events;
  }
  function resourceDateRange(mode,date,end=date) {
    const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00+08:00'))&&dateKey(new Date(d+'T12:00:00+08:00'))===d;
    if(!valid(date)||(mode==='custom'&&!valid(end)))throw new Error('请选择有效日期');
    let start=date;
    if(mode==='week'){const day=new Date(date+'T00:00:00Z').getUTCDay();start=addDays(date,-((day+6)%7));end=addDays(start,6);}
    else if(mode==='month'){start=date.slice(0,7)+'-01';end=addDays(dateKey(new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7)),1))),-1);}
    else if(mode==='day')end=date;
    else if(mode!=='custom')throw new Error('未知日期周期');
    if(start>end)throw new Error('开始日期不能晚于结束日期');
    return {start,end,mode};
  }
  function resourcePeriod(s,scope={},batchId='',sort='delta',range=null) {
    if(range)range=resourceDateRange('custom',range.start,range.end);
    const batches=resourceBatches(s,scope),index=range?batches.findLastIndex(b=>b.date<=range.end):batchId?batches.findIndex(b=>b.id===batchId):batches.length-1,current=batches[index],previous=batches[index-1],events=confirmedGoldEvents(s);
    const roles=s.roles.filter(r=>scopeMatches(r.id,scope.role)&&scopeMatches(r.accountId,scope.account)&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group));
    const histories=new Map();if(range)for(const b of batches)for(const x of b.observations){if(!histories.has(x.roleId))histories.set(x.roleId,[]);histories.get(x.roleId).push(x);}
    const rows=roles.map(role=>{const history=histories.get(role.id)||[],now=range?history.filter(x=>x.date>=range.start&&x.date<=range.end).at(-1):current?.observations.find(x=>x.roleId===role.id),before=range?history.filter(x=>x.date<range.start).at(-1):previous?.observations.find(x=>x.roleId===role.id),older=range?undefined:batches.slice(0,index).flatMap(b=>b.observations).filter(x=>x.roleId===role.id).at(-1),baseline=before||older,comparable=!!now&&!!before&&now.time>before.time,delta=now&&baseline?now.gold-baseline.gold:null,intervalApprox=!!now&&!!baseline&&(now.precision==='date'||baseline.precision==='date'),days=now&&baseline?(intervalApprox?(Date.parse(now.date)-Date.parse(baseline.date))/86400000:(now.time-baseline.time)/86400000):null;
      // Date-only events on boundary dates are ambiguous; keep them separate.
      const included=[],uncertain=[];if(now&&baseline)for(const e of events.filter(e=>e.roleId===role.id)){if(e.capturedAt){const t=Date.parse(e.capturedAt);if(t>baseline.time&&t<=now.time)included.push(e);}else if(e.date>baseline.date&&e.date<now.date)included.push(e);else if(e.date===baseline.date||e.date===now.date)uncertain.push(e);}
      const known=included.reduce((n,e)=>n+e.amount,0),resources=Object.entries(now?.resources||{}).filter(([k,v])=>k!=='observedGold'&&typeof v==='number'&&typeof baseline?.resources?.[k]==='number').map(([key,value])=>({key,value,delta:value-baseline.resources[key]}));
      return {role,now,before:baseline,comparable,crossPeriod:!!now&&!before&&!!older,delta,days,intervalApprox,daily:days>0?delta/days:null,rate:baseline?.gold>0&&delta!=null?delta/baseline.gold*100:null,known,unexplained:delta==null?null:delta-known,uncertain,included,resources};});
    const comparable=rows.filter(r=>r.comparable),base=comparable.reduce((n,r)=>n+r.before.gold,0),delta=comparable.reduce((n,r)=>n+r.delta,0),known=comparable.reduce((n,r)=>n+r.known,0);
    rows.sort((a,b)=>(sort==='balance'?(b.now?.gold??-Infinity)-(a.now?.gold??-Infinity):sort==='rate'?(b.rate??-Infinity)-(a.rate??-Infinity):sort==='daily'?(b.daily??-Infinity)-(a.daily??-Infinity):(b.comparable?b.delta:-Infinity)-(a.comparable?a.delta:-Infinity))||a.role.name.localeCompare(b.role.name));
    const accounts=s.accounts.filter(a=>rows.some(r=>r.role.accountId===a.id)).map(account=>{const list=rows.filter(r=>r.role.accountId===account.id),valid=list.filter(r=>r.comparable);return {account,rows:list,delta:valid.reduce((n,r)=>n+r.delta,0),count:valid.length};}).sort((a,b)=>b.delta-a.delta);
    return {range,batches,index,current,previous,rows,accounts,count:comparable.length,total:roles.length,balance:rows.reduce((n,r)=>n+(r.now?.gold||0),0),collected:rows.filter(r=>r.now).length,delta:comparable.length?delta:null,rate:base?delta/base*100:null,known,unexplained:comparable.length?delta-known:null};
  }
  // Snapshot-led asset reports. Last-known inventory and comparable movement are
  // deliberately separate: missing observations are never zero or income.
  function goldDateRange(mode,anchor=dateKey(),start=anchor,end=anchor) {
    const day=d=>resourceDateRange('day',d).start;
    if(mode==='batch'||mode==='all')return null;
    let first,last;
    if(mode==='week'||mode==='last-week'){first=weekStart(day(anchor));if(mode==='last-week')first=addDays(first,-7);last=addDays(first,6);}
    else if(mode==='month'||mode==='last-month'){first=day(anchor).slice(0,7)+'-01';if(mode==='last-month')first=addDays(first,-1).slice(0,7)+'-01';last=resourceDateRange('month',first).end;}
    else if(mode==='day'){first=last=day(anchor);}
    else if(mode==='custom'){first=start;last=end;}
    else throw new Error('未知金币统计周期');
    const parse=(value,closing)=>{
      if(/^\d{4}-\d{2}-\d{2}$/.test(value)){day(value);return Date.parse(value+'T00:00:00+08:00')+(closing?86400000-1:0);}
      if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new Error('请选择有效采集时间');
      day(value.slice(0,10));const time=Date.parse(value+':00+08:00');
      if(!Number.isFinite(time)||Number(value.slice(11,13))>23||Number(value.slice(14,16))>59)throw new Error('请选择有效采集时间');
      return time+(closing?59999:0);
    };
    const startTime=parse(first,false),endTime=parse(last,true);
    if(startTime>endTime)throw new Error('开始时间不能晚于结束时间');
    return {start:first,end:last,startTime,endTime,precise:first.includes('T')||last.includes('T')};
  }
  function goldAssetReport(s,{scope={},mode='batch',batchId='',baselineId='',range=null}={}) {
    const roles=s.roles.filter(r=>scopeMatches(r.id,scope.role)&&scopeMatches(r.accountId,scope.account)&&(!scope.group||s.accounts.find(a=>a.id===r.accountId)?.group===scope.group));
    // Keep the global collection nodes when narrowing scope. Filtering an account
    // must not silently replace the user's chosen collection interval.
    const ids=new Set(roles.map(r=>r.id)),batches=resourceBatches(s).map(b=>({...b,observations:b.observations.filter(x=>ids.has(x.roleId))}));
    if(range)range=goldDateRange('custom',dateKey(),range.start,range.end);
    const index=batchId?batches.findIndex(b=>b.id===batchId):batches.length-1,current=batches[index],previous=baselineId?batches.find(b=>b.id===baselineId):batches[index-1];
    if(mode==='batch'&&batchId&&index<0)throw new Error('所选结束采集不存在，请重新选择');
    if(mode==='batch'&&baselineId&&(!previous||!current||previous.time>=current.time))throw new Error('起始采集必须早于结束采集');
    const endTime=range?.endTime??(mode==='all'?Infinity:current?.time??Infinity),startTime=range?.startTime??(mode==='all'?-Infinity:previous?.time??current?.time??-Infinity);
    const histories=new Map(roles.map(r=>[r.id,[]]));
    for(const b of batches)for(const x of b.observations)histories.get(x.roleId).push(x);
    const events=confirmedGoldEvents(s),dayStart=d=>Date.parse(d+'T00:00:00+08:00');
    const beforeEnd=x=>x.precision==='date'&&range?dayStart(x.date)+86400000-1<=endTime:x.time<=endTime;
    const inRange=x=>x.precision==='date'?(dayStart(x.date)>=startTime&&dayStart(x.date)+86400000-1<=endTime):(x.time>=startTime&&x.time<=endTime);
    const rows=roles.map(role=>{
      const history=histories.get(role.id),knownHistory=history.filter(beforeEnd),latest=knownHistory.at(-1);
      let now,before;
      if(mode==='batch'){now=current?.observations.find(x=>x.roleId===role.id);before=previous?.observations.find(x=>x.roleId===role.id);}
      else if(mode==='all'){before=knownHistory.length>1?knownHistory[0]:undefined;now=latest;}
      else{now=history.filter(inRange).at(-1);before=history.filter(x=>x.precision==='date'?dayStart(x.date)+86400000-1<startTime:x.time<=startTime).at(-1);}
      const comparable=!!now&&!!before&&now.time>before.time&&(now.date!==before.date||now.precision==='instant'&&before.precision==='instant'),delta=comparable?now.gold-before.gold:null,included=[],uncertain=[];
      if(comparable)for(const e of events.filter(e=>e.roleId===role.id)){
        if(e.capturedAt&&before.precision==='instant'&&now.precision==='instant'){const t=Date.parse(e.capturedAt);if(t>before.time&&t<=now.time)included.push(e);}
        else if(e.date>before.date&&e.date<now.date)included.push(e);
        else if(e.date===before.date||e.date===now.date)uncertain.push(e);
      }
      const known=included.reduce((n,e)=>n+e.amount,0),days=comparable?(now.time-before.time)/86400000:null;
      return {role,history,latest,now,before,comparable,delta,known,included,uncertain,unexplained:comparable?delta-known:null,days,daily:days>0?delta/days:null,rate:comparable&&before.gold>0?delta/before.gold*100:null,intervalApprox:!!before&&(before.precision==='date'||now?.precision==='date'),crossBoundary:comparable&&!!range&&before.time<startTime,stale:!!latest&&!now,status:!latest?'尚未采集':!now?'期内未采集':!before?(history.some(x=>x.time<now.time)?'缺少起始采集':'首次基线'):!comparable?'采集时刻待补':''};
    });
    const summarize=list=>{const valid=list.filter(r=>r.comparable),collected=list.filter(r=>r.latest),opening=valid.reduce((n,r)=>n+r.before.gold,0),delta=valid.length?valid.reduce((n,r)=>n+r.delta,0):null;return {total:list.length,collected:collected.length,count:valid.length,balance:collected.length?collected.reduce((n,r)=>n+r.latest.gold,0):null,opening:valid.length?opening:null,closing:valid.length?valid.reduce((n,r)=>n+r.now.gold,0):null,delta,rate:opening?delta/opening*100:null,known:valid.reduce((n,r)=>n+r.known,0),unexplained:valid.length?valid.reduce((n,r)=>n+r.unexplained,0):null,stale:list.filter(r=>r.stale).length,crossBoundary:valid.filter(r=>r.crossBoundary).length};};
    const accounts=s.accounts.filter(a=>rows.some(r=>r.role.accountId===a.id)).map(account=>{const list=rows.filter(r=>r.role.accountId===account.id);return {account,rows:list,...summarize(list)};});
    const actualTimes=rows.filter(r=>r.latest).map(r=>r.latest.time),collectedTimes=rows.filter(r=>r.latest).map(r=>r.latest);
    return {...summarize(rows),rows,accounts,batches,current,previous,range,mode,baselineSelected:!!baselineId,startTime,endTime,firstKnown:collectedTimes.sort((a,b)=>a.time-b.time)[0],lastKnown:collectedTimes.at(-1),mixedTimes:new Set(actualTimes).size>1,events:events.filter(e=>ids.has(e.roleId)),histories};
  }
  function goldBalanceTrend(report,limit=16) {
    let batches=report.batches.filter(b=>b.observations.length&&b.time<=report.endTime);
    if(report.range){const prior=batches.filter(b=>b.time<report.startTime).at(-1);batches=batches.filter(b=>b.time>=report.startTime);if(prior)batches.unshift(prior);}
    else if(report.mode==='batch'&&report.previous&&report.baselineSelected){batches=batches.filter(b=>b.time>=report.previous.time);}
    // Downsample actual nodes; never manufacture daily observations.
    if(batches.length>limit)batches=Array.from({length:limit},(_,i)=>batches[Math.round(i*(batches.length-1)/(limit-1))]);
    if(!batches.length)return {points:[],count:0};
    const cohort=report.rows.filter(r=>r.history.some(x=>x.time<=batches[0].time));
    const points=batches.map(b=>{const observations=cohort.map(r=>r.history.filter(x=>x.time<=b.time).at(-1));return {batch:b,balance:observations.reduce((n,x)=>n+x.gold,0),carried:observations.filter(x=>x.time<b.time).length,count:cohort.length};});
    return {points,count:cohort.length};
  }
  function goldBalanceCheck(s,row) {
    const role=row.role,opening=role.openingGold??null,date=role.openingGoldDate,latest=row.latest;
    if(opening===null||!date||!latest||date>latest.date)return {opening,date,expected:null,difference:null,uncertain:[]};
    const included=[],uncertain=[];
    for(const e of confirmedGoldEvents(s).filter(e=>e.roleId===role.id)){
      if(e.date<date||e.date>latest.date)continue;
      if(e.date===date){uncertain.push(e);continue;}
      if(e.capturedAt&&latest.precision==='instant'){if(Date.parse(e.capturedAt)<=latest.time)included.push(e);}
      else if(e.date<latest.date)included.push(e);
      else uncertain.push(e);
    }
    const expected=opening+included.reduce((n,e)=>n+e.amount,0);
    return {opening,date,expected,difference:latest.gold-expected,included,uncertain};
  }
  function goldLedgerGroups(report) {
    const startDate=Number.isFinite(report.startTime)?dateKey(new Date(report.startTime)):null,endDate=Number.isFinite(report.endTime)?dateKey(new Date(report.endTime)):null,groups=new Map();
    for(const e of report.events){
      if(e.capturedAt){const t=Date.parse(e.capturedAt);if((report.mode==='batch'&&report.previous?t<=report.startTime:t<report.startTime)||t>report.endTime)continue;}
      else if(startDate&&e.date<startDate||endDate&&e.date>endDate)continue;
      const key=e.category==='transfer'&&e.transferId?'transfer_'+e.transferId:'event_'+e.id+'_'+e.roleId;
      if(!groups.has(key))groups.set(key,{id:key,date:e.date,category:e.category||'reward',events:[],amount:0});
      const g=groups.get(key);g.events.push(e);g.amount+=e.amount;
      if(!e.capturedAt){const day=Date.parse(e.date+'T00:00:00+08:00');g.timeUncertain=!!g.timeUncertain||(report.mode==='batch'&&(e.date===startDate||e.date===endDate))||(!!report.range?.precise&&day<=report.endTime&&day+86400000-1>=report.startTime&&(day<report.startTime||day+86400000-1>report.endTime));}
    }
    return [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  }
  function partialMeasurementRecord(f) {
    const m=f.measurements||{},r={...f,id:f.id+'_measurement',completionOnly:false,gold:m.gold??0,minutes:m.minutes??0,onlineMinutes:m.onlineMinutes??0,otherCost:m.otherCost??0,accountMinutes:{},measurementStatus:'confirmed',incompleteMeasurement:['gold','minutes','onlineMinutes'].some(k=>m[k]==null),financialEvent:true};
    r.allocationMethod=m.financialAllocation==='task'?'task':m.financialAllocation==='attendance'?'manual':m.allocationVersion===2&&m.financialAllocation==='none'?'manual-none':undefined;
    if(['attendance','task'].includes(m.financialAllocation)){r.roleAllocations=Object.fromEntries(f.roleIds.map(id=>[id,{gold:r.gold/f.roleIds.length,minutes:r.minutes/f.roleIds.length,onlineMinutes:r.onlineMinutes/f.roleIds.length,otherCost:r.otherCost/f.roleIds.length}]));}return r;
  }
  function ledgerIncome(s) {return s.ledger.filter(e=>e.category!=='transfer'&&e.category!=='adjustment').reduce((n,e)=>n+(e.direction==='in'?e.gold:-e.gold),0);}
  function validateState(s){return withTaskHistory(s,()=>validateStateInHistory(s));}
  function validateStateInHistory(s){
    if(s.raidGuides!==undefined){if(!s.raidGuides||typeof s.raidGuides!=='object'||Array.isArray(s.raidGuides))throw new Error('副本攻略格式无效');for(const [id,rows]of Object.entries(s.raidGuides)){if(!/^[-_a-zA-Z0-9]+$/.test(id)||!Array.isArray(rows)||!rows.length||rows.length>100||rows.some(b=>!b||['name','mode','note'].some(k=>typeof b[k]!=='string'||b[k].length>10000)))throw new Error('首领攻略格式无效');}}
    if(s.version!==VERSION)throw new Error('不支持的数据版本 '+s.version+'；当前支持 version: 1');
    validateConfig(s.config);if(s.recordingPreferences&&(!['none','attendance','task'].includes(s.recordingPreferences.financialAllocation)||!['none','attendance','task'].includes(s.recordingPreferences.timeAllocation)))throw new Error('执行分摊偏好无效');
    for(const key of ['accounts','roles','tasks','progress','records','ledger','cash','equipment','plans','imports','scenarios','notes']){if(!Array.isArray(s[key]))throw new Error('缺少数组字段 '+key);const ids=s[key].map(x=>x.id);if(ids.some(x=>typeof x!=='string'||!x||!/^[-_a-zA-Z0-9]+$/.test(x))||new Set(ids).size!==ids.length)throw new Error(key+' 包含缺失、非法或重复 ID（仅字母、数字、下划线与连字符）');}
    const roleSet=new Set(s.roles.map(r=>r.id)),taskSet=new Set(s.tasks.map(t=>t.id)),accountSet=new Set(s.accounts.map(a=>a.id)),taskById=new Map(s.tasks.map(t=>[t.id,t])),planById=new Map(s.plans.map(p=>[p.id,p])),roleById=new Map(s.roles.map(r=>[r.id,r]));
    for(const r of s.roles){validateLifeSkills(r.lifeSkills);validateCombatStats(r.combatStats);if(r.referenceDpsContext!=null&&(typeof r.referenceDpsContext!=='string'||r.referenceDpsContext.length>120))throw new Error('参考 DPS 场景无效');if(r.referenceDps!=null){if(typeof r.referenceDps!=='number')throw new Error('参考 DPS 必须为数字');number(r.referenceDps,'参考 DPS');}if(r.gongzhanBuff!=null&&typeof r.gongzhanBuff!=='boolean')throw new Error('共战江湖状态必须为有或无');if(r.creationStatus!==undefined&&!['planned','created'].includes(r.creationStatus))throw new Error('角色创建状态无效');for(const k of ['energy','energyCap','weeklyEnergy','contribution','chivalry','prestige','achievement','equipmentScore','stage','huashang','homeSeason','tongbao','petCount','xiaxing','weeklyXiaxing'])if(r[k]!=null)number(r[k],k);if(r.energy!=null&&r.energyCap!=null&&r.energy>r.energyCap)throw new Error('角色精力不能超过上限');if(r.resourceUpdatedAt&&!Number.isFinite(new Date(r.resourceUpdatedAt).getTime()))throw new Error('资源采集时间无效');if(!accountSet.has(r.accountId))throw new Error('角色 '+r.name+' 的账号不存在');if(!r.name?.trim())throw new Error('角色名不能为空');for(const k of ['level','score','openingGold','observedGold'])if(r[k]!=null)number(r[k],k);if(r.companionIds!==undefined&&(!Array.isArray(r.companionIds)||r.companionIds.some(id=>!Catalog.companions.some(c=>c.id===id))||new Set(r.companionIds).size!==r.companionIds.length))throw new Error('角色侠客 ID 无效或重复');if(r.companionDutyOverrides)for(const [id,duties]of Object.entries(r.companionDutyOverrides))if(!Catalog.companions.some(c=>c.id===id)||!Array.isArray(duties)||duties.some(d=>!['tank','heal','dps'].includes(d)))throw new Error('侠客职责覆盖无效');}
    for(const a of s.accounts){if(!a.name?.trim())throw new Error('账号别名不能为空');number(a.balance??0,'点卡余额');if(a.region&&!['电信区','双线区','无界区'].includes(a.region))throw new Error('账号大区无效');if(a.billingType&&!['point','monthly'].includes(a.billingType))throw new Error('计费类型无效');if(a.monthlyExpiresAt&&!Number.isFinite(new Date(a.monthlyExpiresAt).getTime()))throw new Error('月卡到期时间无效');for(const k of ['tongbao','points','activityScore','sharedEnergy','sharedEnergyCap'])if(a[k]!=null)number(a[k],k);}
    for(const t of s.tasks)validateTask(t,s);
    for(const p of s.progress){if(!roleSet.has(p.roleId)||!taskSet.has(p.taskId))throw new Error('进度引用不存在的角色或任务');number(p.completed,'完成次数',{integer:true});number(p.target??0,'任务目标',{integer:true});}
    const progressKeys=s.progress.map(p=>[p.roleId,p.cdKeySnapshot||cdKey(taskById.get(p.taskId)),p.cycle].join('|'));if(new Set(progressKeys).size!==progressKeys.length)throw new Error('同一角色、任务、周期存在重复进度，请先解决冲突');
    const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(new Date(d+'T12:00:00+08:00').getTime())&&dateKey(new Date(d+'T12:00:00+08:00'))===d;
    for(const r of s.roles)if(r.openingGoldDate!=null&&!validDate(r.openingGoldDate))throw new Error('期初金币日期无效');
    for(const r of s.records){if(!taskSet.has(r.taskId))throw new Error('实测任务不存在');for(const k of ['gold','minutes','onlineMinutes','batches'])number(r[k],k);number(r.batches,'实测批次',{min:1,integer:true});validateConfig(r.snapshot);if(!validDate(r.date))throw new Error('实测日期无效');if(!Array.isArray(r.roleIds)||r.roleIds.some(id=>!roleSet.has(id)))throw new Error('实测成员引用不存在的角色');for(const [account,minutes] of Object.entries(r.accountMinutes||{})){if(!accountSet.has(account))throw new Error('实测用量引用不存在账号');number(minutes,'账号在线分钟');}if(Object.values(r.accountMinutes||{}).reduce((n,m)=>n+m,0)>r.onlineMinutes+1e-6)throw new Error('逐账号用量超过实测总在线分钟');}
    for(const r of s.records){
      if(r.timerPauses)timerActiveSegments(r.startedAt,r.endedAt,r.timerPauses);
      if(r.billableAccountMinutes){for(const [id,m]of Object.entries(r.billableAccountMinutes)){if(!accountSet.has(id))throw new Error('计费分钟账号不存在');number(m,'计费分钟');number(r.coveredAccountMinutes?.[id]??0,'月卡覆盖分钟');if(Math.abs(m+(r.coveredAccountMinutes?.[id]||0)-(r.accountMinutes?.[id]||0))>1e-6)throw new Error('计费分钟与账号出勤不一致');}}
      if(new Set(r.roleIds).size!==r.roleIds.length)throw new Error('实测成员重复');
      if(r.startedAt!==undefined&&r.startedAt!==null&&(!Number.isFinite(new Date(r.startedAt).getTime())||dateKey(new Date(r.startedAt))!==r.date))throw new Error('实测开始时刻与日期不一致');
      if(r.endedAt!=null&&(!r.startedAt||!Number.isFinite(Date.parse(r.endedAt))||Date.parse(r.endedAt)<Date.parse(r.startedAt)))throw new Error('实测结束时间无效或早于开始时间');
      if(r.dungeonId&&(typeof r.dungeonId!=='string'||!/^[-_a-zA-Z0-9]+$/.test(r.dungeonId)||!validDate(r.cycle)))throw new Error('实测副本 CD 标识无效');
      if(r.cdSnapshot){if(r.cdSnapshot.period!=='weekly'||!Array.isArray(r.cdSnapshot.resetDays)||!r.cdSnapshot.resetDays.length||r.cdSnapshot.resetDays.some(d=>!Number.isInteger(d)||d<0||d>6))throw new Error('历史 CD 刷新规则无效');number(r.cdSnapshot.resetHour,'历史刷新小时',{min:0,max:23,integer:true});if(r.cycle!==cycle(r.cdSnapshot,r.startedAt||r.date))throw new Error('实测 CD 与开始时刻或历史刷新规则不一致');}
      if(r.roleAccounts){if(Object.keys(r.roleAccounts).length!==r.roleIds.length||r.roleIds.some(id=>!accountSet.has(r.roleAccounts[id])))throw new Error('历史角色账号快照无效');}if(r.roleGroups&&r.roleIds.some(id=>typeof r.roleGroups[id]!=='string'))throw new Error('历史分组快照无效');
      for(const [id,value]of Object.entries(r.roleOnlineMinutes||{})){if(!r.roleIds.includes(id))throw new Error('参与耗时引用不存在成员');number(value,'角色在线分钟');}
      if(r.roleOnlineMinutes&&Math.abs(Object.values(r.roleOnlineMinutes).reduce((a,b)=>a+b,0)-r.onlineMinutes)>1e-6)throw new Error('角色在线分钟合计不等于实测总量');
      if(r.allocationBatches){if(!Array.isArray(r.allocationBatches)||r.allocationBatches.length!==r.batches||r.allocationBatches.some(b=>!Array.isArray(b)||!b.length||new Set(b).size!==b.length||b.some(id=>!r.roleIds.includes(id)))||r.roleIds.some(id=>!r.allocationBatches.some(b=>b.includes(id))))throw new Error('角色核算批次与执行成员不一致');}
      if(r.allocationBasis){if(r.roleIds.some(id=>!r.allocationBasis[id])||Object.keys(r.allocationBasis).some(id=>!r.roleIds.includes(id)))throw new Error('收益分配依据与执行成员不一致');for(const a of Object.values(r.allocationBasis))for(const k of ['gold','directGold','sharedGold','minutes','onlineMinutes','otherCost'])number(a[k]??0,'角色核算依据 '+k);}
      if(r.roleAllocations){
        if(Object.keys(r.roleAllocations).length!==r.roleIds.length||r.roleIds.some(id=>!r.roleAllocations[id]))throw new Error('实测分摊必须覆盖全部出勤成员');
        for(const key of ['gold','minutes','onlineMinutes','otherCost']){let total=0;for(const [id,a]of Object.entries(r.roleAllocations)){if(!r.roleIds.includes(id))throw new Error('分摊成员不在实测范围');total+=number(a[key]??0,'分摊 '+key);}if(Math.abs(total-(r[key]||0))>1e-6)throw new Error('分摊 '+key+' 与整条记录不一致');}
      }
    }
    for(const p of s.plans){
      if(p.taskSnapshots!=null){if(typeof p.taskSnapshots!=='object'||Array.isArray(p.taskSnapshots))throw new Error('排程模板快照格式无效');for(const [id,t]of Object.entries(p.taskSnapshots)){if(!t||t.id!==id||!taskSet.has(id))throw new Error('排程模板快照引用无效');validateTask(t,s);}}
      for(const f of p.completionFacts||[])if(f.timerPauses)timerActiveSegments(f.startedAt,f.endedAt,f.timerPauses);
      for(const f of p.completionFacts||[])if(f.endedAt!=null&&(!f.startedAt||!Number.isFinite(Date.parse(f.endedAt))||Date.parse(f.endedAt)<Date.parse(f.startedAt)))throw new Error('完成登记结束时间无效');
      if(p.executionDrafts!==undefined){
        if(!Array.isArray(p.executionDrafts))throw new Error('执行草稿必须为数组');
        const keys=new Set();for(const d of p.executionDrafts){const key=d.taskId+'|'+d.index;if(!(p.routeTaskIds||[p.taskId]).includes(d.taskId)||!Number.isInteger(d.index)||!p.batches[d.index]||keys.has(key)||!d.values||typeof d.values!=='object'||Array.isArray(d.values)||!Array.isArray(d.roleIds))throw new Error('执行草稿引用无效');keys.add(key);for(const k of ['gold','minutes','onlineMinutes','otherCost'])if(d.values[k]!==''&&d.values[k]!=null)number(d.values[k],k);if(d.values.timerPauses){const v=d.values,start=v.startedAt||(v.startTime?(v.date||p.date)+'T'+v.startTime+'+08:00':null),end=v.endedAt||(v.endTime?(v.endDate||v.date||p.date)+'T'+v.endTime+'+08:00':null);timerActiveSegments(start,end,v.timerPauses);}}
      }
    }
    for(const p of s.plans)for(const f of p.completionFacts||[])if(f.measurements){for(const k of ['gold','minutes','onlineMinutes','otherCost'])if(f.measurements[k]!=null)number(f.measurements[k],'已确认 '+k);if(!['none','attendance','task'].includes(f.measurements.financialAllocation||'none'))throw new Error('完成登记收益归属无效');}
    const factIds=new Set();for(const p of s.plans){if(p.completionFacts!==undefined&&!Array.isArray(p.completionFacts))throw new Error('完成登记必须为数组');const keys=new Set();for(const f of p.completionFacts||[]){const i=f.planBatchIndices?.[0],t=taskById.get(f.taskId),key=f.taskId+'|'+i;if(!f.id||!/^[-_a-zA-Z0-9]+$/.test(f.id)||factIds.has(f.id)||keys.has(key)||f.planId!==p.id||!f.completionOnly||!t||!(p.routeTaskIds||[p.taskId]).includes(t.id)||!Array.isArray(f.planBatchIndices)||f.planBatchIndices.length!==1||!Number.isInteger(i)||!p.batches?.[i]||f.batches!==1)throw new Error('完成登记引用无效或重复');factIds.add(f.id);keys.add(key);if(!validDate(f.date)||!planExecutionValid(s,p,t,f.startedAt||f.date,f.cycleSnapshot||f.cdSnapshot||t)||f.startedAt&&(!Number.isFinite(Date.parse(f.startedAt))||dateKey(new Date(f.startedAt))!==f.date)||f.cycle!==cycle(f.cycleSnapshot||f.cdSnapshot||t,f.startedAt||f.date))throw new Error('完成登记日期或周期无效');if(!Array.isArray(f.roleIds)||new Set(f.roleIds).size!==f.roleIds.length||f.roleIds.length!==p.batches[i].length||f.roleIds.some(id=>!p.batches[i].includes(id)||!accountSet.has(f.roleAccounts?.[id])||typeof f.roleGroups?.[id]!=='string'))throw new Error('完成登记成员或账号快照无效');validateConfig(f.snapshot);if(!Array.isArray(f.billingAccounts)||new Set(f.billingAccounts.map(a=>a.id)).size!==f.billingAccounts.length||f.roleIds.some(id=>!f.billingAccounts.some(a=>a.id===f.roleAccounts[id]))||f.billingAccounts.some(a=>!accountSet.has(a.id)||a.monthlyExpiresAt&&!Number.isFinite(Date.parse(a.monthlyExpiresAt))||a.billingType&&!['point','monthly'].includes(a.billingType)))throw new Error('完成登记计费账号快照无效');if(f.cycleSnapshot){if(!['daily','weekly'].includes(f.cycleSnapshot.period)||!Array.isArray(f.cycleSnapshot.resetDays)||!f.cycleSnapshot.resetDays.length||f.cycleSnapshot.resetDays.some(d=>!Number.isInteger(d)||d<0||d>6))throw new Error('完成登记刷新规则无效');number(f.cycleSnapshot.resetHour,'完成刷新小时',{min:0,max:23,integer:true});}}}
    const batchEvents=new Set();for(const r of executionRecords(s))if(r.planBatchIndices){const p=planById.get(r.planId);if(!p||!(p.routeTaskIds||[p.taskId]).includes(r.taskId)||!Array.isArray(r.planBatchIndices)||r.planBatchIndices.length!==r.batches||new Set(r.planBatchIndices).size!==r.planBatchIndices.length||r.planBatchIndices.some(i=>!Number.isInteger(i)||i<0||i>=p.batches.length))throw new Error('部分执行批次引用无效');const ids=[...new Set(r.planBatchIndices.flatMap(i=>p.batches[i]))];if(ids.length!==r.roleIds.length||ids.some(id=>!r.roleIds.includes(id)))throw new Error('部分执行成员与批次不一致');for(const i of r.planBatchIndices){const k=[p.id,r.taskId,i].join('|');if(batchEvents.has(k))throw new Error('同一排程批次不能重复执行');batchEvents.add(k);}}
    for(const key of ['wageClaims','wageReceipts','materials','materialSales','sourceArchives','priceQuotes','energyRecipes','roiComparisons'])if(s[key]!==undefined){if(!Array.isArray(s[key])||s[key].some(x=>!x.id||!/^[-_a-zA-Z0-9]+$/.test(x.id))||new Set(s[key].map(x=>x.id)).size!==s[key].length)throw new Error(key+' 数组或 ID 无效');}
    const receipts=s.wageReceipts||[],sales=s.materialSales||[],events=new Set();
    for(const e of [...receipts,...sales]){if(!e.eventKey?.trim()||events.has(e.eventKey.trim())||s.ledger.some(x=>x.eventKey?.trim()===e.eventKey.trim()&&x.linkedEventId!==e.id))throw new Error('分账凭据缺失或重复');events.add(e.eventKey.trim());if(!validDate(e.date))throw new Error('分账日期无效');validateConfig(e.snapshot);if(e.roleId&&!roleSet.has(e.roleId))throw new Error('分账归属角色不存在');}
    for(const e of receipts){const r=s.records.find(r=>r.id===e.recordId);if(!r||e.roleId&&!r.roleIds.includes(e.roleId))throw new Error('工资执行或成员引用无效');number(e.gold,'到账工资',{min:0.000001});}
    const claims=new Set();for(const c of s.wageClaims||[]){const r=s.records.find(r=>r.id===c.recordId);if(!r||claims.has(c.recordId))throw new Error('工资应收执行缺失或重复');claims.add(c.recordId);number(c.expectedGold,'应收工资');if(c.expectedGold+1e-6<r.gold+receipts.filter(e=>e.recordId===r.id).reduce((n,e)=>n+e.gold,0))throw new Error('应收工资不能低于累计到账');}
    for(const m of s.materials||[]){if(!m.name?.trim())throw new Error('材料名称不能为空');number(m.quantity,'材料数量',{min:0.000001});if(m.unitPrice!=null)number(m.unitPrice,'材料估值');if(!validDate(m.date)||m.priceDate&&!validDate(m.priceDate))throw new Error('材料日期无效');if(m.unitPrice!=null&&!m.priceDate)throw new Error('材料估值必须保留报价日期');if(m.roleId&&!s.roles.some(r=>r.id===m.roleId)||m.recordId&&!s.records.some(r=>r.id===m.recordId&&(!m.roleId||r.roleIds.includes(m.roleId))))throw new Error('材料归属引用无效');if(sales.filter(e=>e.materialId===m.id).reduce((n,e)=>n+e.quantity,0)>m.quantity+1e-6)throw new Error('材料出售超出库存');}
    for(const e of sales){const m=(s.materials||[]).find(m=>m.id===e.materialId);if(!m||m.tradable===false||m.roleId&&e.roleId!==m.roleId)throw new Error('材料出售引用或归属无效');number(e.quantity,'出售数量',{min:0.000001});number(e.unitGold,'出售单价');number(e.feeGold,'交易费用');if(e.feeGold>e.quantity*e.unitGold)throw new Error('交易费用超过出售收入');}
    for(const e of s.ledger.filter(x=>x.linkedEventId)){const event=[...receipts,...sales].find(x=>x.id===e.linkedEventId),gold=event?.gold??(event?.quantity*event?.unitGold-event?.feeGold);if(!event||e.roleId!==event.roleId||e.date!==event.date||e.direction!=='in'||Math.abs(e.gold-gold)>1e-6||s.ledger.filter(x=>x.linkedEventId===e.linkedEventId).length!==1)throw new Error('分账关联流水与原事件不一致');}
    const validInstant=v=>typeof v==='string'&&/T/.test(v)&&Number.isFinite(Date.parse(v));
    const sourceURL=url=>{if(url&&!(typeof url==='string'&&/^https?:\/\//i.test(url)&&!/[\s<>"']/.test(url)))throw new Error('价格 / 配方来源链接须为 HTTP(S)');};
    for(const q of s.priceQuotes||[]){if(!['gold','material'].includes(q.kind)||typeof q.server!=='string'||!q.name?.trim()||!q.sourceName?.trim()||!['manual','listing','trade','import'].includes(q.sourceType)||!validInstant(q.observedAt))throw new Error('报价名称、区服、来源或采集时点无效');number(q.price,'报价金额');number(q.unit,'报价单位',{min:q.kind==='gold'?1:.000001});number(q.validForHours,'报价有效小时',{min:.000001,max:8760});if(q.sampleCount!=null)number(q.sampleCount,'报价样本数',{min:1,integer:true});if(q.itemId!=null&&typeof q.itemId!=='string')throw new Error('报价物品 ID 无效');sourceURL(q.sourceUrl);}
    for(const m of s.materials||[]){if(m.server!==undefined&&typeof m.server!=='string'||m.itemId!==undefined&&typeof m.itemId!=='string')throw new Error('库存区服或物品 ID 无效');if(m.pricingMode!==undefined&&!['manual','latest','locked'].includes(m.pricingMode))throw new Error('库存计价方式无效');if(m.priceValidForHours!=null)number(m.priceValidForHours,'手工报价有效小时',{min:.000001,max:8760});if(m.pricingMode==='locked'){const q=(s.priceQuotes||[]).find(q=>q.id===m.priceQuoteId),server=m.server??roleById.get(m.roleId)?.server??'';if(!q||q.kind!=='material'||q.server!==server||(m.itemId||q.itemId?!m.itemId||m.itemId!==q.itemId:m.name!==q.name))throw new Error('锁定报价与库存物品 / 区服不匹配');}}
    for(const r of s.energyRecipes||[]){if(!r.name?.trim()||typeof r.server!=='string'||!r.source?.trim()||!Array.isArray(r.roleIds)||new Set(r.roleIds).size!==r.roleIds.length||r.roleIds.some(id=>!roleSet.has(id)))throw new Error('精力配方名称、来源或角色资格无效');number(r.energy,'单次消耗精力',{min:1,integer:true});number(r.minutes,'单次操作分钟',{min:.000001});number(r.maxRuns,'配方最多执行次数',{min:1,max:10000,integer:true});for(const k of ['fixedGoldCost','otherYuanCost'])number(r[k]??0,k);for(const k of ['saleRate','tradeFeeRate'])number(r[k],k,{max:1});if(typeof r.allowPurchase!=='boolean'||typeof r.enabled!=='boolean')throw new Error('配方采购 / 启用开关无效');for(const key of ['inputs','outputs']){if(!Array.isArray(r[key])||key==='outputs'&&!r[key].length||r[key].length>20)throw new Error('配方投入 / 产出须为明细数组');const items=new Set();for(const x of r[key]){if(!x.name?.trim()||x.itemId!==undefined&&typeof x.itemId!=='string')throw new Error('配方材料名称 / ID 无效');number(x.quantity,'配方材料数量',{min:.000001});const id=x.itemId?'id:'+x.itemId:'name:'+x.name;if(items.has(id))throw new Error('同一配方明细的材料重复，请合并数量');items.add(id);if(x.tradable!==undefined&&typeof x.tradable!=='boolean')throw new Error('产物交易属性无效');}}sourceURL(r.sourceUrl);}
    for(const t of s.tasks)if(t.energyCost!=null)number(t.energyCost,'任务单角色精力消耗',{integer:true});
    for(const sc of s.roiComparisons||[]){if(!sc.name?.trim()||!validInstant(sc.generatedAt)||!sc.options||!validInstant(sc.startedAt)||!Array.isArray(sc.results)||!Array.isArray(sc.groups)||!Array.isArray(sc.warnings)||!sc.baseline||typeof sc.truncated!=='boolean')throw new Error('时间组合快照格式无效');validateConfig(sc.config);number(sc.options.minutes,'组合时间预算',{max:1440});if(!['net','timeNet','completion'].includes(sc.options.objective)||!['template','confirmed'].includes(sc.options.source))throw new Error('组合快照目标 / 来源无效');for(const r of [...sc.results,sc.baseline]){number(r.purchaseGold,'采购需求');number(r.remainingMinutes,'剩余分钟');if(!Number.isFinite(r.gold)||!r.energyUsed||typeof r.energyUsed!=='object')throw new Error('组合金币或精力字段无效');for(const v of Object.values(r.energyUsed))number(v,'组合精力');number(r.minutes,'组合操作分钟');if(r.minutes>sc.options.minutes+1e-6||!Number.isFinite(r.net)||!Number.isFinite(r.timeNet)||!Array.isArray(r.items))throw new Error('组合结果时间 / 收益无效');for(const item of r.items){if(typeof item.name!=='string'||!validInstant(item.startedAt)||!Array.isArray(item.roleNames)||item.roleNames.some(x=>typeof x!=='string')||!Array.isArray(item.roleIds)||!item.result||!Number.isFinite(item.result.minutes)||item.result.minutes<0)throw new Error('组合快照批次字段无效');}}}
    for(const e of s.ledger.filter(e=>e.eventKey&&!e.linkedEventId&&e.category!=='transfer')){const key=e.eventKey.trim();if(events.has(key))throw new Error('流水凭据重复');events.add(key);}
    const cdEvents=new Set();for(const r of executionRecords(s).filter(r=>r.dungeonId)){for(const roleId of r.roleIds){const key=[roleId,cdKey(r),r.cycle].join('|');if(cdEvents.has(key))throw new Error('同一角色、副本与刷新周期包含重复 CD 实测');cdEvents.add(key);}}
    for(const p of s.plans){validateDailyDualTeams(p.rulesSnapshot?.dailyDualTeams);validateDailyBatchPriorities(p.rulesSnapshot?.dailyBatchPriorities);if(p.rulesSnapshot?.raidMode!==undefined&&p.rulesSnapshot.raidMode!=='legacy'&&!raidModes.includes(p.rulesSnapshot.raidMode))throw new Error('排程组队模式无效');if(p.rulesSnapshot?.powerBasis){for(const key of ['scoreMedian','dpsMedian'])if(!Number.isFinite(p.rulesSnapshot.powerBasis[key])||p.rulesSnapshot.powerBasis[key]<=0)throw new Error('排程输出参考基准无效');}if(p.lockedBatches!==undefined&&(!Array.isArray(p.lockedBatches)||new Set(p.lockedBatches).size!==p.lockedBatches.length||p.lockedBatches.some(i=>!Number.isInteger(i)||i<0||i>=p.batches.length)))throw new Error('锁定队伍批次引用无效');if(p.closedBatches){for(const [id,indices]of Object.entries(p.closedBatches)){if(!(p.routeTaskIds||[p.taskId]).includes(id)||!Array.isArray(indices)||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=p.batches.length||recordedBatchIndices(s,{...p,executed:false,executedTaskIds:[]},id).includes(i)))throw new Error('终止或移出批次引用无效');}}if(p.startedAt&&(!Number.isFinite(instant(p.startedAt))||dateKey(new Date(p.startedAt))!==p.date))throw new Error('排程开始时刻与日期不一致');if(p.routeTaskIds!==undefined&&(!Array.isArray(p.routeTaskIds)||!p.routeTaskIds.length||new Set(p.routeTaskIds).size!==p.routeTaskIds.length||!p.routeTaskIds.includes(p.taskId)||p.routeTaskIds.some(id=>!(taskById.get(id)?.partyRule==='raid10'))))throw new Error('串本排程的任务引用无效');if(p.executedTaskIds!==undefined&&(!Array.isArray(p.executedTaskIds)||p.executedTaskIds.some(id=>!(p.routeTaskIds||[p.taskId]).includes(id))))throw new Error('串本执行状态引用无效');}
    for(const e of s.ledger){if(!roleSet.has(e.roleId))throw new Error('流水角色不存在');number(e.gold,'流水金额');if(e.recordId&&!s.records.some(r=>r.id===e.recordId&&r.roleIds.includes(e.roleId)))throw new Error('费用关联执行或成员无效');if(e.snapshot)validateConfig(e.snapshot);if(e.roiCost!==undefined&&typeof e.roiCost!=='boolean')throw new Error('费用开关无效');if(!['in','out'].includes(e.direction))throw new Error('流水方向无效');}
    for(const c of s.cash){number(c.amount,'现金金额');if(!['income','expense'].includes(c.type))throw new Error('现金方向无效');}
    for(const key of ['cash','ledger','equipment','progress','plans'])for(const e of s[key])if(e.date&&!validDate(e.date))throw new Error(key+' 存在非法日期');
    for(const e of s.equipment){if(!roleSet.has(e.roleId))throw new Error('装备角色不存在');number(e.score,'装备评分');}
    for(const p of s.plans){if(!s.tasks.some(t=>t.id===p.taskId)||!Array.isArray(p.batches)||p.batches.some(b=>!Array.isArray(b)||b.some(id=>!roleSet.has(id))))throw new Error('排程任务或成员引用无效');if(p.companionAssignments!==undefined){if(!Array.isArray(p.companionAssignments)||p.companionAssignments.some((a,i)=>!Array.isArray(a)||a.some(c=>!p.batches[i]?.includes(c.ownerRoleId)||!Catalog.companions.some(x=>x.id===c.companionId)||!['tank','heal','dps'].includes(c.duty))))throw new Error('排程侠客引用、归属或职责无效');}if(p.teamConfigs!==undefined){if(!Array.isArray(p.teamConfigs)||p.teamConfigs.length!==p.batches.length)throw new Error('排程逐队配置与成员批次不一致');for(const c of p.teamConfigs)if(c)validateTeamConfig(c);}}
    for(const sc of s.scenarios)validateConfig({...s.config,...sc.config});
    for(const entry of s.notes.filter(n=>n.kind==='raid-team-template'&&!n.deletedAt)){if(!entry.name?.trim()||entry.name.length>80||!Array.isArray(entry.batches)||!entry.batches.length)throw new Error('自定义队伍档案无效');for(const b of entry.batches)if(!Array.isArray(b)||!b.length||b.length>25||new Set(b).size!==b.length||b.some(id=>!roleSet.has(id)))throw new Error('自定义队伍成员无效');}
    for(const entry of s.notes.filter(n=>n.kind==='task-recycle'))validateRecycleEntry(entry);
    return s;
  }
  function validateRecycleEntry(entry){
    if(!Array.isArray(entry.changes))throw new Error('任务回收记录缺少变更明细');
    const seen=new Set();
    for(const c of entry.changes){
      if(!c||!['plans','records','progress','wageClaims','wageReceipts','materials','materialSales','ledger'].includes(c.key)||typeof c.id!=='string'||!/^[-_a-zA-Z0-9]+$/.test(c.id)||[c.before,c.after].some(row=>row!==null&&(!row||typeof row!=='object'||Array.isArray(row)||row.id!==c.id))||seen.has(c.key+'|'+c.id))throw new Error('任务回收记录引用无效');
      seen.add(c.key+'|'+c.id);
    }
  }
  function sameHistoryRow(context,key,a,b){
    const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
    const snapshot=(key,row)=>{
      if(!row)return null;
      const copy=JSON.parse(JSON.stringify(row));
      if(key==='plans'){delete copy.taskSnapshots;delete copy.requiresReview;}
      if(['records','ledger','wageReceipts','materialSales'].includes(key))freezeHistory({...context,records:key==='records'?[copy]:context.records,ledger:key==='ledger'?[copy]:[],wageReceipts:key==='wageReceipts'?[copy]:[],materialSales:key==='materialSales'?[copy]:[]});
      return copy;
    };
    return canonical(snapshot(key,a))===canonical(snapshot(key,b));
  }
  // Imported archives may have been exported in another time zone or older build.
  // Derive completion day and refresh cycle from the recorded Beijing instant when
  // they disagree; amounts, members and plan membership are left untouched.
  function normalizeDateFields(state){
    let repaired=0;
    const fix=(row,task)=>{
      if(!row?.startedAt)return;
      const at=new Date(row.startedAt);if(!Number.isFinite(at.getTime()))return;
      const date=dateKey(at);if(row.date!==date){row.date=date;repaired++;}
      if(task){const expected=cycle(task,row.startedAt);if(row.cycle!==expected){row.cycle=expected;repaired++;}}
    };
    for(const p of state.plans||[]){
      const t=(id)=>state.tasks.find(x=>x.id===id);
      fix(p,t(p.taskId));
      for(const f of p.completionFacts||[])fix(f,f.cycleSnapshot||f.cdSnapshot||t(f.taskId));
    }
    for(const r of state.records||[])fix(r,r.cdSnapshot||state.tasks.find(t=>t.id===r.taskId));
    return repaired;
  }
  function merge(current,incoming) {
    validateState(incoming);incoming=freezeHistory(upgradeState(JSON.parse(JSON.stringify(incoming))));const next=freezeHistory(JSON.parse(JSON.stringify(current))),stats={added:0,updated:0,skipped:0,old:0};
    // Backups contain the final workspace plus an audit journal, not a sequence
    // to replay against an arbitrary (possibly empty) installation.
    next.raidGuides={...incoming.raidGuides,...current.raidGuides};
    const same=(key,a,b)=>sameHistoryRow(incoming,key,a,b);
    const recycle=new Map((current.notes||[]).filter(n=>n.kind==='task-recycle').map(n=>[n.id,n]));
    const histories=new Map(),changed=new Set(),handled=new Set();
    for(const entry of incoming.notes.filter(n=>n.kind==='task-recycle')){
      const old=recycle.get(entry.id),fresh=!old||!!entry.updatedAt&&(!old.updatedAt||entry.updatedAt>old.updatedAt);
      for(const c of entry.changes){
        const key=c.key+'|'+c.id;if(!histories.has(key))histories.set(key,[]);histories.get(key).push({entry,...c});if(fresh)changed.add(key);
      }
      if(fresh)recycle.set(entry.id,entry);
    }
    for(const key of changed){
      const history=histories.get(key),{key:collection,id}=history[0],row=(next[collection]||[]).find(x=>x.id===id)||null,target=(incoming[collection]||[]).find(x=>x.id===id)||null;
      const time=n=>n.updatedAt||n.createdAt||'',latest=history.reduce((at,c)=>time(c.entry)>at?time(c.entry):at,'');
      const newerLocal=(current.notes||[]).some(n=>n.kind==='task-recycle'&&time(n)>latest&&n.changes?.some(c=>c.key===collection&&c.id===id));
      handled.add(key);
      if(newerLocal){stats.old++;continue;}
      if(same(collection,row,target)){stats.skipped++;continue;}
      if(row&&!history.some(c=>same(collection,row,c.before)||same(collection,row,c.after)))throw new Error('任务删除 / 恢复与当前数据冲突（'+collection+' / '+id+'），可选择完整备份替换；合并不会覆盖后续修改');
      next[collection]=(next[collection]||[]).filter(x=>x.id!==id);if(target)next[collection].push(target);
      if(row)stats.updated++;else if(target)stats.added++;
    }
    const deleted=new Set([...recycle.values()].filter(n=>!n.restoredAt).flatMap(n=>(n.changes||[]).filter(c=>c.after===null).map(c=>c.key+'|'+c.id)));
    for(const key of ['accounts','roles','tasks','progress','records','ledger','cash','equipment','plans','scenarios','notes','wageClaims','wageReceipts','materials','materialSales','sourceArchives','priceQuotes','energyRecipes','roiComparisons'])for(const item of incoming[key]||[]){
      if(handled.has(key+'|'+item.id))continue;
      if(deleted.has(key+'|'+item.id)&&!next[key]?.some(x=>x.id===item.id)){stats.old++;continue;}
      next[key]??=[];const existing=next[key].find(x=>x.id===item.id);
      if(!existing){next[key].push(item);stats.added++;continue;}
      if(JSON.stringify(existing)===JSON.stringify(item)){stats.skipped++;continue;}
      if(key==='materials'&&item.updatedAt&&(!existing.updatedAt||item.updatedAt>existing.updatedAt)){const fields=['itemId','server','pricingMode','priceQuoteId','unitPrice','priceDate','priceSource','priceValidForHours','updatedAt'];for(const name of fields)if(name in item)existing[name]=item[name];stats.updated++;continue;}
      // A newer plan snapshot replaces the whole plan. Mixing a new batch list with
      // local start times or completion facts corrupts schedule dates.
      if(key==='plans'&&item.updatedAt&&(!existing.updatedAt||item.updatedAt>existing.updatedAt)){next[key][next[key].indexOf(existing)]=item;stats.updated++;continue;}
      // Explicitly revised measurements can round-trip through a newer backup.
      // Ordinary imported measurements and financial events remain immutable.
      if(key==='records'&&item.correctionRevision>(existing.correctionRevision||0)&&item.updatedAt&&(!existing.updatedAt||item.updatedAt>=existing.updatedAt)&&Array.isArray(item.corrections)&&item.corrections.length===item.correctionRevision){Object.assign(existing,item);stats.updated++;continue;}
      if(['records','ledger','cash','wageReceipts','materialSales','materials','sourceArchives','priceQuotes','roiComparisons'].includes(key)||!item.updatedAt||existing.updatedAt&&item.updatedAt<=existing.updatedAt){stats.old++;continue;}
      Object.assign(existing,item);stats.updated++;
    }
    // Preserve unknown top-level extension fields and explicitly keep active local configuration.
    for(const [key,value] of Object.entries(incoming))if(!(key in next))next[key]=value;
    for(const key of ['balanceSnapshots'])if(Array.isArray(incoming[key])){next[key]??=[];for(const x of incoming[key])if(!next[key].some(y=>y.id===x.id)){next[key].push(x);stats.added++;}}
    const repaired=normalizeDateFields(next);
    validateState(next);return {next,stats:{...stats,repaired}};
  }
  return {createTaskHistory,withTaskHistory,plansInRange,recordsInRange,progressInRange,measuredForPlan,planCompletionRecords,dailyExecutionWaves,raidBatchRules,distributionSwarm,distributionStats,dailyBatchRules,dailyBatchPriorities,dailyPartySynergy,lifeSkillsAnalysis,confirmMeasurements,matchedTaskComparison,executionMatrix,topHourlyRole,reviewAnalysis,reviewPeriod,periodReview,roleCombatAnalysis,combatStatCatalog,validateCombatStats,accountRoleAnalysis,lifeSkillCatalog,lifeSkillSource,validateLifeSkills,scopeMatches,externalParty,clone,LEVEL_SEASON,CURRENT_LEVEL_CAP,migrateRoleLevel,goldBalanceCheck,goldDateRange,goldAssetReport,goldBalanceTrend,goldLedgerGroups,merchantUnits,revalueMerchantRecord,calibrateMerchant,raidCapacity,partyCompanions,gongzhanAllocationPolicy,validateGongzhanBatches,timerActiveSegments,raidClearBossCount,raidExecutionTask,batchRoleAllocation,recordBatches,allocatedRecord,scopedPrediction,recordPricing,resourceDateRange,resourceRange,resourceBatches,resourcePeriod,confirmedGoldEvents,partialMeasurementRecord,planExecutionDeadline,planExecutionValid,planTaskOverdue,dungeonRewardDefaults,dungeonRewards,capturePlanForecasts,sameHistoryRow,validateDailyGongzhan,raidModes,raidGongzhanStatus,raidGongzhanWarnings,raidPowerBasis,roleOutputPower,raidPartyStats,partyStats,planningTask,savedPartyTask,completionRecords,executionRecords,effectiveProgress,recordedBatchIndices,pendingBatchIndices,reservedCount,availableCount,availableRoles,validatePlanCapacity,recordAccount,freezeRecord,freezeHistory,VERSION,id,dateKey,addDays,weekday,weekStart,dates,cycle,cdKey,cdRecord,canRun,selectedRecordRoles,scopedRecord,blank,demo,number,validateConfig,validateTask,withPartyRule,partyTask,validateTeamConfig,upgradeState,companionAssignments,validateParty,partyCandidates,batchTransition,batchSwitchCost,optimizeTaskBatches,splitBatches,costs,calculateRole,teamCandidates,calculateTeam,calculateBatches,pricingConfig,pricePrediction,executionPricing,planStart,confirmedForecast,levelCap,isMaxLevel,taskForVersion,eligible,getProgress,remainingRoles,plan,scheduled,routePlan,sum,recordResult,incomeRecords,summary,completion,cashSummary,budget,balance,ledgerIncome,validateState,merge,inScope};
});
