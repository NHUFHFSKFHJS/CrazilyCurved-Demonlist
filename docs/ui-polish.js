function accountIcon(){
  return '<svg class="accountIcon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9" r="3"/><path d="M5.7 19c.9-3.2 3.2-5 6.3-5s5.4 1.8 6.3 5"/></svg>';
}
function downIcon(){
  return '<svg class="downIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
}
function verifiedName(name){
  return '<span class="verifiedName"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.3 2 3-.2 1.2 2.8 2.7 1.4-.5 3 1.1 2.8-2.2 2.1-.7 2.9-3 .5L12 21l-2.7-1.7-3-.5-.7-2.9-2.2-2.1 1.1-2.8-.5-3 2.7-1.4L8 3.8l3 .2z"/><path d="m8.5 11.8 2.4 2.5 4.8-5"/></svg>'+esc(name)+'</span>';
}
function initLevelPicker(){
  let search=$('levelSearch'),select=$('levelChoice');if(!search||!select)return;
  let wrap=document.createElement('div');wrap.className='levelpicker';
  search.before(wrap);wrap.append(search,select);select.hidden=true;select.required=false;
  let popup=document.createElement('div');popup.className='pickerPopup';popup.id='levelPickerOptions';popup.setAttribute('role','listbox');popup.hidden=true;wrap.append(popup);
  search.required=true;search.setAttribute('role','combobox');search.setAttribute('aria-autocomplete','list');
  search.setAttribute('aria-controls',popup.id);search.setAttribute('aria-expanded','false');search.autocomplete='off';
  let options=[],active=-1;
  function close(){popup.hidden=true;search.setAttribute('aria-expanded','false');search.removeAttribute('aria-activedescendant');active=-1}
  function label(l){return '#'+l.rank+' · '+l.name}
  function choose(i){
    let l=options[i];if(!l)return;
    select.value=l.id;search.value=label(l);search.setCustomValidity('');close();search.focus();
  }
  function highlight(i){
    if(!options.length)return;active=(i+options.length)%options.length;
    popup.querySelectorAll('[role="option"]').forEach((el,j)=>{el.classList.toggle('highlight',j===active);el.setAttribute('aria-selected',String(j===active))});
    let el=popup.querySelector('#pickerOption'+active);if(el){search.setAttribute('aria-activedescendant',el.id);el.scrollIntoView({block:'nearest'})}
  }
  function open(q=''){
    options=state.levels.slice().sort((a,b)=>a.rank-b.rank).filter(l=>label(l).toLowerCase().includes(q.toLowerCase()));
    popup.innerHTML=options.length?options.map((l,i)=>'<button type="button" role="option" aria-selected="false" tabindex="-1" id="pickerOption'+i+'"><span class="pickerRank">#'+l.rank+'</span>'+esc(l.name)+'</button>').join(''):'<div class="pickerEmpty">No matching levels</div>';
    popup.querySelectorAll('button').forEach((b,i)=>{b.onpointerdown=e=>e.preventDefault();b.onclick=()=>choose(i)});
    popup.hidden=false;search.setAttribute('aria-expanded','true');active=-1;
  }
  search.onfocus=()=>open(select.value?'':search.value);
  search.onclick=()=>{if(popup.hidden)open(select.value?'':search.value)};
  search.oninput=()=>{select.value='';search.setCustomValidity('Choose a level from the dropdown.');open(search.value)};
  search.onkeydown=e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();if(popup.hidden)open(select.value?'':search.value);
      highlight(active<0?(e.key==='ArrowDown'?0:options.length-1):active+(e.key==='ArrowDown'?1:-1));
    }else if(e.key==='Enter'&&!popup.hidden&&active>=0){e.preventDefault();choose(active)}
    else if(e.key==='Escape'){e.preventDefault();close()}
    else if(e.key==='Tab')close();
  };
  wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))close()};
}
function submissionHistory(){
  let records=(state.own||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  let labels={accepted:'Accepted',pending:'Pending',rejected:'Rejected',removed:'Removed'};
  let icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></svg>';
  let cards=records.map(r=>{
    let l=level(r.levelId),status=Object.hasOwn(labels,r.status)?r.status:'pending';
    let date=new Date(r.date),dateText=r.date&&!Number.isNaN(date.getTime())?date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
    return '<article class="submissionCard"><div class="submissionTop"><div><div class="submissionKicker">'+(l?'#'+l.rank+' · Classic list':'Record submission')+'</div>'+
      (l?'<button class="submissionLevel" data-open-level="'+l.rank+'">'+esc(l.name)+'</button>':'<b>Unknown level</b>')+'</div>'+
      '<span class="statusBadge status-'+status+'"><i></i>'+labels[status]+'</span></div>'+
      '<div class="submissionMeta"><span>Progress <b>'+Number(r.progress)+'%</b></span>'+(dateText?'<span>Submitted <b>'+esc(dateText)+'</b></span>':'')+
      (r.video&&/^https:\/\//i.test(r.video)?'<a href="'+esc(r.video)+'" target="_blank" rel="noopener noreferrer">Watch video ↗</a>':'')+'</div>'+
      (r.comment?'<div class="reviewComment"><span>Admin comment</span><p>'+esc(r.comment)+'</p></div>':'')+'</article>';
  }).join('');
  return '<section class="surface submissionsPanel"><div class="submissionsHeading"><span class="submissionsIcon">'+icon+'</span><div><h2>My submissions</h2><p class="hint">Your records and review feedback.</p></div><span class="submissionCount">'+records.length+'</span></div>'+
    (cards?'<div class="submissionList">'+cards+'</div>':'<div class="submissionEmpty">No submissions yet. Your records will appear here after you submit them.</div>')+'</section>';
}
