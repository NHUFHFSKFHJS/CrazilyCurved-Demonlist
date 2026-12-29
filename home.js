function homePage(){
  let counts=[
    [ranked().length,'Ranked players','♙'],
    [(state.records||[]).length,'Accepted records','♜'],
    [state.levels.length,'Ranked demons','◇']
  ];
  let seen=new Set(),changes=(state.placements||[]).slice().sort((a,b)=>new Date(b.date)-new Date(a.date))
    .filter(h=>{if(seen.has(h.level_id)||!level(h.level_id))return false;seen.add(h.level_id);return true}).slice(0,10);
  let rows=changes.map(h=>{
    let l=level(h.level_id),date=new Date(h.date),valid=!Number.isNaN(date.getTime());
    let day=valid?date.toLocaleDateString(undefined,{day:'numeric'}):'—';
    let month=valid?date.toLocaleDateString(undefined,{month:'short'}):'';
    return '<button class="homeChange" data-level="'+l.rank+'">'+
      '<span class="homeDate"><b>'+esc(day)+'</b><small>'+esc(month)+'</small></span>'+
      thumb(l)+'<span class="homeChangeInfo"><b>'+esc(l.name)+'</b><small>'+
      (h.previous_rank==null?'New placement':'Moved from #'+Number(h.previous_rank))+' · '+points(l.points)+' pts</small></span>'+
      '<span class="homeChangeEnd">'+(h.previous_rank==null?'<span class="homeNewBadge" aria-label="New placement">+ New</span>':'')+
      '<span class="homeRank">#'+h.rank+'</span></span></button>';
  }).join('');
  return '<div class="homePage"><section class="homeHero">'+
    '<div class="homeEyebrow"><span>◇</span> GEOMETRY DASH COMMUNITY</div>'+
    '<h1>Crystal Demonlist</h1>'+
    '<p>Explore the hardest Geometry Dash demons and the players who complete them.</p>'+
    '<div class="homeStats surface">'+counts.map(([n,label,icon])=>'<div><strong>'+Number(n).toLocaleString()+'</strong><span><i aria-hidden="true">'+icon+'</i> '+label+'</span></div>').join('')+'</div>'+
    '<div class="homeActions"><button class="primary" data-page="list">Explore the List <span aria-hidden="true">→</span></button>'+
    '<button data-page="submit">Submit Record <span aria-hidden="true">♜</span></button></div></section>'+
    '<section class="surface homeChanges"><div class="homeChangesHead"><span class="homeHistoryIcon" aria-hidden="true">↺</span>'+
    '<div><h2>Recent Changes</h2><p>Latest placement updates on the Crystal Demonlist</p></div></div>'+
    '<div class="homeChangeList">'+(rows||'<p class="hint">Placement updates will appear here when levels are added or changed.</p>')+'</div></section></div>';
}
