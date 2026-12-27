let reviewedFilter='accepted';
function adminRecordRow(r,mode){
  let p=player(r.userId),l=level(r.levelId),status=r.status,date=new Date(r.date);
  let dateText=r.date&&!Number.isNaN(date.getTime())?date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
  let actions=mode==='pending'?
    '<button class="acceptAction" data-review-record="'+esc(r.id)+'" data-decision="accepted">Accept</button><button class="rejectAction" data-review-record="'+esc(r.id)+'" data-decision="rejected">Reject</button>':
    status==='accepted'?'<button class="removeRecord" data-remove-record="'+esc(r.id)+'">Remove</button>':
    '<button class="acceptAction" data-review-record="'+esc(r.id)+'" data-decision="accepted">Accept</button>';
  return '<article class="adminRecordRow"><div class="adminRecordInfo"><div class="adminRecordTitle"><b>'+esc(p?.name||'Player')+'</b><span>·</span><b>'+esc(l?.name||'Level')+'</b><span class="profilePercent">'+Number(r.progress)+'%</span></div>'+
    '<div class="adminRecordMeta">'+(mode==='pending'?'Pending review':esc(status))+(dateText?' · '+esc(dateText):'')+
    (r.video&&/^https:\/\//i.test(r.video)?' · <a href="'+esc(r.video)+'" target="_blank" rel="noopener noreferrer">Watch video ↗</a>':'')+'</div>'+
    (r.comment&&mode!=='pending'?'<p class="adminRecordComment">'+esc(r.comment)+'</p>':'')+'</div><div class="adminRecordActions">'+actions+'</div></article>';
}
function reviewAuditMarkup(){
  let audit=state.audit||[];
  return '<details class="surface reviewAudit"><summary>Review audit log <span class="submissionCount">'+audit.length+'</span></summary>'+
    (audit.length?audit.map(a=>'<div class="historyrow"><b>'+esc(a.previous_status)+' → '+esc(a.new_status)+'</b><span>'+esc(player(a.actor_id)?.name||'Admin')+'</span>'+
      '<span class="hint">'+esc(new Date(a.date).toLocaleString())+'</span><span>'+esc(a.reason)+'</span></div>').join(''):'<p class="hint">No review changes logged yet.</p>')+'</details>';
}
function polishedAdminPage(){
  if(!state.user?.admin)return head('Admin panel','Admin access required.');
  let all=state.pending||[],pending=all.filter(r=>r.status==='pending').sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  let reviewed=all.filter(r=>r.status===reviewedFilter).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return head('Admin panel','Manage levels and review submitted records.')+
    '<section class="surface adminSection"><div class="adminSectionHead"><div><h2>Review inbox</h2><p class="hint">Only records awaiting a decision appear here.</p></div><span class="submissionCount">'+pending.length+'</span></div>'+
    (pending.length?'<div class="adminRecordList">'+pending.map(r=>adminRecordRow(r,'pending')).join('')+'</div>':'<div class="submissionEmpty">No records waiting for review.</div>')+'</section>'+
    '<section class="surface adminSection"><div class="adminSectionHead"><div><h2>Reviewed records</h2><p class="hint">Manage accepted, rejected, and removed records.</p></div></div>'+
    '<div class="reviewFilters">'+['accepted','rejected','removed'].map(s=>'<button data-review-filter="'+s+'" class="'+(reviewedFilter===s?'selected':'')+'">'+s[0].toUpperCase()+s.slice(1)+' <span>'+all.filter(r=>r.status===s).length+'</span></button>').join('')+'</div>'+
    (reviewed.length?'<div class="adminRecordList">'+reviewed.map(r=>adminRecordRow(r,'reviewed')).join('')+'</div>':'<div class="submissionEmpty">No '+reviewedFilter+' records.</div>')+'</section>'+
    reviewAuditMarkup()+
    '<section class="surface adminSection"><div class="adminSectionHead"><div><h2>Levels</h2><p class="hint">Manage list placements and details.</p></div><div class="actions"><button class="primary" data-action="newLevel">＋ Add level</button><button data-pointer-import>Import Pointercrate range</button><button data-align-scores>Align lower-rank scores</button><button data-action="promote">Grant admin access</button><button data-link-verifier>Link verifier account</button></div></div>'+
    (state.levels.length?state.levels.slice().sort((a,b)=>a.rank-b.rank).map(l=>'<div class="voteitem"><span class="name">#'+l.rank+' '+esc(l.name)+'</span><button data-edit-level="'+esc(l.id)+'">Edit</button></div>').join(''):'<p class="hint">No levels added yet.</p>')+'</section>';
}
function reviewDecisionDialog(id,status){
  let r=state.pending.find(x=>x.id===id);if(!r||!['accepted','rejected'].includes(status))return;
  let verb=status==='accepted'?'Accept':'Reject',l=level(r.levelId);
  modal('<h2>'+verb+' record</h2><p class="hint">'+esc(player(r.userId)?.name||'Player')+' · '+esc(l?.name||'Level')+' · '+Number(r.progress)+'%</p>'+
    (r.video&&/^https:\/\//i.test(r.video)?'<p><a href="'+esc(r.video)+'" target="_blank" rel="noopener noreferrer">Watch submitted video ↗</a></p>':'')+
    (r.notes?'<p class="hint">Player notes</p><p>'+esc(r.notes)+'</p>':'')+
    '<form id="decisionForm"><label class="fieldlabel" for="decisionComment">Review comment'+(status==='accepted'?' (optional)':'')+'</label>'+
    '<textarea id="decisionComment" rows="4" maxlength="2000" '+(status==='rejected'?'required minlength="3"':'')+' placeholder="'+(status==='rejected'?'Explain the rejection':'Add a note for the player')+'"></textarea>'+
    '<div class="actions"><button class="'+(status==='rejected'?'removeRecord':'primary')+'" type="submit">Confirm '+verb.toLowerCase()+'</button></div></form>');
  $('decisionForm').onsubmit=e=>{e.preventDefault();perform(async()=>{
    let comment=$('decisionComment').value.trim();if(status==='rejected'&&comment.length<3)throw Error('Enter a reason for rejection.');
    await api('review',{id,status,comment});$('modal').close();await refresh();toast('Record '+status+'.');
  })};
}
document.addEventListener('click',e=>{
  let b=e.target.closest('button');if(!b)return;
  if(b.dataset.reviewFilter){reviewedFilter=b.dataset.reviewFilter;render()}
  if(b.dataset.reviewRecord)reviewDecisionDialog(b.dataset.reviewRecord,b.dataset.decision);
});
document.addEventListener('click',e=>{
  if(!e.target.closest('[data-align-scores]'))return;
  modal('<h2>Align lower-rank scores</h2><p>Set scores below #20 to 3 fewer points per rank, using #20 as the anchor. Scores stop at zero.</p><div class="actions"><button class="primary" id="confirmAlignScores">Apply scores</button></div>');
  $('confirmAlignScores').onclick=()=>perform(async()=>{await api('alignScores');$('modal').close();await refresh();toast('Lower-rank scores aligned.')});
});
