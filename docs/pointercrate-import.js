const POINTER_API='https://pointercrate.com/api/v2/demons';
async function pointerGet(path){
  let r=await fetch(POINTER_API+path,{headers:{Accept:'application/json'}});
  if(!r.ok)throw Error(r.status===429?'Pointercrate rate limit reached. Try again later.':'Pointercrate is unavailable. Try again later.');
  return r.json();
}
function pointerRangeSettings(){
  let number=id=>Number($(id).value);
  return {from:number('pointerFrom'),to:number('pointerTo'),startRank:number('pointerRank'),
    startPercent:number('pointerPercent'),startPoints:number('pointerPoints')};
}
function validatePointerSettings(s){
  let count=s.to-s.from+1;
  if(!Number.isInteger(s.from)||s.from<1||!Number.isInteger(s.to)||count<1||count>100||
     !Number.isInteger(s.startRank)||s.startRank<1||s.startRank+count-1>100||
     !Number.isInteger(s.startPercent)||s.startPercent<1||s.startPercent>100||
     !Number.isFinite(s.startPoints)||s.startPoints<0)
    throw Error('Choose up to 100 consecutive levels that fit within ranks 1–100.');
  if(s.startPercent-5*(count-1)<1)throw Error('This range would fall below 1%. Split it into smaller imports.');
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
  modal('<h2>Import from Pointercrate</h2><p class="hint">Choose a source range and its starting position on your list. Review the preview before importing.</p>'+
    '<form id="pointerForm"><div class="pointerFields">'+
    field('Pointercrate from','pointerFrom','number',45,'min="1" required')+
    field('Pointercrate to','pointerTo','number',60,'min="1" required')+
    field('Your starting rank','pointerRank','number',45,'min="1" max="100" required')+
    field('Starting list percent','pointerPercent','number',100,'min="1" max="100" required')+
    field('Starting points','pointerPoints','number',1000,'min="0" step="0.01" required')+'</div>'+
    '<p class="hint">List percent decreases by 5 per level. Split ranges that would fall below 1%. Points decrease by 40, down to 0. Existing levels shift down to make room.</p>'+
    '<div class="actions"><button type="button" id="pointerPreviewButton">Preview range</button></div>'+
    '<p id="pointerMessage" class="hint" role="status"></p><div id="pointerPreview" class="pointerPreview"></div>'+
    '<div class="actions"><button class="primary" id="pointerSubmit" disabled type="submit">Import levels</button></div></form>');
  let entries=[],source='',request=0;
  let sourceKey=s=>s.from+':'+s.to;
  function showPreview(){
    let s=pointerRangeSettings(),valid=true;
    try{validatePointerSettings(s)}catch(e){valid=false;$('pointerMessage').textContent=e.message}
    let matching=entries.length&&source===sourceKey(s);
    let duplicates=matching?entries.filter(e=>!e.gd_id||state.levels.some(l=>String(l.gd_id)===e.gd_id||l.name.trim().toLowerCase()===e.name.trim().toLowerCase())):[];
    $('pointerSubmit').disabled=!(valid&&matching&&!duplicates.length);
    $('pointerPreview').innerHTML=matching&&valid?entries.map((e,i)=>
      '<div class="pointerRow"><span class="rank">#'+(s.startRank+i)+'</span><b>'+esc(e.name)+'</b>'+
      '<span>'+Math.max(1,s.startPercent-5*i)+'%</span><small>'+points(Math.max(0,s.startPoints-40*i))+' pts</small></div>').join(''):'';
    if(duplicates.length)$('pointerMessage').textContent='A level is already on your list or has no GD ID. Choose a different range.';
    else if(matching&&!valid)$('pointerMessage').textContent='Check the destination rank and import settings.';
    else if(matching)$('pointerMessage').textContent=entries.length+' levels ready to import.';
  }
  $('pointerForm').oninput=()=>{request++;showPreview()};
  $('pointerPreviewButton').onclick=async()=>{
    let s=pointerRangeSettings(),seq=++request;entries=[];source='';showPreview();
    try{
      validatePointerSettings(s);$('pointerMessage').textContent='Loading Pointercrate levels…';
      let result=await fetchPointerRange(s.from,s.to,(n,total)=>{if(seq===request&&$('pointerMessage'))$('pointerMessage').textContent='Loading details '+n+' / '+total+'…'});
      if(seq!==request||!$('pointerForm'))return;
      entries=result;source=sourceKey(s);showPreview();
    }catch(e){if(seq===request&&$('pointerMessage'))$('pointerMessage').textContent=e.message}
  };
  $('pointerForm').onsubmit=e=>{e.preventDefault();perform(async()=>{
    let s=pointerRangeSettings();validatePointerSettings(s);
    if(!entries.length||source!==sourceKey(s)||$('pointerSubmit').disabled)throw Error('Preview the range first.');
    $('pointerSubmit').disabled=true;
    try{
      await api('pointerImport',{entries,settings:s});$('modal').close();await refresh();toast('Pointercrate levels imported.');
    }catch(err){showPreview();throw err}
  })};
}
document.addEventListener('click',e=>{if(e.target.closest('[data-pointer-import]'))pointerImportDialog()});
