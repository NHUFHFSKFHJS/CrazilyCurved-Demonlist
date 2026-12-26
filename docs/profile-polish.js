function countryDisplay(code){
  return COUNTRY_CODES.includes(code)?'<span class="countryDisplay"><span class="countryFlag" aria-hidden="true">'+countryFlag(code)+'</span>'+esc(countryName(code))+'</span>':'';
}
function profileStatIcon(kind){
  return kind==='score'?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></svg>':
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 2h8"/></svg>';
}
function profileChevron(){return '<svg class="profileChevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'}
function polishedProfilePage(id){
  let p=player(id);if(!p)return '<p>Profile not found.</p>';
  let records=best(id),rank=ranked().findIndex(x=>x.id===id)+1;
  let thumbnails=records.slice(0,6).map(r=>level(r.levelId)).filter(l=>l.thumbnail).map(l=>l.thumbnail);
  let art=thumbnails.map(src=>'<img src="'+esc(src)+'" alt="">').join('');
  let backdrop=thumbnails.length===1?'<div class="heroBackdrop"><img src="'+esc(thumbnails[0])+'" alt=""></div>':'';
  let own=state.user?.id===id;
  let hardest=records.length?level(records[0].levelId):null;
  return '<section class="profileHero"><div class="profileHeroArt '+(art?'hasArt':'noArt')+(thumbnails.length===1?' singleArt':'')+'">'+backdrop+art+'</div>'+
    '<div class="profileHeroBody"><div class="profileAvatar">'+avatarContents(p)+'</div>'+
    '<div class="profileIdentity"><div class="profileName">'+(rank?'<span class="rank">#'+rank+'</span>':'')+'<h1>'+esc(p.name)+'</h1></div>'+
    (countryDisplay(p.country)||(own?'<span class="hint">Country not set</span>':''))+'</div>'+
    (p.verifierOnly?'<span class="hint">Verifier profile · unclaimed</span>':'')+
    (own?'<button class="profileSettingsBtn" data-action="settings">Profile settings</button>':'')+'</div></section>'+
    '<div class="profilegrid"><div><div class="surface"><h2>Completed levels</h2>'+
    (records.length?'<div class="profileLevelList">'+records.map(r=>{let l=level(r.levelId);return '<button class="profileLevelRow" data-open-level="'+l.rank+'"><span class="rank">#'+l.rank+'</span><span class="profileLevelInfo"><span class="profileLevelName">'+esc(l.name)+(r.verification?' <small class="hint">· Verified</small>':'')+'</span><span class="profilePercent">100%</span></span>'+profileChevron()+'</button>'}).join('')+'</div>':'<p class="hint">No accepted completions yet.</p>')+'</div></div>'+
    '<div class="profileSide"><div class="surface profileScore"><div class="profileStatIcon">'+profileStatIcon('score')+'</div><div><div class="profileStatLabel">Total score</div><strong>'+points(total(id))+' <small>pts</small></strong></div></div>'+
    '<div class="surface profileHardest"><div class="profileStatHeading"><span class="profileStatIcon">'+profileStatIcon('trophy')+'</span><h2>Hardest completed</h2></div>'+
    (hardest?'<button class="hardestPreview" data-open-level="'+hardest.rank+'">'+(hardest.thumbnail?'<img src="'+esc(hardest.thumbnail)+'" alt="">':'<span class="hardestFallback">◇</span>')+
      '<span class="hardestCaption"><span class="rank">#'+hardest.rank+'</span><b>'+esc(hardest.name)+'</b>'+profileChevron()+'</span></button>':'<p class="hint">No completed levels.</p>')+'</div></div></div>';
}
let leaderboardView='all';
function polishedPlayerPage(){
  let rankedPlayers=ranked(),verifiers=rankedPlayers.filter(p=>isVerifierPlayer(p.id));
  let list=rankedPlayers.filter(p=>p.name.toLowerCase().includes(query)&&(leaderboardView==='all'||isVerifierPlayer(p.id)));
  return head('Player Leaderboard','Rankings of the most accomplished demon slayers.')+toolbar('Search players')+
    '<div class="leaderboardTabs" aria-label="Leaderboard filter"><button data-leaderboard-view="all" aria-pressed="'+(leaderboardView==='all')+'">All players</button>'+
    '<button data-leaderboard-view="verifiers" aria-pressed="'+(leaderboardView==='verifiers')+'">Verifiers · '+verifiers.length+'</button></div>'+
    (list.length?list.map(p=>'<button class="playerrow" data-profile="'+esc(p.id)+'"><span class="medal">#'+(rankedPlayers.findIndex(x=>x.id===p.id)+1)+'</span>'+
      '<span class="avatar">'+avatarContents(p)+'</span><span class="playerIdentity"><span class="playername">'+esc(p.name)+(isVerifierPlayer(p.id)?' <span class="verifierBadge">✓ Verifier</span>':'')+'</span>'+countryDisplay(p.country)+'</span>'+
      '<span class="score">'+points(total(p.id))+'<div class="small">PTS</div></span> ›</button>').join(''):
      '<div class="surface hint">No matching players with accepted completions yet.</div>');
}
document.addEventListener('click',e=>{
  let b=e.target.closest('[data-leaderboard-view]');if(!b)return;
  leaderboardView=b.dataset.leaderboardView;render();
});
function initCountrySettings(){
  let pass=$('passForm');if(!pass||!state.user)return;
  let form=document.createElement('form');form.id='countryForm';form.className='countryForm';
  form.innerHTML='<label class="fieldlabel" for="countrySelect">Country</label>'+
    '<select class="forminput" id="countrySelect"></select>'+
    '<p class="hint">Your chosen country appears on your public profile and leaderboard.</p>'+
    '<button class="primary" type="submit">Save country</button>';
  pass.insertAdjacentElement('afterend',form);
  let selected=state.user.country||'',select=$('countrySelect');
  select.innerHTML='<option value="">No country selected</option>'+countryOptions().map(o=>'<option value="'+o.code+'">'+esc(o.name)+'</option>').join('');
  select.value=selected;
  form.onsubmit=e=>{e.preventDefault();perform(async()=>{
    await api('country',{country:select.value});$('modal').close();await refresh();toast('Country saved.');
  })};
}
