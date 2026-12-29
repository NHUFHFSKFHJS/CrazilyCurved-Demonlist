// Level detail pages and editor. Shared helpers are supplied by app.js.
let detailTab='records',playingVideo=false;
function levelAt(rank){return state.levels.find(l=>l.rank===Number(rank))}
function youtubeId(url){
  try{
    let u=new URL(url),h=u.hostname.toLowerCase(),id='';
    if(h==='youtu.be')id=u.pathname.slice(1);
    else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(h))
      id=u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})/)?.[1]||'';
    return /^[\w-]{11}$/.test(id)?id:'';
  }catch{return ''}
}
function detailPage(rank){
  rank=Number(rank);let l=levelAt(rank),section=rank<=75?'Main list':rank<=100?'Extended list':'Legacy list';
  let nav='<div class="detailnav"><button data-open-level="'+(rank-1)+'" '+(rank<=1?'disabled':'')+' aria-label="Previous level">‹</button><span class="rank">#'+rank+'</span><button data-open-level="'+(rank+1)+'" '+(!levelAt(rank+1)&&rank>=100?'disabled':'')+' aria-label="Next level">›</button></div>';
  if(!l)return '<div class="levelpage"><button data-back-list>← Back to list</button><div class="detailtitle">'+nav+'<h1>Empty slot</h1></div><div class="surface"><p class="hint">No level has been placed here yet.</p>'+(state.user?.admin?'<button class="primary" data-edit-level="" data-rank="'+rank+'">Add level</button>':'')+'</div></div>';
  let vid=youtubeId(l.video_url);
  let records=state.records.filter(r=>r.levelId===l.id).sort((a,b)=>b.progress-a.progress||String(a.date).localeCompare(String(b.date)));
  let history=(state.history||[]).filter(h=>h.level_id===l.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  let complete=records.filter(r=>r.progress===100).length;
  let poster=playingVideo&&vid?'<iframe title="Level verification video" src="https://www.youtube-nocookie.com/embed/'+vid+'?autoplay=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>':
    '<div class="detailposter">'+(l.thumbnail?'<img src="'+esc(l.thumbnail)+'" alt="Level thumbnail">':'<div class="posterempty">◇</div>')+(vid?'<button class="playlevel" data-play-level aria-label="Play verification video">▶</button>':'')+'</div>';
  const row=(label,value,copy=false)=>'<div class="detailrow"><span>'+label+'</span><b>'+esc(value||'—')+(copy&&value?'<button class="copybtn" data-copy="'+esc(value)+'" title="Copy level ID">▣</button>':'')+'</b></div>';
  let score=(label,value)=>'<div class="scoresurface"><div>'+label+'</div><strong>'+points(value)+' <small>pts</small></strong></div>';
  let tabContent=detailTab==='history'?
    '<div class="surface detailrecords"><h2>Placement history</h2>'+(history.length?history.map(h=>'<div class="historyrow"><b>#'+h.rank+'</b><span>'+points(h.points)+' pts</span><span class="spacer"></span><span class="hint">'+esc(new Date(h.date).toLocaleDateString())+'</span></div>').join(''):'<p class="hint">No placement history yet.</p>')+'</div>':
    '<div class="surface detailrecords"><div class="recordhead"><span class="recordicon">♜</span><div><h2>Records</h2><div class="hint">'+records.length+' records · '+complete+' completed</div></div></div>'+
    (records.length?records.map(r=>'<div class="recordline"><button class="recordplayer" data-profile="'+esc(r.userId)+'">'+esc(player(r.userId)?.name||'Player')+(r.verification?' <small>· Verifier</small>':'')+'</button><span class="spacer"></span><b>'+Number(r.progress)+'%</b>'+(r.video&&/^https:\/\//i.test(r.video)?'<a href="'+esc(r.video)+'" target="_blank" rel="noopener noreferrer" aria-label="Watch record video">▷</a>':'')+'</div>').join(''):'<p class="hint">No accepted records yet.</p>')+'</div>';
  return '<div class="levelpage"><div class="detailtitle">'+nav+'<h1>'+esc(l.name)+'</h1><span class="sectionpill">'+section+'</span><div class="spacer"></div><div class="creditline">Created by <b>'+esc(firstCreator(l.creator)||'Unknown')+'</b><br>Verified by '+(l.verifier?'<button class="verifierCredit" data-profile="'+esc(verifierProfileId(l.verifier))+'">'+verifiedName(l.verifier)+'</button>':'<b>Unknown</b>')+'</div></div>'+
    (l.description?'<p class="leveldesc">'+esc(l.description)+'</p>':'')+
    '<div class="detailcolumns"><div><div class="videopanel">'+poster+'</div><div class="detailactions">'+
    (l.gd_id&&/^\d+$/.test(l.gd_id)?'<a class="softbutton" href="https://gdbrowser.com/'+l.gd_id+'" target="_blank" rel="noopener noreferrer">↗ GD Browser</a>':'<button disabled>↗ GD Browser</button>')+
    (state.user?.admin?'<button data-edit-level="'+esc(l.id)+'">Edit level</button>':'')+'</div>'+
    '<div class="detailtabs"><button data-detail-tab="records" class="'+(detailTab==='records'?'selected':'')+'">♜ Records <span>'+records.length+'</span></button><button data-detail-tab="history" class="'+(detailTab==='history'?'selected':'')+'">⌁ Placement history</button></div>'+tabContent+'</div>'+
    '<aside><div class="surface levelstats"><div class="statlabel">LEVEL DETAILS</div>'+row('ID',l.gd_id,true)+row('Length',l.duration)+row('Version',l.game_version)+(l.list_percent!=null?row('List percent',l.list_percent+'%'):'')+'</div>'+
    score('TOTAL SCORE (100%)',l.points)+(l.list_percent!=null&&l.list_points!=null?score('LIST PERCENT ('+Number(l.list_percent)+'%)',l.list_points):'')+'</aside></div></div>';
}
function detailedLevelEditor(id){
  let l=level(id)||{};
  modal('<h2>'+(id?'Edit level':'Add level')+'</h2><form id="levelForm">'+
    (!id?'<section class="gdlImport"><div class="gdlImportHead"><b>Import from Global Demonlist</b><span class="sectionpill">Optional</span></div>'+
      '<label class="fieldlabel" for="gdlSearch">Find a level</label><input class="forminput" id="gdlSearch" autocomplete="off" placeholder="Name, GD ID or demonlist.org link">'+
      '<p class="hint" id="gdlMessage" role="status">Search by name, Geometry Dash ID or Demonlist link.</p><div id="gdlResults" class="gdlResults"></div></section>':'')+
    field('Rank','rank','number',l.rank||1,'min="1" step="1" required')+
    '<p class="hint">An occupied rank shifts the levels below it to make room.</p>'+
    field('Level name','levelName','text',l.name||'','required maxlength="100"')+
    field('Creator','creator','text',l.creator||'')+field('Verifier','verifier','text',l.verifier||'')+
    field('Points','levelPoints','number',crystalRankPoints(l.rank||1),'min="0" step="0.01" readonly required')+
    field('Thumbnail HTTPS URL','thumbnail','url',l.thumbnail||'')+
    field('Verification YouTube URL','videoUrl','url',l.video_url||'')+
    field('Geometry Dash level ID','gdId','text',l.gd_id||'','pattern="[0-9]*"')+
    field('Length','duration','text',l.duration||'','placeholder="2:46"')+
    field('Game version','gameVersion','text',l.game_version||'','placeholder="2.2"')+
    field('List percent','listPercent','number',l.list_percent??'','min="1" max="100"')+
    field('List percent points','listPoints','number',l.list_points??'','min="0" step="0.01"')+
    '<label class="fieldlabel" for="levelDescription">Description</label><textarea id="levelDescription" maxlength="500">'+esc(l.description||'')+'</textarea>'+
    '<div class="actions"><button class="primary">Save level</button></div></form>');
  $('rank').addEventListener('input',()=>{$('levelPoints').value=crystalRankPoints(Number($('rank').value))});
  if(!id)initGdlImport();
  $('levelForm').onsubmit=e=>{e.preventDefault();perform(async()=>{
    let val=id=>$(id).value.trim(),num=id=>val(id)===''?null:Number(val(id));
    if(val('videoUrl')&&!youtubeId(val('videoUrl')))throw Error('Use a valid YouTube verification URL.');
    if(val('thumbnail')&&!/^https:\/\//i.test(val('thumbnail')))throw Error('Use an HTTPS thumbnail URL.');
    await api('level',{id,rank:num('rank'),name:val('levelName'),creator:val('creator'),verifier:val('verifier'),points:num('levelPoints'),thumbnail:val('thumbnail'),
      video_url:val('videoUrl'),gd_id:val('gdId'),duration:val('duration'),
      game_version:val('gameVersion'),list_percent:num('listPercent'),list_points:num('listPoints'),description:val('levelDescription')});
    $('modal').close();await refresh();toast('Level saved.');
  })};
}
document.addEventListener('click',e=>{
  let b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-open-level')){let r=Number(b.dataset.openLevel);if(r>=1&&Number.isSafeInteger(r))go('level',String(r));}
  else if(b.hasAttribute('data-back-list'))go('list');
  else if(b.hasAttribute('data-detail-tab')){detailTab=b.dataset.detailTab;render()}
  else if(b.hasAttribute('data-play-level')){playingVideo=true;render()}
  else if(b.hasAttribute('data-copy'))navigator.clipboard?.writeText(b.dataset.copy).then(()=>toast('Level ID copied.')).catch(()=>toast('Could not copy level ID.'));
});
