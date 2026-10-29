(function(root){
  'use strict';
  const T=root.SiteTime;
  if(!T)throw Error('site-time.js is required');
  function secondsClock(seconds){const s=Math.max(0,Math.floor(seconds));return `${T.pad(Math.floor(s/3600))}:${T.pad(Math.floor(s/60)%60)}:${T.pad(s%60)}`;}
  function phase(item,now){if(item.status!=='open')return item.status;if(now<Date.parse(item.starts_at))return'upcoming';if(now<Date.parse(item.ends_at))return'live';return item.kind==='todo'?'overdue':'ended';}
  const overlapsDay=(item,key,zone)=>{const b=T.dayBounds(key,zone);return Date.parse(item.starts_at)<b.to&&Date.parse(item.ends_at)>b.from;};
  function layout(items,key,zone){
    const{from,to}=T.dayBounds(key,zone);let lanes=[],group=[],groupEnd=0,maxLanes=1;
    const finishGroup=()=>{group.forEach(row=>row.columns=lanes.length);maxLanes=Math.max(maxLanes,lanes.length);group=[];lanes=[];};
    const rows=items.filter(x=>overlapsDay(x,key,zone)).map(item=>({item,start:Math.max(from,Date.parse(item.starts_at)),end:Math.min(to,Date.parse(item.ends_at))})).sort((a,b)=>a.start-b.start||b.end-a.end||a.item.id.localeCompare(b.item.id));
    for(const row of rows){if(row.start>=groupEnd)finishGroup();let lane=lanes.findIndex(t=>t<=row.start);if(lane<0)lane=lanes.length;lanes[lane]=row.end;row.lane=lane;group.push(row);groupEnd=Math.max(groupEnd,row.end);}finishGroup();return{rows,lanes:maxLanes};
  }
  root.ScheduleModel=Object.freeze({...T,secondsClock,phase,overlapsDay,layout});
  if(typeof module!=='undefined'&&module.exports)module.exports=root.ScheduleModel;
})(typeof window==='undefined'?globalThis:window);
