src=open('dev/app-source.html').read()
s=src
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,("count",s.count(a),a[:80]);s=s.replace(a,b)
import re
# head: remove claude meta, add manifest etc
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
rep('<title>Smart Sparkies jobs</title>','''<title>Smart Sparkies jobs</title>
<meta name="theme-color" content="#101420">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Sparkies Jobs">''')
# header: replace install button with sync pill
rep('<button class="btn ghost" id="instBtn" hidden>Install app</button>','<button class="btn ghost" id="syncBtn" title="Account and sync">…</button>')
# styles + overlay markup before header style end
rep('<header class="top">','''<style>
#syncBtn{font-size:14px;font-weight:600;white-space:nowrap}
#syncBtn .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;background:#8a94ad;vertical-align:1px}
#syncBtn.ok .dot{background:#0a9a6a}#syncBtn.wait .dot{background:#e0a100}#syncBtn.off .dot{background:#8a94ad}#syncBtn.err .dot{background:#d23}
#gate{position:fixed;inset:0;z-index:100;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:20px}
#gate[hidden],#acct[hidden]{display:none}
.gbox{width:min(400px,100%);display:grid;gap:12px}
.gbox h2{margin:0;font-size:28px;letter-spacing:-.02em}
.gbox input{width:100%}
.gbox p{margin:0;color:var(--mute,#5b6478)}
#acct{position:fixed;inset:0;z-index:90;background:rgb(16 20 32/.45);display:flex;align-items:flex-start;justify-content:flex-end;padding:70px 16px 16px}
.abox{background:var(--bg);border-radius:14px;padding:18px;width:min(360px,100%);display:grid;gap:10px;box-shadow:0 10px 40px rgb(0 0 0/.25)}
.abox h3{margin:0}.abox p{margin:0;font-size:14px}
</style>
<div id="gate" hidden><form class="gbox" id="gForm" autocomplete="on">
  <h2>Smart Sparkies jobs</h2>
  <p id="gText">Sign in to your job book.</p>
  <label>Email<input id="gEmail" type="email" autocomplete="username" required></label>
  <label id="gPwL">Password<input id="gPw" type="password" autocomplete="current-password" required minlength="8"></label>
  <button class="btn" id="gIn" type="submit">Sign in</button>
  <button class="btn ghost" id="gUp" type="button">Create account</button>
  <button class="btn ghost" id="gForgot" type="button">Forgot password?</button>
  <button class="btn ghost" id="gOut" type="button" hidden>Sign out</button>
  <p id="gErr" role="alert" style="color:#d23"></p>
</form></div>
<div id="acct" hidden><div class="abox" role="dialog" aria-label="Account and sync">
  <h3>Account</h3>
  <p id="aWho"></p>
  <p id="aSync"></p>
  <button class="btn" id="aNow" type="button">Sync now</button>
  <label class="btn ghost" id="aImpL" hidden style="text-align:center;cursor:pointer">Import or restore file<input id="aImp" type="file" accept=".json,application/json" hidden></label>
  <button class="btn ghost" id="aOut" type="button">Sign out</button>
  <button class="btn ghost" id="aClose" type="button">Close</button>
</div></div>
<header class="top">''')
# scripts: supabase lib + store before main script
store=open('dev/store.js').read()
rep('<script>\n{','<script src="supabase.js"></script>\n<script>\n'+store+'\n</script>\n<script>\n{')
# startup replacement
start=s.index('setView(view);\nconst timer=')
end=s.rindex('\n}\n</script>')
s=s[:start]+'''setView(view);
db=Store;
Store.onChange=()=>{};
db.collection("jobs").onSnapshot(snap=>{jobs=snap.docs.map(d=>({...d.data(),id:d.id}));loaded.j=true;render()});
db.collection("sites").onSnapshot(snap=>{sites=snap.docs.map(d=>({...d.data(),id:d.id}));render()});
db.collection("customers").onSnapshot(snap=>{custs=snap.docs.map(d=>({...d.data(),id:d.id}));loaded.c=true;render()});
db.collection("employees").onSnapshot(snap=>{emps=snap.docs.map(d=>({...d.data(),id:d.id}));render()});
db.collection("suppliers").onSnapshot(snap=>{sups=snap.docs.map(d=>({...d.data(),id:d.id}));render()});
db.collection("categories").onSnapshot(snap=>{cats=snap.docs.map(d=>({...d.data(),id:d.id}));render()});
db.collection("products").onSnapshot(snap=>{prods=snap.docs.map(d=>({...d.data(),id:d.id}));render()});
Store.start();'''+s[end:]
s=s.replace('if(!db){msg("Still connecting to your saved data…");return}','')
open('index.html','w').write(s)
print("ok",len(s))
