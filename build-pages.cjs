const fs=require('node:fs'),path=require('node:path');
const root=__dirname,docs=path.join(root,'docs');fs.mkdirSync(docs,{recursive:true});
for(let f of ['base.css','app.css'])fs.copyFileSync(path.join(root,f),path.join(docs,f));
let html=fs.readFileSync(path.join(root,'index.html'),'utf8')
 .replaceAll('href="/','href="./').replace('src="/app.js"','src="./local-api.js"></script><script src="./app.js"')
 .replace('<main id="main">','<div class="previewNotice">GitHub Pages preview · Accounts, levels and reviews stay in this browser. Use a throwaway password.</div><main id="main">');
fs.writeFileSync(path.join(docs,'index.html'),html);
let js=fs.readFileSync(path.join(root,'app.js'),'utf8')
 .replace(/async function api\(route,data\)\{[^\n]*\}/,'async function api(route,data){return localApi(route,data)}')
 .replace("(!state.user.admin?'<p class=\"hint\">First admin setup", "(false?'<p class=\"hint\">First admin setup");
fs.writeFileSync(path.join(docs,'app.js'),js);
fs.copyFileSync(path.join(root,'local-api.js'),path.join(docs,'local-api.js'));
fs.appendFileSync(path.join(docs,'app.css'),'\n.previewNotice{padding:8px 16px;text-align:center;background:#293349;color:#dbe6ff;font-size:12px}\n');
if(!fs.existsSync(path.join(docs,'levels.json')))fs.writeFileSync(path.join(docs,'levels.json'),'[]\n');
fs.writeFileSync(path.join(docs,'.nojekyll'),'');
