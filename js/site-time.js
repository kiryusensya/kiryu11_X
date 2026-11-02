(function (root) {
  'use strict';
  const pad=n=>String(n).padStart(2,'0'),formatters=new Map();
  const language=value=>({'zh-CN':'zh','zh-Hans':'zh','zh-Hant':'zh-TW',jp:'ja'}[value]||(['ja','en','zh','zh-TW','ko','ru'].includes(value)?value:String(value||'').split('-')[0]))||'en';
  const localZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  const validZone=zone=>{try{new Intl.DateTimeFormat('en',{timeZone:zone}).format();return true;}catch{return false;}};
  function parts(value,zone=localZone()){
    if(!formatters.has(zone))formatters.set(zone,new Intl.DateTimeFormat('en-GB-u-nu-latn',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
    return Object.fromEntries(formatters.get(zone).formatToParts(new Date(value)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  }
  const dayKey=(value,zone)=>{const p=parts(value,zone);return `${p.year}-${p.month}-${p.day}`;};
  const clock=(value,zone)=>{const p=parts(value,zone);return `${p.hour}:${p.minute}:${p.second}`;};
  function offsetSeconds(value,zone){const p=parts(value,zone);return Math.round((Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(new Date(value).getTime()/1000)*1000)/1000);}
  function offset(value,zone){const seconds=offsetSeconds(value,zone),a=Math.abs(seconds);return `GMT${seconds<0?'-':'+'}${pad(Math.floor(a/3600))}:${pad(Math.floor(a/60)%60)}:${pad(a%60)}`;}
  function date(value,lang='ja',zone=localZone()){
    const p=parts(value,zone),l=language(lang),time=`${p.hour}:${p.minute}:${p.second} ${offset(value,zone)}`;
    if(['ja','zh','zh-TW'].includes(l))return `${p.year}年${p.month}月${p.day}日 ${time}`;
    if(l==='ko')return `${p.year}년 ${p.month}월 ${p.day}일 ${time}`;
    if(l==='ru')return `${p.day}.${p.month}.${p.year} ${time}`;
    const month=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'long'}).format(new Date(value));return `${month} ${Number(p.day)}, ${p.year} ${time}`;
  }
  const inputDate=(value,zone)=>{const p=parts(value,zone);return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;};
  function inputISO(value,zone=localZone()){
    const normalized=value?.length===16?value+':00':value,m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)$/.exec(normalized||'');
    if(!m)throw new RangeError('invalid_time');
    const wall=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]);
    // Offsets on either side handle DST and half-hour transitions.
    const candidates=[...new Set([-36,-12,0,12,36].map(h=>offsetSeconds(wall+h*3600000,zone)))].map(s=>wall-s*1000).filter(ms=>inputDate(ms,zone)===normalized).sort((a,b)=>a-b);
    if(!candidates.length)throw new RangeError('nonexistent_time');
    // Repeated wall times choose the first occurrence; editors preserve existing instants unchanged.
    return new Date(candidates[0]).toISOString();
  }
  const nextDay=key=>new Date(Date.parse(`${key}T00:00:00Z`)+86400000).toISOString().slice(0,10);
  const starts=new Map();
  function dayStart(key,zone=localZone()){
    const id=zone+'|'+key;if(starts.has(id))return starts.get(id);
    // Find the first instant of the local day, including zones whose DST jump skips midnight.
    const wall=Date.parse(`${key}T00:00:00Z`);let low=Math.floor(wall/1000)-36*3600,high=Math.floor(wall/1000)+36*3600;
    while(low<high){const mid=Math.floor((low+high)/2);if(dayKey(mid*1000,zone)<key)low=mid+1;else high=mid;}
    if(starts.size>1000)starts.clear();starts.set(id,low*1000);return low*1000;
  }
  const dayBounds=(key,zone)=>({from:dayStart(key,zone),to:dayStart(nextDay(key),zone)});
  function monthBounds(month,zone){const[y,m]=month.split('-').map(Number),next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);return{from:new Date(dayStart(`${month}-01`,zone)).toISOString(),to:new Date(dayStart(next,zone)).toISOString()};}
  // Rendering never waits for a response. The wall clock keeps advancing through sleep.
  let serverOffset=0,lastSync=0,inFlight=null,syncStarted=false;
  const now=()=>Date.now()+serverOffset;
  function synchronize(serverTime,roundTrip=0){
    if(!Number.isFinite(serverTime)||serverTime<=0||serverTime>8640000000000000||!Number.isFinite(roundTrip)||roundTrip<0||roundTrip>15000)return false;
    serverOffset=serverTime+roundTrip/2-Date.now();lastSync=Date.now();return true;
  }
  const isSynced=()=>lastSync>0&&Date.now()-lastSync<300000;
  async function syncClock(){
    if(inFlight)return inFlight;
    if(root.document?.hidden||root.navigator?.onLine===false||typeof root.fetch!=='function')return false;
    inFlight=(async()=>{
      const controller=new AbortController(),timer=root.setTimeout(()=>controller.abort(),8000),start=root.performance.now();
      try{const res=await root.fetch('/api/proxy?type=server_time',{credentials:'same-origin',cache:'no-store',signal:controller.signal});const data=await res.json();return res.ok&&data.success&&synchronize(data.serverTime,root.performance.now()-start);}
      catch{return false;}finally{root.clearTimeout(timer);}
    })();
    try{return await inFlight;}finally{inFlight=null;}
  }
  function startSync(){
    if(syncStarted)return;syncStarted=true;
    let lastAttempt=-Infinity;
    const refresh=()=>{if(root.document.hidden||root.performance.now()-lastAttempt<5000)return;lastAttempt=root.performance.now();void syncClock();};
    refresh();root.setInterval(refresh,60000);
    for(const event of ['pageshow','focus','online'])root.addEventListener(event,refresh);
    root.document.addEventListener('visibilitychange',refresh);
  }
  // Re-align to the next second after each callback; late callbacks never accumulate drift.
  // Resume events repaint immediately, including a page restored from the back/forward cache.
  function startTicker(render,env=root){
    let timer=null,stopped=false,suspended=false;
    const clear=()=>{if(timer!==null)env.clearTimeout(timer);timer=null;};
    const run=()=>{
      clear();if(stopped||suspended||env.document.hidden)return;
      try{render(now());}catch(error){env.console?.error('Clock render failed',error);}
      finally{if(!stopped&&!suspended&&!env.document.hidden)timer=env.setTimeout(run,1000-((now()%1000+1000)%1000)+8);}
    };
    const resume=()=>{suspended=false;run();},pause=()=>{suspended=true;clear();};
    env.document.addEventListener('visibilitychange',run);
    env.document.addEventListener('resume',resume);env.document.addEventListener('freeze',pause);
    for(const event of ['pageshow','focus','resume'])env.addEventListener(event,resume);
    env.addEventListener('pagehide',pause);run();
    return()=>{stopped=true;clear();env.document.removeEventListener('visibilitychange',run);env.document.removeEventListener('resume',resume);env.document.removeEventListener('freeze',pause);for(const event of ['pageshow','focus','resume'])env.removeEventListener(event,resume);env.removeEventListener('pagehide',pause);};
  }
  root.SiteTime=Object.freeze({pad,language,localZone,validZone,parts,dayKey,clock,offset,date,inputDate,inputISO,nextDay,dayStart,dayBounds,monthBounds,now,synchronize,isSynced,syncClock,startSync,startTicker});
  if(typeof module!=='undefined'&&module.exports)module.exports=root.SiteTime;
})(typeof window==='undefined'?globalThis:window);
