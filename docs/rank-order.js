// Plan changes without mutating the list. IDs remain stable for records and history.
function rankPointDrop(from,to){
  let steps=Math.max(0,to-from);
  let steep=Math.max(0,Math.min(to,20)-from);
  return steep*40+(steps-steep)*3;
}
function planRankChange(levels,rank,id){
  if(!Number.isInteger(rank)||rank<1||rank>100)throw Error('Rank must be between 1 and 100.');
  let current=id?levels.find(l=>l.id===id):null;
  if(id&&!current)throw Error('Level not found.');
  let occupied=levels.some(l=>l.rank===rank);
  if(!current){
    let gap=rank;while(gap<=100&&levels.some(l=>l.rank===gap))gap++;
    if(gap>100)throw Error('No space below this rank. Free a slot first.');
    return levels.filter(l=>l.rank>=rank&&l.rank<gap).map(l=>({id:l.id,rank:l.rank+1}));
  }
  if(!occupied||current.rank===rank)return [];
  return levels.filter(l=>l.id!==id&&(rank<current.rank?l.rank>=rank&&l.rank<current.rank:l.rank>current.rank&&l.rank<=rank))
    .map(l=>({id:l.id,rank:l.rank+(rank<current.rank?1:-1)}));
}
if(typeof module!=='undefined'&&module.exports)module.exports={planRankChange,rankPointDrop};
