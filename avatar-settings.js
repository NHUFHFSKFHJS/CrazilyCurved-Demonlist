function validAvatar(url){
  if(typeof url!=='string'||url.length>3000000)return '';
  if(/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(url))return url;
  try{let u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function avatarContents(p){
  let src=validAvatar(p?.avatar_url),initial=esc((p?.name||'?')[0].toUpperCase());
  return '<span class="avatarFallback">'+initial+'</span>'+(src?'<img class="avatarPhoto" src="'+esc(src)+'" alt="" referrerpolicy="no-referrer">':'');
}
function accountAvatar(p){
  return validAvatar(p?.avatar_url)?'<span class="navAvatar">'+avatarContents(p)+'</span>':accountIcon();
}
document.addEventListener('error',e=>{if(e.target?.classList?.contains('avatarPhoto'))e.target.remove()},true);
async function cropAvatar(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Choose a PNG, JPEG or WebP under 5 MB.');
  let image=await createImageBitmap(file);
  try{
    let canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    let side=Math.min(image.width,image.height),ctx=canvas.getContext('2d');
    ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,256,256);
    let data=canvas.toDataURL('image/webp',.88);
    if(!data.startsWith('data:image/webp;base64,'))throw Error('This browser cannot encode WebP images.');
    return data;
  }finally{image.close()}
}
function checkAvatarUrl(url){
  return new Promise((resolve,reject)=>{
    let img=new Image(),timer=setTimeout(()=>reject(Error('Image preview timed out.')),10000);
    img.referrerPolicy='no-referrer';img.onload=()=>{clearTimeout(timer);resolve()};
    img.onerror=()=>{clearTimeout(timer);reject(Error('Could not load that image URL.'))};img.src=url;
  });
}
function initAvatarSettings(){
  let country=$('countryForm');if(!country||!state.user)return;
  let form=document.createElement('form');form.id='avatarForm';form.className='avatarForm';
  form.innerHTML='<div class="avatarSettingsHead"><div class="avatarPreview" id="avatarPreview">'+avatarContents(state.user)+'</div><div><b>Profile avatar</b><p class="hint">Upload a photo or use an HTTPS image URL.</p></div></div>'+
    '<label class="uploadAvatar">Choose photo<input id="avatarFile" type="file" accept="image/png,image/jpeg,image/webp"></label>'+
    '<label class="fieldlabel" for="avatarUrl">Image URL</label><input id="avatarUrl" class="forminput" type="url" placeholder="https://example.com/avatar.png">'+
    '<p class="hint" id="avatarMessage" role="status">PNG, JPEG or WebP · up to 5 MB. Your avatar is public.</p>'+
    '<div class="actions"><button class="primary" type="submit">Save avatar</button><button id="removeAvatar" type="button">Remove avatar</button></div>';
  country.insertAdjacentElement('afterend',form);
  let data='',preview=$('avatarPreview'),url=$('avatarUrl'),msg=$('avatarMessage');
  function show(src){preview.innerHTML=avatarContents({...state.user,avatar_url:src})}
  $('avatarFile').onchange=async()=>{
    let file=$('avatarFile').files[0];if(!file)return;
    try{data=await cropAvatar(file);url.value='';show(data);msg.textContent='Photo ready. Save to publish it.'}
    catch(e){data='';msg.textContent=e.message;$('avatarFile').value=''}
  };
  url.oninput=()=>{data='';$('avatarFile').value='';msg.textContent='Enter an HTTPS image URL, then save.'};
  form.onsubmit=e=>{e.preventDefault();perform(async()=>{
    let src=validAvatar(url.value.trim());
    let result;
    if(data)result=await api('avatarUpload',{data});
    else if(src&&src.startsWith('https://')&&src.length<=2048){await checkAvatarUrl(src);result=await api('avatar',{url:src})}
    else throw Error('Choose a photo or enter a valid HTTPS image URL.');
    $('modal').close();await refresh();toast(result?.cleanupFailed?'Avatar saved. Previous photo cleanup failed.':'Avatar saved.');
  })};
  $('removeAvatar').onclick=()=>perform(async()=>{let result=await api('avatar',{url:''});$('modal').close();await refresh();toast(result?.cleanupFailed?'Avatar removed. Previous photo cleanup failed.':'Avatar removed.')});
}
