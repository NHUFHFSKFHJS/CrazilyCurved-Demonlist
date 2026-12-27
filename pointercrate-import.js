const POINTER_API='https://pointercrate.com/api/v2/demons';
async function pointerGet(path){
  let r=await fetch(POINTER_API+path,{headers:{Accept:'application/json'}});
  if(!r.ok)throw Error(r.status===429?'Pointercrate rate limit reached. Try again later.':'Pointercrate is unavailable. Try again later.');
  return r.json();
}
function pointerRangeSettings(){
  let number=id=>Number($(id).value);
  return {from:number('pointerFrom'),to:number('pointerTo'),startRank:number('pointerRank'),startPoints:number('pointerPoints')};
}
function validatePointerSettings(s){
  let count=s.to-s.from+1;
  if(!Number.isInteger(s.from)||s.from<1||!Number.isInteger(s.to)||count<1||count>100||
     !Number.isInteger(s.startRank)||s.startRank<1||s.startRank+count-1>100||
     !Number.isFinite(s.startPoints)||s.startPoints<0)
    throw Error('Choose up to 100 consecutive levels that fit within ranks 1–100.');
}
function matchGdlPercents(entries,catalog){
  let ids=new Map(),names=new Map();
  for(let l of catalog){
    if(l.ingame_id)ids.set(String(l.ingame_id),l);
    let key=String(l.name||'').trim().toLowerCase();
    if(!l.ingame_id&&key)names.set(key,names.has(key)?null:l);
  }
  return entries.map(e=>{
    let match=ids.get(String(e.gd_id))||names.get(String(e.name).trim().toLowerCase());
    let raw=match?.list_percent,pct=raw==null||raw===''?null:Number(raw);
    return {...e,list_percent:Number.isInteger(pct)&&pct>=1&&pct<=100?pct:null};
  });
}
function partitionPointerEntries(entries,levels,startRank){
  let nextRank=startRank;
  return entries.map((entry,index)=>{
    let existing=levels.find(l=>(entry.gd_id&&String(l.gd_id)===entry.gd_id)||
      String(l.name||'').trim().toLowerCase()===String(entry.name||'').trim().toLowerCase());
    let reason=existing?'Already listed at #'+existing.rank:!/^\d+$/.test(entry.gd_id||'')?'Missing GD ID':'';
    return {entry,index,reason,rank:reason?null:nextRank++};
  });
}
async function fetchPointerRange(from,to,onProgress){
  let listed=await pointerGet('/listed/?after='+(from-1)+'&limit='+(to-from+1));
  let items=Array.isArray(listed)?listed.filter(d=>d.position>=from&&d.position<=to).sort((a,b)=>a.position-b.position):[];
  if(items.length!==to-from+1||items.some((d,i)=>d.position!==from+i))throw Error('Pointercrate could not return the complete range.');
  let full=new Array(items.length),cursor=0,done=0;
  await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{
    while(cursor<items.length){
      let i=cursor++,response=await pointerGet('/'+items[i].id+'/');
      full[i]=response.data||response;onProgress(++done,items.length);
    }
  }));
  return full.map(d=>({
    name:d.name,gd_id:String(d.level_id||''),
    creator:(d.creators||[]).map(p=>p.name).join(', ')||d.publisher?.name||'',
    verifier:String(d.verifier?.name||'').replace(/^(?:\[[^\]]+\]\s*)+/,''),
    thumbnail:/^https:\/\//i.test(d.thumbnail||'')?d.thumbnail:'',
    video_url:youtubeId(d.video)?d.video:'',sourcePosition:d.position
  }));
}
function pointerImportDialog(){
  let anchor=state.levels.find(l=>l.rank===20);
  let suggested=anchor?Math.max(0,Number(anchor.points)-rankPointDrop(20,45)):1000;
  modal('<h2>Import from Pointercrate</h2><p class="hint">Choose a Pointercrate range. List percentages come from matching Global Demonlist levels.</p>'+
    '<form id="pointerForm"><div class="pointerFields">'+
    field('Pointercrate from','pointerFrom','number',45,'min="1" required')+
    field('Pointercrate to','pointerTo','number',60,'min="1" required')+
    field('Your starting rank','pointerRank','number',45,'min="1" max="100" required')+
    field('Starting points','pointerPoints','number',suggested,'min="0" step="0.01" required')+'</div>'+
    '<p class="hint">Already listed levels are skipped. Points decrease by 40 per rank through #20, then by 3 per rank, down to 0. For ranks below #20, scores follow the current #20 score when available.</p>'+
    '<div class="actions"><button type="button" id="pointerPreviewButton">Preview range</button></div>'+
    '<p id="pointerMessage" class="hint" role="status" aria-live="polite">Press Import levels to load a preview, then confirm.</p><div id="pointerPreview" class="pointerPreview"></div>'+
    '<div class="actions"><button class="primary" id="pointerSubmit" type="submit">Import levels</button></div></form>');
  let entries=[],source='',request=0,loading=false,saving=false,form=$('pointerForm');
  if(anchor)$('pointerPoints').readOnly=true;
  let active=()=>form.isConnected&&$('modal').open;
  form.addEventListener('invalid',e=>{
    $('pointerMessage').textContent='Check the highlighted field before confirming. List percentages must be blank or between 1 and 100.';
  },true);
  let sourceKey=s=>s.from+':'+s.to;
  function updateMessage(ready,skipped){
    let missing=ready.filter(e=>e.list_percent==null).length;
    $('pointerMessage').textContent=ready.length+' levels ready. '+(skipped?skipped+' skipped because they are already listed or lack a GD ID. ':'')+
      (missing?missing+' without a Global Demonlist percentage. ':'')+(ready.length?'Review and confirm.':'No new levels to import.');
  }
  function showPreview(){
    let s=pointerRangeSettings(),valid=true;
    try{validatePointerSettings(s)}catch(e){valid=false;$('pointerMessage').textContent=e.message}
    let matching=entries.length&&source===sourceKey(s);
    let rows=matching?partitionPointerEntries(entries,state.levels,s.startRank):[];
    let ready=rows.filter(r=>!r.reason),skipped=rows.length-ready.length;
    $('pointerSubmit').disabled=loading||saving||!valid||(!!matching&&!ready.length);
    $('pointerSubmit').textContent=saving?'Importing…':loading?'Loading preview…':matching?'Confirm import':'Import levels';
    $('pointerPreviewButton').disabled=loading||saving;
    $('pointerPreview').innerHTML=matching&&valid?rows.map(({entry:e,index:i,rank,reason})=>reason?
      '<div class="pointerRow pointerSkipped"><span class="rank">Skip</span><b>'+esc(e.name)+'</b><small>'+esc(reason)+'</small></div>':
      '<div class="pointerRow"><span class="rank">#'+rank+'</span><b>'+esc(e.name)+'</b>'+
      '<label class="pointerPercentLabel">List %<input type="number" min="1" max="100" step="1" data-pointer-percent="'+i+'" value="'+(e.list_percent??'')+'" placeholder="—" aria-label="List percent for '+esc(e.name)+'"></label>'+
      '<small>'+points(Math.max(0,s.startPoints-rankPointDrop(s.startRank,rank)))+' pts</small></div>').join(''):'';
    if(matching&&valid)updateMessage(ready.map(r=>r.entry),skipped);
    else if(valid&&!loading&&!saving)$('pointerMessage').textContent='Press Import levels to load a preview, then confirm.';
  }
  form.oninput=e=>{
    let index=e.target.dataset.pointerPercent;
    if(index!==undefined){entries[Number(index)].list_percent=e.target.value===''?null:Number(e.target.value);return}
    if(e.target.id==='pointerRank'&&anchor&&Number(e.target.value)>=1){
      let rank=Number(e.target.value);
      $('pointerPoints').value=rank>=20?Math.max(0,Number(anchor.points)-rankPointDrop(20,rank)):
        Number(anchor.points)+rankPointDrop(rank,20);
    }
    request++;loading=false;showPreview();
  };
  async function loadPreview(){
    let s=pointerRangeSettings(),seq=++request;entries=[];source='';loading=true;showPreview();
    try{
      validatePointerSettings(s);$('pointerMessage').textContent='Loading Pointercrate and Global Demonlist…';
      let [levels,catalog]=await Promise.all([
        fetchPointerRange(s.from,s.to,(n,total)=>{if(seq===request&&active())$('pointerMessage').textContent='Loading Pointercrate details '+n+' / '+total+'…'}),
        getGdlCatalog()
      ]);
      if(seq!==request||!active())return;
      entries=matchGdlPercents(levels,catalog);source=sourceKey(s);loading=false;showPreview();
    }catch(e){
      if(seq===request&&active()){loading=false;showPreview();$('pointerMessage').textContent='Could not load preview. '+e.message}
    }
  }
  $('pointerPreviewButton').onclick=loadPreview;
  form.onsubmit=async e=>{
    e.preventDefault();if(loading||saving)return;
    let s=pointerRangeSettings();
    try{validatePointerSettings(s)}catch(err){$('pointerMessage').textContent=err.message;return}
    if(!entries.length||source!==sourceKey(s)){await loadPreview();return}
    if($('pointerSubmit').disabled)return;
    let ready=partitionPointerEntries(entries,state.levels,s.startRank).filter(r=>!r.reason).map(r=>r.entry);
    if(!ready.length){$('pointerMessage').textContent='No new levels to import.';return}
    if(ready.some(e=>e.list_percent!=null&&(!Number.isInteger(e.list_percent)||e.list_percent<1||e.list_percent>100))){
      $('pointerMessage').textContent='List percentages must be blank or between 1 and 100.';return;
    }
    saving=true;$('pointerSubmit').disabled=true;$('pointerSubmit').textContent='Importing…';$('pointerPreviewButton').disabled=true;
    $('pointerMessage').textContent='Importing levels…';
    try{
      await api('pointerImport',{entries:ready,settings:s});$('modal').close();
      try{await refresh();toast('Pointercrate levels imported.')}catch{toast('Levels imported. Reload to see the updated list.')}
    }catch(err){saving=false;if(active()){showPreview();$('pointerMessage').textContent='Import failed. '+err.message}}
  };
}
document.addEventListener('click',e=>{if(e.target.closest('[data-pointer-import]'))pointerImportDialog()});
