function applyPointerImport(levels,history,entries,settings,makeId){
  let plan=typeof module!=='undefined'&&module.exports?require('./rank-order.js').planRankChange:planRankChange;
  let drop=typeof module!=='undefined'&&module.exports?require('./rank-order.js').rankPointDrop:rankPointDrop;
  let {startRank,startPoints}=settings;
  if(!Array.isArray(entries)||entries.length<1||entries.length>100||
     !Number.isInteger(startRank)||startRank<1||startRank+entries.length-1>100||
     !Number.isFinite(startPoints)||startPoints<0)throw Error('Check import settings.');
  let next=levels.map(l=>({...l})),log=history.slice();
  for(let [i,item] of entries.entries()){
    let name=String(item.name||'').trim(),gid=String(item.gd_id||'');
    if(!name||name.length>100||!/^\d+$/.test(gid))throw Error('Invalid level details.');
    if(item.list_percent!=null&&(!Number.isInteger(item.list_percent)||item.list_percent<1||item.list_percent>100))
      throw Error('Invalid list percent.');
    if(next.some(l=>String(l.gd_id)===gid||String(l.name).trim().toLowerCase()===name.toLowerCase()))
      throw Error('Level already exists: '+name);
    let rank=startRank+i;
    for(let move of plan(next,rank)){
      let l=next.find(x=>x.id===move.id);l.points=Math.max(0,Number(l.points)-drop(l.rank,move.rank));l.rank=move.rank;
      log.push({level_id:l.id,rank:l.rank,points:l.points,date:new Date().toISOString()});
    }
    let l={id:makeId(),rank,name,gd_id:gid,creator:String(item.creator||''),verifier:String(item.verifier||''),
      thumbnail:String(item.thumbnail||''),video_url:String(item.video_url||''),points:Math.max(0,startPoints-drop(startRank,rank)),
      list_percent:item.list_percent??null,list_points:null};
    next.push(l);log.push({level_id:l.id,rank,points:l.points,date:new Date().toISOString()});
  }
  return {levels:next,history:log};
}
if(typeof module!=='undefined'&&module.exports)module.exports={applyPointerImport};
