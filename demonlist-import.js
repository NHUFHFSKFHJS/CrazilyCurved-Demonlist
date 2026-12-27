// Read-only Global Demonlist API integration. Saving uses the normal admin flow.
const GDL_API='https://api.demonlist.org';
let gdlCatalog=null;
async function gdlGet(path){
  let response=await fetch(GDL_API+path,{headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('Global Demonlist is unavailable. Try again later.');
  let body=await response.json();
  if(body.message!=='success')throw Error('Global Demonlist could not find that level.');
  return body.data;
}
function getGdlCatalog(){
  if(!gdlCatalog)gdlCatalog=gdlGet('/level/classic/list').then(d=>{
    if(!Array.isArray(d.levels))throw Error('Unexpected Global Demonlist response.');
    return d.levels;
  }).catch(e=>{gdlCatalog=null;throw e});
  return gdlCatalog;
}
function gdlSearchTerm(input){
  let q=String(input||'').trim();
  if(/^https?:\/\//i.test(q)){
    let u;try{u=new URL(q)}catch{throw Error('Enter a valid Demonlist link.')}
    if(!['demonlist.org','www.demonlist.org','api.demonlist.org'].includes(u.hostname))throw Error('Use a demonlist.org link.');
    q=u.searchParams.get('ingame_id')||u.pathname.match(/\d+(?=\/?$)/)?.[0]||'';
    if(!q)throw Error('That link has no level ID. Search by level name instead.');
  }
  return q.toLowerCase();
}
function searchGdl(levels,input){
  let q=gdlSearchTerm(input);
  if(!q)return [];
  return levels.filter(l=>String(l.name||'').toLowerCase().includes(q)||
    String(l.ingame_id)===q||String(l.id)===q||String(l.placement)===q).slice(0,15);
}
function gdlLevelFields(d){
  let seconds=Number(d.length),vid=d.verification?.video_url||'';
  let videoId=youtubeId(vid);
  return {levelName:d.name||'',creator:d.creator||d.holder||'',verifier:d.verification?.username||'',
    gdId:String(d.ingame_id||''),duration:Number.isFinite(seconds)&&seconds>0?Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0'):'',
    gameVersion:d.game_version==null?'':String(d.game_version),levelDescription:d.description||'',
    videoUrl:videoId?'https://youtu.be/'+videoId:'',thumbnail:videoId?'https://i.ytimg.com/vi/'+videoId+'/mqdefault.jpg':'',
    listPercent:d.list_percent??''};
}
function initGdlImport(){
  let input=$('gdlSearch'),results=$('gdlResults'),message=$('gdlMessage');
  if(!input||!results||!message)return;
  let timer,sequence=0;
  input.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  input.oninput=()=>{
    clearTimeout(timer);let seq=++sequence,q=input.value.trim();
    results.innerHTML='';message.textContent=q?'Searching…':'Search by name, Geometry Dash ID or Demonlist link.';
    if(!q)return;
    timer=setTimeout(async()=>{
      try{
        let matches=searchGdl(await getGdlCatalog(),q);if(seq!==sequence)return;
        results.innerHTML=matches.map(l=>'<button type="button" class="gdlResult" data-gdl-id="'+Number(l.ingame_id)+'"><span><b>'+esc(l.name)+'</b><small>'+esc(l.verifier?.username||'Unknown verifier')+' · GD '+Number(l.ingame_id)+'</small></span><span class="rank">GDL #'+Number(l.placement)+'</span></button>').join('');
        message.textContent=matches.length?'Choose a result to fill the form.':'No matching levels found.';
      }catch(e){if(seq===sequence)message.textContent=e.message}
    },250);
  };
  results.onclick=async e=>{
    let b=e.target.closest('[data-gdl-id]');if(!b)return;
    let id=b.dataset.gdlId,seq=++sequence;
    if(state.levels.some(l=>String(l.gd_id)===id)){message.textContent='This GD level is already on your list. Edit its existing entry.';return}
    message.textContent='Loading level details…';b.disabled=true;
    try{
      let d=await gdlGet('/level/classic/get?ingame_id='+encodeURIComponent(id));
      if(seq!==sequence||!$('levelForm'))return;
      for(let [key,value] of Object.entries(gdlLevelFields(d)))if($(key))$(key).value=value;
      if(Number($('levelPoints').value)===0&&Number.isFinite(Number(d.points)))$('levelPoints').value=Number(d.points);
      results.innerHTML='';message.textContent='Imported '+d.name+'. Check your rank and points, then save.';
    }catch(err){if(seq===sequence)message.textContent=err.message}
    finally{b.disabled=false}
  };
}
