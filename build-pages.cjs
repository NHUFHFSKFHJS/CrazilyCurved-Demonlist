const fs=require('node:fs'),path=require('node:path');
const root=__dirname,docs=path.join(root,'docs');fs.mkdirSync(docs,{recursive:true});
for(let f of ['home.css','home.js','base.css','app.css','level-detail.js','ui-polish.js','country-data.js','profile-polish.js','avatar-settings.js','moderation-ui.js','rank-order.js','verifier-profiles.js','demonlist-import.js','pointer-import-core.js','pointercrate-import.js','OUTFIT-OFL.txt'])fs.copyFileSync(path.join(root,f),path.join(docs,f));
let html=fs.readFileSync(path.join(root,'index.html'),'utf8')
 .replaceAll('href="/','href="./').replace('src="/app.js"','src="./supabase-config.js"></script><script src="./supabase-api.js"></script><script src="./local-api.js"></script><script src="./app.js"').replaceAll('src="/','src="./')
 .replace('<main id="main">','<div class="previewNotice">GitHub Pages preview · Accounts, levels and reviews stay in this browser. Use a throwaway password.</div><main id="main">');
if(/url:\s*['"]https:\/\//.test(fs.readFileSync(path.join(root,'supabase-config.js'),'utf8'))){
 html=html.replace(/<div class="previewNotice">[^<]*<\/div>/,'');
}
// Each changed asset gets a new URL when the page is deployed.
html=html.replace(/(src|href)="\.\/([^"?#]+\.(?:js|css))"/g,(match,attr,file)=>{
  let full=path.join(root,file);
  if(!fs.existsSync(full))return match;
  let hash=require('node:crypto').createHash('sha256').update(fs.readFileSync(full)).digest('hex').slice(0,12);
  return attr+'="./'+file+'?v='+hash+'"';
});
fs.writeFileSync(path.join(docs,'index.html'),html);
let js=fs.readFileSync(path.join(root,'app.js'),'utf8')
 .replace(/async function api\(route,data\)\{[^\n]*\}/,'async function api(route,data){return localApi(route,data)}')
 .replace("(!state.user.admin?'<p class=\"hint\">First admin setup", "(false?'<p class=\"hint\">First admin setup");
fs.writeFileSync(path.join(docs,'app.js'),js);
fs.copyFileSync(path.join(root,'local-api.js'),path.join(docs,'local-api.js'));
for(let f of ['supabase-config.js','supabase-api.js'])fs.copyFileSync(path.join(root,f),path.join(docs,f));
fs.appendFileSync(path.join(docs,'app.css'),'\n.previewNotice{padding:8px 16px;text-align:center;background:#293349;color:#dbe6ff;font-size:12px}\n');
if(!fs.existsSync(path.join(docs,'levels.json')))fs.writeFileSync(path.join(docs,'levels.json'),'[]\n');
fs.writeFileSync(path.join(docs,'.nojekyll'),'');
