const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={user:null,levels:[],players:[],records:[],own:[],pending:[]},page='list',profileId='',view='list',query='',filter='all',snow=true;
const points=n=>Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
const level=id=>state.levels.find(l=>l.id===id);
const player=id=>state.players.find(p=>p.id===id);
const completed=id=>state.records.filter(r=>r.userId===id&&r.progress===100);
function best(id){let m=new Map();for(let r of completed(id))if(level(r.levelId))m.set(r.levelId,r);return [...m.values()].sort((a,b)=>level(a.levelId).rank-level(b.levelId).rank)}
function total(id){return best(id).reduce((s,r)=>s+level(r.levelId).points,0)}
function ranked(){return state.players.filter(p=>best(p.id).length).sort((a,b)=>total(b.id)-total(a.id)||a.name.localeCompare(b.name))}
async function api(route,data){let r=await fetch('/api/'+route,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});let d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d}
async function refresh(){state=await api('state');render()}
let toastTimer;
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3500)}
function closeMenus(){document.querySelectorAll('.dropdown').forEach(m=>m.hidden=true);document.querySelectorAll('[data-menu]').forEach(b=>b.setAttribute('aria-expanded','false'))}
function go(p,id=''){
  if(p==='level'){detailTab='records';playingVideo=false;history.pushState({page:p,id},'','#level/'+Number(id))}
  else if(location.hash.startsWith('#level/'))history.pushState({page:p,id},'',location.pathname+location.search);
  page=p;profileId=id;query='';closeMenus();render();window.scrollTo({top:0,behavior:'smooth'})
}
function restoreLevelRoute(){
  let m=location.hash.match(/^#level\/(\d{1,3})$/),n=Number(m?.[1]);
  page=m&&n>=1&&n<=100?'level':'list';profileId=page==='level'?String(n):'';
  detailTab='records';playingVideo=false;render();
}
window.addEventListener('popstate',restoreLevelRoute);
function modal(html){$('modal').innerHTML=html+'<div class="actions"><button data-action="close">Close</button></div>';if(!$('modal').open)$('modal').showModal()}
function field(label,id,type='text',value='',extra=''){return '<label class="fieldlabel" for="'+id+'">'+label+'</label><input class="forminput" id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+extra+'>'}
function head(title,sub){return '<div class="pagehead"><h1>'+title+'</h1><div class="sub">'+sub+'</div></div>'}
function toolbar(placeholder){return '<div class="toolbar"><button class="tool" data-action="filters" title="Filters" aria-label="Filters">☷</button><div class="search">⌕ <input id="search" placeholder="'+placeholder+'" value="'+esc(query)+'"></div>'+(page==='list'?'<div class="switch"><button data-view="list" class="'+(view==='list'?'on':'')+'" title="List view">☰</button><button data-view="grid" class="'+(view==='grid'?'on':'')+'" title="Grid view">⊞</button></div>':'')+'</div><div id="filterArea"></div>'}
function thumb(l){return '<div class="thumb">'+(l?.thumbnail?'<img src="'+esc(l.thumbnail)+'" alt="" loading="lazy">':'◇')+'</div>'}
function listPage(){let slots=Array.from({length:100},(_,i)=>({rank:i+1,...state.levels.find(l=>l.rank===i+1)}));
let html=toolbar('Search levels');
for(let [start,end,label] of [[1,75,'Main list'],[76,100,'Extended list']]){
let subset=slots.filter(l=>l.rank>=start&&l.rank<=end&&(!query||[l.name||'Empty slot',l.creator,l.verifier,l.rank].join(' ').toLowerCase().includes(query))&&(filter!=='completed'||(state.user&&best(state.user.id).some(r=>r.levelId===l.id))));
if(!subset.length)continue;
html+='<div class="section">'+label+' <span>#'+start+'–'+end+'</span></div><div class="cards '+(view==='grid'?'grid':'')+'">'+subset.map(l=>'<button class="card '+(state.user&&l.id&&best(state.user.id).some(r=>r.levelId===l.id)?'completed':'')+'" data-level="'+l.rank+'">'+thumb(l)+'<div class="info"><div class="heading"><span class="rank">#'+l.rank+'</span><span>'+esc(l.name||'Empty slot')+'</span></div><div class="meta">'+(l.name?esc(l.creator||'Unknown creator')+(l.verifier?' <span class="metaDot">·</span> '+verifiedName(l.verifier):''):'Add level details')+'</div><span class="pts">'+(l.name?points(l.points)+' PTS':'— PTS')+'</span>'+(state.user&&l.id&&best(state.user.id).some(r=>r.levelId===l.id)?'<span class="completionTag">✓ Completed</span>':'')+'</div><span class="shine" aria-hidden="true"></span></button>').join('')+'</div>'}
return html||'<p class="hint">No matching levels.</p>'}
function playerPage(){let list=ranked().filter(p=>p.name.toLowerCase().includes(query));return head('Player Leaderboard','Rankings of the most accomplished demon slayers.')+toolbar('Search players')+(list.length?list.map(p=>{let rank=ranked().findIndex(x=>x.id===p.id)+1;return '<button class="playerrow" data-profile="'+p.id+'"><span class="medal">#'+rank+'</span><span class="avatar">'+esc(p.name[0].toUpperCase())+'</span><span class="playername">'+esc(p.name)+'</span><span class="score">'+points(total(p.id))+'<div class="small">PTS</div></span>›</button>'}).join(''):'<div class="surface hint">No completed records yet. Players appear here after an admin accepts a 100% record.</div>')}
function profilePage(id){let p=player(id);if(!p)return '<p>Profile not found.</p>';let records=best(id),rank=ranked().findIndex(x=>x.id===id)+1;
let banner=records.slice(0,6).map(r=>level(r.levelId)).filter(l=>l.thumbnail).map(l=>'<img src="'+esc(l.thumbnail)+'" alt="">').join('');
return '<div class="surface"><div class="banner">'+banner+'</div><div class="avatar">'+esc(p.name[0].toUpperCase())+'</div><div class="pagehead"><h1>'+(rank?'<span class="rank">#'+rank+'</span> ':'')+esc(p.name)+'</h1><div class="sub">Player profile</div></div></div><div class="profilegrid"><div><div class="surface"><h2>Completed levels</h2>'+(records.length?records.map(r=>'<div class="voteitem"><span class="pill">#'+level(r.levelId).rank+'</span> '+esc(level(r.levelId).name)+' <span class="spacer"></span>100%</div>').join(''):'<p class="hint">No accepted completions yet.</p>')+'</div></div><div><div class="surface"><div class="small">TOTAL SCORE</div><h2>'+points(total(id))+' pts</h2></div><div class="surface"><div class="small">HARDEST COMPLETED</div>'+(records.length?thumb(level(records[0].levelId))+'<h3>'+esc(level(records[0].levelId).name)+'</h3>':'<p class="hint">No completed levels.</p>')+'</div></div></div>'}
function submitPage(){if(!state.user)return head('Submit Record','Share your achievement with the community.')+'<div class="surface formbox"><p>Sign in to submit a record.</p><button class="primary" data-action="login">Sign in or create account</button></div>';
return '<div class="formbox">'+head('Submit Record','Share your achievement with the community.')+'<form class="surface" id="submitForm"><label class="fieldlabel" for="levelSearch">Level</label><input class="forminput" id="levelSearch" placeholder="Search level name or rank" autocomplete="off"><select id="levelChoice" class="forminput" required><option value="">Choose a level</option>'+levelOptions('')+'</select><p class="hint">Choose a level from the list.</p>'+field('Progress (%)','progress','number','100','min="1" max="100" required')+field('Video','video','url','','placeholder="https://youtu.be/..." required')+'<p class="hint">Link to a video showing your record.</p><label class="fieldlabel" for="notes">Notes or comments (optional)</label><textarea id="notes" rows="4" maxlength="2000" placeholder="Anything the list staff should know?"></textarea><label class="check"><input id="agree" type="checkbox" required> I confirm this record is genuine and agree to the submission guidelines.</label><p class="hint">Submit your own gameplay with a working HTTPS video link. An admin will review it.</p><button class="primary" type="submit">➤ Submit</button></form><div class="surface" style="margin-top:18px"><h2>My submissions</h2>'+(state.own.length?state.own.slice().reverse().map(r=>'<div class="voteitem"><div><b>'+esc(level(r.levelId)?.name||'Level')+' · '+r.progress+'%</b><div class="small">'+esc(r.status)+' '+esc(r.comment)+'</div></div></div>').join(''):'<p class="hint">Your submissions and review comments will appear here.</p>')+'</div></div>'}
function levelOptions(q){return state.levels.slice().sort((a,b)=>a.rank-b.rank).filter(l=>(l.name+' '+l.rank).toLowerCase().includes(q)).map(l=>'<option value="'+l.id+'">#'+l.rank+' · '+esc(l.name)+'</option>').join('')}
function adminPage(){if(!state.user?.admin)return head('Admin panel','Admin access required.');
return head('Admin panel','Manage levels and review submitted records.')+'<div class="actions"><button class="primary" data-action="newLevel">＋ Add level</button><button data-action="promote">Grant admin access</button></div><div class="surface" style="margin-top:16px"><h2>Levels</h2>'+(state.levels.length?state.levels.slice().sort((a,b)=>a.rank-b.rank).map(l=>'<div class="voteitem"><span class="name">#'+l.rank+' '+esc(l.name)+'</span><button data-edit-level="'+l.id+'">Edit</button></div>').join(''):'<p class="hint">No levels added yet.</p>')+'</div><h2 style="margin-top:22px">Record reviews</h2>'+(state.pending.length?state.pending.slice().reverse().map(r=>'<div class="surface review"><b>'+esc(player(r.userId)?.name||'Player')+' · '+esc(level(r.levelId)?.name||'Level')+' · '+r.progress+'%</b><p class="hint">'+esc(r.status)+' · '+esc(r.notes)+'</p><a href="'+esc(r.video)+'" target="_blank" rel="noopener noreferrer">Watch video ↗</a><label class="fieldlabel" for="comment-'+r.id+'">Review comment</label><textarea id="comment-'+r.id+'" maxlength="2000" placeholder="Explain a rejection or congratulate the player.">'+esc(r.comment)+'</textarea><div class="actions"><button data-review="'+r.id+'" data-status="accepted">Accept</button><button data-review="'+r.id+'" data-status="rejected">Reject</button></div></div>').join(''):'<div class="surface hint">No submissions to review.</div>')}
function render(){let acct=$('account');acct.innerHTML=state.user?'<button class="accountTrigger" data-menu="user" aria-label="Account menu" aria-haspopup="true">'+accountIcon()+esc(state.user.name)+downIcon()+'</button><div class="dropdown" id="user" hidden><button data-profile="'+state.user.id+'">View profile</button><button data-action="settings">Settings</button>'+(state.user.admin?'<button data-page="admin">Admin panel</button>':'')+'<button data-action="logout">Sign out</button></div>':'<button class="accountTrigger" data-action="login">'+accountIcon()+'Sign In</button>';
let main=$('main');main.className=page==='profile'||page==='level'?'wide':'';main.innerHTML=page==='list'?listPage():page==='players'?playerPage():page==='profile'?profilePage(profileId):page==='level'?detailPage(profileId):page==='submit'?submitPage():page==='admin'?adminPage():'';
if(page==='admin'&&state.user?.admin)enhanceAdminReviews(main);
if($('search'))$('search').oninput=e=>{let pos=e.target.selectionStart;query=e.target.value.toLowerCase();render();$('search')?.focus();$('search')?.setSelectionRange(pos,pos)};
if($('levelSearch'))initLevelPicker();
if($('submitForm'))$('submitForm').onsubmit=async e=>{e.preventDefault();await perform(async()=>{await api('submit',{levelId:$('levelChoice').value,progress:Number($('progress').value),video:$('video').value,notes:$('notes').value,agree:$('agree').checked});await refresh();toast('Record submitted for review.')})};
}
async function perform(fn){try{await fn()}catch(e){toast(e.message)}}
function login(register=false){modal('<h2>'+(register?'Create account':'Sign in')+'</h2><form id="authForm">'+field('Username','authName','text','','required autocomplete="username"')+field('Password','authPass','password','','required minlength="8" maxlength="128" autocomplete="'+(register?'new-password':'current-password')+'"')+'<div class="actions"><button class="primary">'+(register?'Create account':'Sign in')+'</button><button type="button" id="switchAuth">'+(register?'Have an account? Sign in':'Create account')+'</button></div></form>');
$('switchAuth').onclick=()=>login(!register);$('authForm').onsubmit=e=>{e.preventDefault();perform(async()=>{await api(register?'register':'login',{name:$('authName').value,password:$('authPass').value});$('modal').close();await refresh();toast(register?'Account created.':'Signed in.')})}}
function settings(){modal('<h2>Profile settings</h2><form id="passForm">'+field('Current password','current','password','','required autocomplete="current-password"')+field('New password','newPass','password','','required minlength="8" maxlength="128" autocomplete="new-password"')+'<div class="actions"><button class="primary">Change password</button></div></form><hr><label class="check"><input id="snowSetting" type="checkbox" '+(snow?'checked':'')+'> Animated snow</label>'+(!state.user.admin?'<p class="hint">First admin setup</p><form id="claimForm">'+field('Setup code from server console','code','password','','required')+'<div class="actions"><button>Claim admin access</button></div></form>':''));
$('passForm').onsubmit=e=>{e.preventDefault();perform(async()=>{await api('password',{current:$('current').value,newPassword:$('newPass').value});$('modal').close();toast('Password changed.')})};
$('snowSetting').onchange=e=>{snow=e.target.checked;drawSnow()};
if($('claimForm'))$('claimForm').onsubmit=e=>{e.preventDefault();perform(async()=>{await api('claim',{code:$('code').value});$('modal').close();await refresh();toast('Admin access enabled.')})}}
function levelEditor(id){return detailedLevelEditor(id)}
document.addEventListener('click',e=>{
let b=e.target.closest('button,a');if(!b){closeMenus();return}
if(b.dataset.menu){let m=$(b.dataset.menu),was=m.hidden;closeMenus();m.hidden=!was;b.setAttribute('aria-expanded',String(was));return}
closeMenus();
if(b.dataset.removeRecord)return removeRecordDialog(b.dataset.removeRecord);
if(b.dataset.page)return go(b.dataset.page);
if(b.dataset.profile)return go('profile',b.dataset.profile);
if(b.dataset.view){view=b.dataset.view;return render()}
if(b.dataset.level)return go('level',b.dataset.level);
if(b.hasAttribute('data-edit-level')){let id=b.dataset.editLevel;levelEditor(id);if(!id&&b.dataset.rank)$('rank').value=b.dataset.rank;return}
if(b.dataset.review)return perform(async()=>{await api('review',{id:b.dataset.review,status:b.dataset.status,comment:$('comment-'+b.dataset.review).value});await refresh();toast('Review saved.')});
switch(b.dataset.action){
case 'close':return $('modal').close();
case 'login':return login();
case 'settings':return settings();
case 'logout':return perform(async()=>{await api('logout',{});await refresh();go('list');toast('Signed out.')});
case 'newLevel':return levelEditor('');
case 'promote':modal('<h2>Grant admin access</h2><form id="promoteForm">'+field('Username','target','text','','required')+'<div class="actions"><button class="primary">Grant access</button></div></form>');$('promoteForm').onsubmit=e=>{e.preventDefault();perform(async()=>{await api('promote',{name:$('target').value});$('modal').close();await refresh();toast('Admin access granted.')})};return;
case 'filters':modal('<h2>Filters</h2><label class="fieldlabel">Show levels</label><select id="filterChoice"><option value="all">All</option><option value="completed" '+(filter==='completed'?'selected':'')+'>Only completed by me</option></select><div class="actions"><button class="primary" id="applyFilter">Apply</button></div>');$('applyFilter').onclick=()=>{filter=$('filterChoice').value;$('modal').close();if(page==='list')render();else toast('Level filter applies to the list.')};return;
}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus()});
let snowFrame=0,resizeSnow=null;
function drawSnow(){
  cancelAnimationFrame(snowFrame);
  if(resizeSnow){window.removeEventListener('resize',resizeSnow);resizeSnow=null}
  let el=$('snow');el.innerHTML='';if(!snow)return;
  let canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),flakes=[],w=0,h=0,last=0;
  el.append(canvas);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function reset(){
    w=window.innerWidth;h=window.innerHeight;
    let dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    flakes=Array.from({length:Math.min(180,Math.round(w*h/16000))},()=>{
      let depth=Math.random();
      return {x:Math.random()*w,y:Math.random()*h,r:.6+depth*2.2,
        speed:9+depth*30,alpha:.18+depth*.55,phase:Math.random()*Math.PI*2,
        crystal:depth>.96};
    });
  }
  function frame(t){
    let dt=last?Math.min((t-last)/1000,.05):0;last=t;
    ctx.clearRect(0,0,w,h);
    for(let f of flakes){
      if(!reduced){f.y+=f.speed*dt;f.x+=Math.sin(t*.0008+f.phase)*9*dt+3*dt}
      if(f.y>h+8){f.y=-8;f.x=Math.random()*w}
      if(f.x>w+8)f.x=-8;if(f.x< -8)f.x=w+8;
      ctx.globalAlpha=f.alpha;ctx.fillStyle='#e8edff';ctx.strokeStyle='#e8edff';
      if(f.crystal){
        ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.phase+(reduced?0:t*.00012));
        ctx.lineWidth=.7;ctx.beginPath();
        for(let j=0;j<6;j++){let a=j*Math.PI/3;ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*5,Math.sin(a)*5)}
        ctx.stroke();ctx.restore();
      }else{ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill()}
    }
    ctx.globalAlpha=1;if(!reduced)snowFrame=requestAnimationFrame(frame);
  }
  reset();resizeSnow=()=>{reset();if(reduced)frame(0)};
  window.addEventListener('resize',resizeSnow);snowFrame=requestAnimationFrame(frame);
}

function enhanceAdminReviews(main){
  main.querySelectorAll('button[data-review][data-status="accepted"]').forEach(b=>{
    let r=state.pending.find(x=>x.id===b.dataset.review);
    if(r?.status==='accepted')b.insertAdjacentHTML('afterend','<button class="removeRecord" data-remove-record="'+esc(r.id)+'">Remove from list</button>');
    if(r?.status==='removed')b.textContent='Restore record';
  });
  let audit=state.audit||[];
  main.insertAdjacentHTML('beforeend','<section class="surface auditPanel"><h2>Review audit log</h2><p class="hint">Recent status changes are visible to admins.</p>'+
    (audit.length?audit.map(a=>'<div class="historyrow"><b>'+esc(a.previous_status)+' → '+esc(a.new_status)+'</b><span>'+esc(player(a.actor_id)?.name||'Admin')+'</span><span class="spacer"></span><span class="hint">'+esc(new Date(a.date).toLocaleString())+'</span><span>'+esc(a.reason)+'</span></div>').join(''):'<p class="hint">No review changes logged yet.</p>')+'</section>');
}
function removeRecordDialog(id){
  let r=state.pending.find(x=>x.id===id&&x.status==='accepted');if(!r)return;
  modal('<h2>Remove record from list</h2><p class="hint">'+esc(player(r.userId)?.name||'Player')+' · '+esc(level(r.levelId)?.name||'Level')+' · '+Number(r.progress)+'%</p>'+
    '<p>This removes the record from public lists and score calculations. The record and reason remain in the admin audit trail.</p>'+
    '<form id="removeRecordForm"><label class="fieldlabel" for="removalReason">Reason for removal</label><textarea id="removalReason" required minlength="3" maxlength="2000" rows="4" placeholder="Describe the issue for the player and other admins."></textarea>'+
    '<div class="actions"><button class="removeRecord" type="submit">Confirm removal</button></div></form>');
  $('removeRecordForm').onsubmit=e=>{e.preventDefault();perform(async()=>{
    let reason=$('removalReason').value.trim();if(reason.length<3)throw Error('Enter a reason of at least 3 characters.');
    await api('remove',{id,reason});$('modal').close();await refresh();toast('Record removed from the list.');
  })};
}
let initialRoute=location.hash.match(/^#level\/(\d{1,3})$/);if(initialRoute&&Number(initialRoute[1])>=1&&Number(initialRoute[1])<=100){page='level';profileId=initialRoute[1]}
drawSnow();refresh().catch(()=>toast('Could not connect to the server.'));
