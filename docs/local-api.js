// Browser-local demonstration only. Never use this adapter for real accounts.
const localKey='crazilycurved-pages-demo-v1';
let demo=null;
async function localHash(password,salt){
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256);
 return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}
async function loadDemo(){
 if(demo)return demo;
 try{demo=JSON.parse(localStorage.getItem(localKey))}catch{}
 if(!demo){let levels=[];try{let r=await fetch('./levels.json');if(r.ok)levels=await r.json()}catch{}
 demo={users:[],levels:Array.isArray(levels)?levels:[],records:[],current:null};storeDemo()}
 return demo;
}
function storeDemo(){localStorage.setItem(localKey,JSON.stringify(demo))}
async function localApi(route,b={}){
 if(typeof SUPABASE_CONFIG!=='undefined'&&SUPABASE_CONFIG.url&&SUPABASE_CONFIG.anonKey){
  document.getElementById('previewNotice')?.remove();return supabaseApi(route,b);
 }
 let d=await loadDemo(),u=d.users.find(x=>x.id===d.current);
 let pub=x=>({id:x.id,name:x.name,admin:!!x.admin,country:x.country||null,avatar_url:x.avatar_url||null});
 let fail=m=>{throw Error(m)};
 if(route==='state')return {user:u?pub(u):null,levels:d.levels,history:d.history||[],players:d.users.map(pub),records:d.records.filter(r=>r.status==='accepted'),own:d.records.filter(r=>r.userId===u?.id),pending:u?.admin?d.records:[],audit:u?.admin?(d.audit||[]):[],verifierLinks:d.verifierLinks||[]};
 if(route==='register'||route==='login'){
  let name=String(b.name||'').trim(),p=String(b.password||''),x=d.users.find(x=>x.name.toLowerCase()===name.toLowerCase());
  if(route==='register'){
   if(!/^[a-zA-Z0-9_-]{3,32}$/.test(name)||p.length<8||p.length>128)fail('Use a 3–32 character username and 8–128 character password.');
   if(x)fail('Username already taken.');
   let salt=crypto.randomUUID();x={id:crypto.randomUUID(),name,salt,hash:await localHash(p,salt),admin:d.users.length===0};d.users.push(x);
  }else if(!x||await localHash(p,x.salt)!==x.hash)fail('Invalid username or password.');
  d.current=x.id;storeDemo();return {ok:true};
 }
 if(route==='logout'){d.current=null;storeDemo();return {ok:true}}
 if(!u)fail('Sign in first.');
 if(route==='avatar'||route==='avatarUpload'){
  let url=route==='avatarUpload'?b.data:b.url;
  if(url&&!(typeof url==='string'&&url.length<900000&&(/^(https:\/\/|data:image\/webp;base64,)/i.test(url))))fail('Invalid avatar.');
  u.avatar_url=url||null;
 }else if(route==='country'){
  if(b.country&&!COUNTRY_CODES.includes(b.country))fail('Invalid country.');
  u.country=b.country||null;
 }else if(route==='password'){
  if(await localHash(String(b.current),u.salt)!==u.hash)fail('Current password is incorrect.');
  if(typeof b.newPassword!=='string'||b.newPassword.length<8||b.newPassword.length>128)fail('Use 8–128 characters.');
  u.salt=crypto.randomUUID();u.hash=await localHash(b.newPassword,u.salt);
 }else if(route==='submit'){
  if(!d.levels.some(l=>l.id===b.levelId)||!Number.isInteger(b.progress)||b.progress<1||b.progress>100||!/^https:\/\//i.test(b.video)||!b.agree)fail('Check your submission fields.');
  d.records.push({id:crypto.randomUUID(),userId:u.id,levelId:b.levelId,progress:b.progress,video:b.video,notes:b.notes,status:'pending',comment:'',date:new Date().toISOString()});
 }else if(!u.admin)fail('Admin access required.');
 else if(route==='alignScores'){
  let anchor=d.levels.find(l=>l.rank===20);
  if(!anchor)fail('Rank #20 is required to align scores.');
  for(let l of d.levels.filter(l=>l.rank>20)){
   let score=Math.max(0,Number(anchor.points)-rankPointDrop(20,l.rank));
   if(l.points!==score){l.points=score;(d.history??=[]).push({level_id:l.id,rank:l.rank,points:score,date:new Date().toISOString()})}
  }
 }else if(route==='review'){
  let r=d.records.find(r=>r.id===b.id);if(!r||!['accepted','rejected'].includes(b.status))fail('Invalid review.');
  if(r.status!==b.status)(d.audit??=[]).unshift({record_id:r.id,actor_id:u.id,previous_status:r.status,new_status:b.status,reason:b.comment||'',date:new Date().toISOString()});
  r.status=b.status;r.comment=String(b.comment||'').slice(0,2000);
 }else if(route==='remove'){
  let r=d.records.find(r=>r.id===b.id&&r.status==='accepted'),reason=String(b.reason||'').trim().slice(0,2000);
  if(!r||reason.length<3)fail('Accepted record and reason required.');
  (d.audit??=[]).unshift({record_id:r.id,actor_id:u.id,previous_status:r.status,new_status:'removed',reason,date:new Date().toISOString()});
  r.status='removed';r.comment=reason;
 }else if(route==='level'){
  if(!Number.isInteger(b.rank)||b.rank<1||b.rank>100||!b.name||!Number.isFinite(b.points)||b.points<0)fail('Check level details.');
  let moves=planRankChange(d.levels,b.rank,b.id);
  for(let m of moves){let l=d.levels.find(x=>x.id===m.id);if(m.rank>l.rank)l.points=Math.max(0,l.points-rankPointDrop(l.rank,m.rank));l.rank=m.rank;(d.history??=[]).push({level_id:l.id,rank:l.rank,points:l.points,date:new Date().toISOString()})}
  let x=d.levels.find(l=>l.id===b.id),l={id:x?.id||crypto.randomUUID(),rank:b.rank,name:String(b.name).slice(0,100),creator:String(b.creator||''),verifier:String(b.verifier||''),points:b.points,thumbnail:/^https:\/\//i.test(b.thumbnail||'')?b.thumbnail:'',
    gd_id:b.gd_id||'',copy_password:b.copy_password??x?.copy_password??'',duration:b.duration||'',object_count:b.object_count??x?.object_count??null,game_version:b.game_version||'',description:b.description||'',video_url:b.video_url||'',list_percent:b.list_percent??null,list_points:b.list_points??null};
  if(!x||x.rank!==l.rank||x.points!==l.points)(d.history??=[]).push({level_id:l.id,rank:l.rank,points:l.points,date:new Date().toISOString()});
  if(x)Object.assign(x,l);else d.levels.push(l);
 }else if(route==='pointerImport'){
  let result=applyPointerImport(d.levels,d.history||[],b.entries,b.settings,()=>crypto.randomUUID());
  d.levels=result.levels;d.history=result.history;
 }else if(route==='linkVerifier'){ 
  let key=String(b.verifier||'').trim().toLowerCase(),name=String(b.name||'').trim().toLowerCase();
  if(!key||!d.levels.some(l=>String(l.verifier||'').trim().toLowerCase()===key))fail('Verifier not found.');
  let target=name?d.users.find(x=>x.name.toLowerCase()===name):null;
  if(name&&!target)fail('Account not found.');
  let links=(d.verifierLinks||[]).filter(x=>x.verifier_key!==key);
  if(target&&links.some(x=>x.user_id===target.id))fail('Account already linked.');
  if(target)links.push({verifier_key:key,user_id:target.id});d.verifierLinks=links;
 }else if(route==='promote'){ 
  let x=d.users.find(x=>x.name.toLowerCase()===String(b.name).toLowerCase());if(!x)fail('User not found.');x.admin=true;
 }else fail('Unavailable in preview.');
 storeDemo();return {ok:true};
}
