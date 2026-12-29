function crystalRankPoints(rank){
  if(rank<1)return 0;
  if(rank<=20)return 1000-40*(rank-1);
  if(rank<=75)return 240-3*(rank-20);
  if(rank<=100)return (101-rank)*2.5;
  return 0.5;
}
function placementEventsFromHistory(history){
  let previous=new Map(),events=[];
  for(let h of history.slice().sort((a,b)=>new Date(a.date)-new Date(b.date))){
    let before=previous.get(h.level_id);
    if(before!==h.rank)events.push({...h,previous_rank:before??null});
    previous.set(h.level_id,h.rank);
  }
  return events.reverse();
}
function planRankChange(levels,rank,id){
  if(!Number.isSafeInteger(rank)||rank<1||rank>2147483646)throw Error('Rank must be a positive integer.');
  let current=id?levels.find(l=>l.id===id):null;
  if(id&&!current)throw Error('Level not found.');
  let occupied=levels.some(l=>l.rank===rank);
  if(!current){
    let gap=rank;while(levels.some(l=>l.rank===gap))gap++;
    return levels.filter(l=>l.rank>=rank&&l.rank<gap).map(l=>({id:l.id,rank:l.rank+1}));
  }
  if(!occupied||current.rank===rank)return [];
  return levels.filter(l=>l.id!==id&&(rank<current.rank?l.rank>=rank&&l.rank<current.rank:l.rank>current.rank&&l.rank<=rank))
    .map(l=>({id:l.id,rank:l.rank+(rank<current.rank?1:-1)}));
}
if(typeof module!=='undefined'&&module.exports)module.exports={planRankChange,crystalRankPoints,placementEventsFromHistory};
