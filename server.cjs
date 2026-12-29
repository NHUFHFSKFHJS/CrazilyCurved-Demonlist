const {planRankChange,rankPointDrop}=require('./rank-order.js');
const {applyPointerImport}=require('./pointer-import-core.js');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {COUNTRY_CODES}=require('./country-data.js');
const {promisify}=require('node:util'),scrypt=promisify(crypto.scrypt);
const dir=__dirname,dbFile=path.join(dir,'data.json'),port=Number(process.env.PORT||3000);
let db=fs.existsSync(dbFile)?JSON.parse(fs.readFileSync(dbFile,'utf8')):{users:[],levels:[],records:[]};
function save(){let tmp=dbFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db,null,2),{mode:0o600});fs.renameSync(tmp,dbFile)}
const sessions=new Map(),attempts=new Map(),setupToken=crypto.randomBytes(24).toString('hex');
if(!db.users.some(u=>u.admin))console.log('First admin setup code: '+setupToken);
const id=()=>crypto.randomUUID(),clean=(v,n=200)=>typeof v==='string'?v.trim().slice(0,n):'';
async function hash(p){let salt=crypto.randomBytes(16).toString('hex');return salt+':'+(await scrypt(p,salt,64)).toString('hex')}
async function verify(p,h){try{let [s,k]=h.split(':');return crypto.timingSafeEqual(Buffer.from(k,'hex'),await scrypt(p,s,64))}catch{return false}}
const publicUser=u=>({id:u.id,name:u.name,admin:!!u.admin,country:u.country||null,avatar_url:u.avatar_url||null});
function issue(res,u){let t=crypto.randomBytes(32).toString('hex');sessions.set(t,{uid:u.id,expires:Date.now()+86400000});res.setHeader('Set-Cookie','cc_session='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400')}
function safeUrl(v){if(!v)return '';try{let u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}}
function fail(msg,status=400){throw Object.assign(Error(msg),{status})}
function send(res,status,obj){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
http.createServer(async(req,res)=>{
res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
try{
let host=(req.headers.host||'').split(':')[0].toLowerCase();
if(!['localhost','127.0.0.1'].includes(host))fail('Local access only.',403);
let url=new URL(req.url,'http://'+req.headers.host),token=(req.headers.cookie||'').match(/(?:^|;\s*)cc_session=([a-f0-9]+)/)?.[1],session=sessions.get(token);
let user=session&&session.expires>Date.now()?db.users.find(u=>u.id===session.uid):null;
if(!url.pathname.startsWith('/api/')){
let files={'/home.js':'home.js','/home.css':'home.css','/':'index.html','/app.js':'app.js','/level-detail.js':'level-detail.js','/ui-polish.js':'ui-polish.js','/country-data.js':'country-data.js','/profile-polish.js':'profile-polish.js','/avatar-settings.js':'avatar-settings.js','/moderation-ui.js':'moderation-ui.js','/rank-order.js':'rank-order.js','/verifier-profiles.js':'verifier-profiles.js','/demonlist-import.js':'demonlist-import.js','/pointer-import-core.js':'pointer-import-core.js','/pointercrate-import.js':'pointercrate-import.js','/base.css':'base.css','/app.css':'app.css'};
let f=files[url.pathname];if(!f){res.writeHead(404);return res.end('Not found')}
res.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html; charset=utf-8'});return fs.createReadStream(path.join(dir,f)).pipe(res)}
if(req.method==='GET'&&url.pathname==='/api/state'){
let accepted=db.records.filter(r=>r.status==='accepted');
return send(res,200,{user:user?publicUser(user):null,levels:db.levels,history:db.history||[],players:db.users.map(publicUser).map(({id,name,country,avatar_url})=>({id,name,country,avatar_url})),records:accepted,own:user?db.records.filter(r=>r.userId===user.id):[],pending:user?.admin?db.records:[],audit:user?.admin?(db.audit||[]):[],verifierLinks:db.verifierLinks||[]})}
if(req.method!=='POST')fail('Method not allowed',405);
if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)fail('Invalid origin',403);
if(!req.headers['content-type']?.startsWith('application/json'))fail('JSON required',415);
let raw='';for await(let chunk of req){raw+=chunk;if(raw.length>1000000)fail('Request too large',413)}
let b;try{b=JSON.parse(raw||'{}')}catch{fail('Invalid JSON')}
let route=url.pathname;
if(route==='/api/register'||route==='/api/login'){
let ip=req.socket.remoteAddress,now=Date.now(),a=attempts.get(ip);
if(!a||now-a.start>60000){a={start:now,count:0};attempts.set(ip,a)}
if(++a.count>30)fail('Too many attempts. Try again in a minute.',429);
let name=clean(b.name,32),p=typeof b.password==='string'?b.password:'';
if(route==='/api/register'){
if(!/^[a-zA-Z0-9_-]{3,32}$/.test(name)||p.length<8||p.length>128)fail('Use 3–32 letters, numbers, _ or -, and a password of 8–128 characters.');
if(db.users.some(u=>u.name.toLowerCase()===name.toLowerCase()))fail('Username already taken.');
let password=await hash(p);if(db.users.some(u=>u.name.toLowerCase()===name.toLowerCase()))fail('Username already taken.');
user={id:id(),name,password,admin:false};db.users.push(user);save();
}else{user=db.users.find(u=>u.name.toLowerCase()===name.toLowerCase());if(p.length>128||!user||!await verify(p,user.password))fail('Invalid username or password.',401)}
issue(res,user);return send(res,200,{ok:true})}
if(route==='/api/logout'){sessions.delete(token);res.setHeader('Set-Cookie','cc_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true})}
if(!user)fail('Sign in first.',401);
if(route==='/api/avatar'||route==='/api/avatarUpload'){
let url=route==='/api/avatarUpload'?b.data:b.url;
if(url&&!(typeof url==='string'&&url.length<900000&&/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(url))&&!safeUrl(url))fail('Invalid avatar.');
user.avatar_url=url||null;save();return send(res,200,{ok:true})}
if(route==='/api/country'){
if(b.country&&!COUNTRY_CODES.includes(b.country))fail('Invalid country.');
user.country=b.country||null;save();return send(res,200,{ok:true})}
if(route==='/api/password'){
let p=typeof b.newPassword==='string'?b.newPassword:'';
if(p.length<8||p.length>128||typeof b.current!=='string'||b.current.length>128)fail('New password must have 8–128 characters.');
if(!await verify(b.current,user.password))fail('Current password is incorrect.');
user.password=await hash(p);for(let [t,s] of sessions)if(s.uid===user.id&&t!==token)sessions.delete(t);save();return send(res,200,{ok:true})}
if(route==='/api/claim'){
if(db.users.some(u=>u.admin)||b.code!==setupToken)fail('Invalid setup code or admin already configured.',403);
user.admin=true;save();return send(res,200,{ok:true})}
if(route==='/api/submit'){
let level=db.levels.find(l=>l.id===b.levelId),progress=Number(b.progress),video=safeUrl(clean(b.video,500));
if(!level||!Number.isInteger(progress)||progress<1||progress>100||!video)fail('Choose a level, progress from 1–100, and an HTTPS video URL.');
if(b.agree!==true)fail('Agree to the submission guidelines.');
db.records.push({id:id(),userId:user.id,levelId:level.id,progress,video,notes:clean(b.notes,2000),status:'pending',comment:'',date:new Date().toISOString()});save();return send(res,200,{ok:true})}
if(!user.admin)fail('Admin access required.',403);
if(route==='/api/alignScores'){
let anchor=db.levels.find(l=>l.rank===20);if(!anchor)fail('Rank #20 is required to align scores.');
for(let l of db.levels.filter(l=>l.rank>20)){
 let score=Math.max(0,anchor.points-rankPointDrop(20,l.rank));
 if(l.points!==score){l.points=score;(db.history??=[]).push({level_id:l.id,rank:l.rank,points:score,date:new Date().toISOString()})}
}
save();return send(res,200,{ok:true})}
if(route==='/api/review'){
let r=db.records.find(r=>r.id===b.id);if(!r||!['accepted','rejected'].includes(b.status))fail('Invalid review.');
if(r.status!==b.status)(db.audit??=[]).unshift({record_id:r.id,actor_id:user.id,previous_status:r.status,new_status:b.status,reason:clean(b.comment,2000),date:new Date().toISOString()});
r.status=b.status;r.comment=clean(b.comment,2000);r.reviewed=new Date().toISOString();save();return send(res,200,{ok:true})}
if(route==='/api/remove'){
let r=db.records.find(r=>r.id===b.id&&r.status==='accepted'),reason=clean(b.reason,2000);
if(!r||reason.length<3)fail('Accepted record and a reason are required.');
(db.audit??=[]).unshift({record_id:r.id,actor_id:user.id,previous_status:r.status,new_status:'removed',reason,date:new Date().toISOString()});
r.status='removed';r.comment=reason;save();return send(res,200,{ok:true})}
if(route==='/api/level'){
let rank=Number(b.rank),name=clean(b.name,100),points=Number(b.points);
if(!Number.isInteger(rank)||rank<1||rank>100||!name||!Number.isFinite(points)||points<0)fail('Enter a rank from 1–100, a name and nonnegative points.');
let existing=db.levels.find(l=>l.id===b.id),occupied=db.levels.find(l=>l.rank===rank&&l.id!==b.id);
let moves=planRankChange(db.levels,rank,b.id);
for(let m of moves){let x=db.levels.find(l=>l.id===m.id);if(m.rank>x.rank)x.points=Math.max(0,x.points-rankPointDrop(x.rank,m.rank));x.rank=m.rank;(db.history??=[]).push({level_id:x.id,rank:x.rank,points:x.points,date:new Date().toISOString()})}
let changed=!existing||existing.rank!==rank||existing.points!==points;
let l={id:existing?.id||id(),rank,name,creator:clean(b.creator,100),verifier:clean(b.verifier,100),points,thumbnail:safeUrl(clean(b.thumbnail,500)),
gd_id:clean(b.gd_id,30),copy_password:clean(b.copy_password??existing?.copy_password,50),duration:clean(b.duration,30),object_count:b.object_count===undefined?(existing?.object_count??null):Number.isInteger(b.object_count)&&b.object_count>=0?b.object_count:null,
game_version:clean(b.game_version,30),description:clean(b.description,500),video_url:safeUrl(clean(b.video_url,500)),
list_percent:b.list_percent??null,list_points:b.list_points??null};
if(existing)Object.assign(existing,l);else db.levels.push(l);
if(changed)(db.history??=[]).push({level_id:l.id,rank,points,date:new Date().toISOString()});
save();return send(res,200,{ok:true})}
if(route==='/api/pointerImport'){
let result=applyPointerImport(db.levels,db.history||[],b.entries,b.settings,id);
db.levels=result.levels;db.history=result.history;save();return send(res,200,{ok:true})}
if(route==='/api/linkVerifier'){ 
let key=clean(b.verifier,100).toLowerCase(),name=clean(b.name,32).toLowerCase();
if(!key||!db.levels.some(l=>String(l.verifier||'').trim().toLowerCase()===key))fail('Verifier not found.');
let target=name?db.users.find(u=>u.name.toLowerCase()===name):null;
if(name&&!target)fail('Account not found.');
db.verifierLinks=(db.verifierLinks||[]).filter(x=>x.verifier_key!==key);
if(target){if(db.verifierLinks.some(x=>x.user_id===target.id))fail('Account already linked.');db.verifierLinks.push({verifier_key:key,user_id:target.id})}
save();return send(res,200,{ok:true})}
if(route==='/api/promote'){ 
let target=db.users.find(u=>u.name.toLowerCase()===clean(b.name,32).toLowerCase());if(!target)fail('User not found.');
target.admin=true;save();return send(res,200,{ok:true})}
fail('Not found',404);
}catch(e){send(res,e.status||500,{error:e.status?e.message:'Server error.'})}
}).listen(port,'127.0.0.1',()=>console.log('Open http://localhost:'+port));
