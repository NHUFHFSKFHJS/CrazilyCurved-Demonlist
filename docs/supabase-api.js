// Supabase Auth and PostgREST adapter. RLS enforces permissions.
const sbSessionKey='crazilycurved-supabase-session-v1';
let sbSession=null;
try{sbSession=JSON.parse(localStorage.getItem(sbSessionKey))}catch{}
function setSbSession(s){
  sbSession=s?.access_token?s:null;
  if(sbSession)localStorage.setItem(sbSessionKey,JSON.stringify(sbSession));
  else localStorage.removeItem(sbSessionKey);
}
async function sbRequest(route,method='GET',body,token){
  const base=SUPABASE_CONFIG.url.replace(/\/$/,'');
  const res=await fetch(base+route,{method,headers:{
    apikey:SUPABASE_CONFIG.anonKey,
    Authorization:'Bearer '+(token||sbSession?.access_token||SUPABASE_CONFIG.anonKey),
    'Content-Type':'application/json',Prefer:'return=representation'
  },body:body===undefined?undefined:JSON.stringify(body)});
  const raw=await res.text();let data;
  try{data=raw?JSON.parse(raw):null}catch{throw Error('Invalid backend response.')}
  if(!res.ok)throw Error(data?.msg||data?.message||data?.error_description||'Backend request failed.');
  return data;
}
async function sbRefresh(){
  if(!sbSession)return;
  if(sbSession.expires_at && sbSession.expires_at*1000>Date.now()+60000)return;
  try{setSbSession(await sbRequest('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:sbSession.refresh_token},SUPABASE_CONFIG.anonKey))}
  catch{setSbSession(null)}
}
const sbEmail=name=>String(name).trim().toLowerCase()+'@users.crazilycurved.example.com';
const sbRecord=r=>({id:r.id,userId:r.user_id,levelId:r.level_id,progress:r.progress,video:r.video||'',notes:r.notes||'',status:r.status||'accepted',comment:r.comment||'',date:r.date});
async function sbAlignLowerScores(){
  let levels=await sbRequest('/rest/v1/levels?select=id,rank,points&order=rank.asc');
  let anchor=levels.find(l=>l.rank===20);
  if(!anchor)return;
  for(let l of levels.filter(l=>l.rank>20)){
    let score=Math.max(0,Number(anchor.points)-rankPointDrop(20,l.rank));
    if(Number(l.points)===score)continue;
    let changed=await sbRequest('/rest/v1/levels?id=eq.'+encodeURIComponent(l.id),'PATCH',{points:score});
    if(!changed?.length)throw Error('Could not update lower-rank scores.');
  }
}
async function supabaseApi(route,b={}){
  await sbRefresh();const req=sbRequest;
  if(route==='register'||route==='login'){
    let name=String(b.name||'').trim();
    if(!/^[a-zA-Z0-9_-]{3,32}$/.test(name))throw Error('Use 3–32 letters, numbers, _ or -.');
    let session=await req(route==='register'?'/auth/v1/signup':'/auth/v1/token?grant_type=password','POST',
      route==='register'?{email:sbEmail(name),password:b.password,data:{username:name}}:{email:sbEmail(name),password:b.password},SUPABASE_CONFIG.anonKey);
    if(!session?.access_token)throw Error('Email confirmation is enabled. Disable it for username-only accounts.');
    setSbSession(session);return {ok:true};
  }
  if(route==='logout'){
    try{if(sbSession)await req('/auth/v1/logout','POST',{})}finally{setSbSession(null)}
    return {ok:true};
  }
  if(route==='state'){
    let [levels,players,publicRecords,history,verifierLinks]=await Promise.all([
      req('/rest/v1/levels?select=*&order=rank.asc'),
      req('/rest/v1/profiles?select=id,name,admin,country,avatar_url'),
      req('/rest/v1/public_records?select=*'),
      req('/rest/v1/level_history?select=*&order=date.desc'),
      req('/rest/v1/verifier_links?select=verifier_key,user_id')
    ]);
    let user=players.find(p=>p.id===sbSession?.user?.id)||null,own=[],pending=[],audit=[];
    if(user){
      own=(await req('/rest/v1/records?select=*&user_id=eq.'+user.id)).map(sbRecord);
      if(user.admin){
        pending=(await req('/rest/v1/records?select=*&order=date.desc')).map(sbRecord);
        audit=await req('/rest/v1/record_audit?select=*&order=date.desc&limit=50');
      }
    }
    return {user,levels:levels.map(l=>({...l,points:Number(l.points)})),players,records:publicRecords.map(sbRecord),history,own,pending,audit,verifierLinks};
  }
  if(!sbSession?.user?.id)throw Error('Sign in first.');
  if(route==='pointerImport'){
    let s=b.settings;
    // Insert first, then align scores using the current #20 as the anchor.
    await req('/rest/v1/rpc/import_pointercrate_levels_from_catalog','POST',{entries:b.entries,start_rank:s.startRank,start_points:s.startPoints});
    try{await sbAlignLowerScores()}catch{throw Error('Levels were imported, but lower-rank scores could not be fully updated. Use the admin score repair action.')}
    return {ok:true};
  }
  if(route==='alignScores'){await sbAlignLowerScores();return {ok:true}}
  if(route==='linkVerifier'){await req('/rest/v1/rpc/link_verifier','POST',{verifier_name:b.verifier,target_name:b.name});return {ok:true}}
  if(route==='avatar'||route==='avatarUpload'){
    let uid=sbSession.user.id,base=SUPABASE_CONFIG.url.replace(/\/$/,''),
      path=uid+'/avatar.webp',headers={apikey:SUPABASE_CONFIG.anonKey,Authorization:'Bearer '+sbSession.access_token};
    async function cleanup(){
      try{let r=await fetch(base+'/storage/v1/object/profile-avatars',{method:'DELETE',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[path]})});return r.ok}catch{return false}
    }
    if(route==='avatarUpload'){
      if(typeof b.data!=='string'||!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(b.data)||b.data.length>2800000)throw Error('Invalid avatar image.');
      let blob=await (await fetch(b.data)).blob();
      let r=await fetch(base+'/storage/v1/object/profile-avatars/'+path,{method:'POST',headers:{...headers,'Content-Type':'image/webp','x-upsert':'true','cache-control':'max-age=3600'},body:blob});
      if(!r.ok)throw Error('Photo upload failed.');
      await req('/rest/v1/rpc/set_profile_avatar','POST',{new_avatar_url:base+'/storage/v1/object/public/profile-avatars/'+path+'?v='+Date.now()});
      return {ok:true};
    }
    let url=String(b.url||'');
    if(url&&(!/^https:\/\//i.test(url)||url.length>2048))throw Error('Use a valid HTTPS image URL.');
    let ownUrl=base+'/storage/v1/object/public/profile-avatars/'+path;
    let previous=await req('/rest/v1/profiles?select=avatar_url&id=eq.'+uid);
    await req('/rest/v1/rpc/set_profile_avatar','POST',{new_avatar_url:url||null});
    let cleaned=!previous?.[0]?.avatar_url?.startsWith(ownUrl)||url.startsWith(ownUrl)||await cleanup();
    return {ok:true,cleanupFailed:!cleaned};
  }
  if(route==='country'){
    await req('/rest/v1/rpc/set_profile_country','POST',{country_code:b.country||null});return {ok:true};
  }
  if(route==='password'){
    await req('/auth/v1/token?grant_type=password','POST',{email:sbSession.user.email,password:b.current},SUPABASE_CONFIG.anonKey);
    await req('/auth/v1/user','PUT',{password:b.newPassword});return {ok:true};
  }
  if(route==='submit'){
    await req('/rest/v1/records','POST',{user_id:sbSession.user.id,level_id:b.levelId,progress:b.progress,video:b.video,notes:b.notes,status:'pending',comment:''});return {ok:true};
  }
  if(route==='review'){
    let rows=await req('/rest/v1/records?id=eq.'+encodeURIComponent(b.id),'PATCH',{status:b.status,comment:b.comment});
    if(!rows?.length)throw Error('Review was not saved. Check admin access.');return {ok:true};
  }
  if(route==='remove'){
    await req('/rest/v1/rpc/remove_record','POST',{target_id:b.id,removal_reason:b.reason});return {ok:true};
  }
  if(route==='level'){
    let row={rank:b.rank,name:b.name,creator:b.creator,verifier:b.verifier,points:b.points,thumbnail:b.thumbnail||'',
      gd_id:b.gd_id||'',duration:b.duration||'',
      game_version:b.game_version||'',description:b.description||'',video_url:b.video_url||'',list_percent:b.list_percent??null,list_points:b.list_points??null};
    await req('/rest/v1/rpc/save_ranked_level','POST',{target_id:b.id||null,details:row});
    try{await sbAlignLowerScores()}catch{throw Error('Level saved, but lower-rank scores need the admin score repair action.')}
    return {ok:true};
  }
  if(route==='promote'){await req('/rest/v1/rpc/grant_admin','POST',{target_name:b.name});return {ok:true}};
  throw Error('Unavailable.');
}
