// Public verifier identities are generated from level credits.
// They cannot sign in until an admin links a separately created account.
function verifierKey(name){return String(name||'').trim().toLowerCase()}
function verifierProfileId(name){
  let key=verifierKey(name),link=(state.verifierLinks||[]).find(x=>x.verifier_key===key);
  return link&&player(link.user_id)?link.user_id:'verifier:'+encodeURIComponent(key);
}
function isVerifierPlayer(id){
  return state.levels.some(l=>verifierKey(l.verifier)&&verifierProfileId(l.verifier)===id);
}
function addVerifierProfiles(data){
  let links=new Map((data.verifierLinks||[]).map(x=>[x.verifier_key,x.user_id]));
  let players=data.players.slice(),records=data.records.slice(),seen=new Set();
  for(let l of data.levels){
    let name=String(l.verifier||'').trim(),key=verifierKey(name);
    if(!key)continue;
    let linked=links.get(key),resolved=linked&&players.some(p=>p.id===linked),id=resolved?linked:'verifier:'+encodeURIComponent(key);
    if(!resolved&&!seen.has(key)){
      players.push({id,name,verifierOnly:true});seen.add(key);
    }
    if(!records.some(r=>r.userId===id&&r.levelId===l.id&&r.progress===100))
      records.push({id:'verification:'+l.id,userId:id,levelId:l.id,progress:100,video:l.video_url||'',status:'accepted',verification:true});
  }
  return {...data,players,records};
}
function verifierLinkDialog(){
  let names=[...new Map(state.levels.filter(l=>verifierKey(l.verifier)).map(l=>[verifierKey(l.verifier),l.verifier.trim()])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
  modal('<h2>Link verifier account</h2><p class="hint">Confirm ownership before linking a verifier credit to an existing account. Leave the username blank to unlink.</p>'+
    '<form id="verifierLinkForm"><label class="fieldlabel" for="verifierCredit">Verifier credit</label><select class="forminput" id="verifierCredit" required><option value="">Choose a verifier</option>'+
    names.map(([k,n])=>'<option value="'+esc(k)+'">'+esc(n)+'</option>').join('')+'</select>'+
    field('Account username','verifierTarget','text','','maxlength="32"')+
    '<div class="actions"><button class="primary" type="submit">Save link</button></div></form>');
  $('verifierLinkForm').onsubmit=e=>{e.preventDefault();perform(async()=>{
    await api('linkVerifier',{verifier:$('verifierCredit').value,name:$('verifierTarget').value.trim()});
    $('modal').close();await refresh();toast('Verifier link saved.');
  })};
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-link-verifier]'))verifierLinkDialog();
});
