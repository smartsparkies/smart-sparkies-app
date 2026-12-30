/* Offline-first data layer: keeps a copy of everything on this device,
   queues changes while offline and syncs them with Supabase when online. */
const Store=(()=>{
  const SB_URL="https://omogwqbylnnntkfylbsv.supabase.co";
  const SB_KEY="sb_publishable_ZRC_eTROCOW7vC7OEiRI3Q__LWFJoZ2";
  const T=["customers","sites","jobs","employees","suppliers","categories","products"];
  const g=id=>document.getElementById(id);
  const ld=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
  const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){lastErr="This device's storage is full"}};
  const day=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):undefined;
  const num=v=>v===""||v==null||isNaN(+v)?null:+v;
  const MAP={
    customers:{
      toRow:o=>({name:o.name||"",phone:o.phone||null,email:o.email||null,addr:o.addr||null,notes:o.notes||null,simpro_id:num(o.simproId),source:o.source||null,created_at:day(o.created)}),
      fromRow:r=>({name:r.name||"",phone:r.phone||"",email:r.email||"",addr:r.addr||"",notes:r.notes||"",simproId:r.simpro_id,source:r.source||"",created:(r.created_at||"").slice(0,10)})},
    sites:{
      toRow:o=>({customer_id:o.cust||null,name:o.name||null,addr:o.addr||null,notes:o.notes||null,simpro_id:num(o.simproId),source:o.source||null}),
      fromRow:r=>({cust:r.customer_id,name:r.name||"",addr:r.addr||"",notes:r.notes||"",simproId:r.simpro_id,source:r.source||""})},
    jobs:{
      toRow:o=>{const vs=Array.isArray(o.visits)&&o.visits.length?o.visits:(o.date?[{date:o.date,start:o.time||"",end:""}]:[]);
        return {n:num(o.n),no:o.no||null,title:o.title||"",customer_id:o.cust||null,site_id:o.siteId||null,site_text:o.site||null,status:o.status||"enquiry",visits:vs,next_date:day(o.date)||null,next_time:o.time||null,value:num(o.value),notes:o.notes||null,src:o.src||null,archived:!!o.archived,labour:Array.isArray(o.labour)?o.labour:[],rates:o.rates&&typeof o.rates==="object"?o.rates:{},parts:Array.isArray(o.parts)?o.parts:[],employee_ids:Array.isArray(o.employeeIds)?o.employeeIds:(o.employeeId?[o.employeeId]:[]),created_at:day(o.created)}},
      fromRow:r=>({n:r.n,no:r.no||"",title:r.title||"",cust:r.customer_id||"",siteId:r.site_id||"",site:r.site_text||"",status:r.status,visits:r.visits||[],date:r.next_date||"",time:r.next_time||"",value:r.value==null?"":String(r.value),notes:r.notes||"",src:r.src||"",archived:!!r.archived,labour:r.labour||[],rates:r.rates||{},parts:r.parts||[],assignedTo:r.assigned_to||null,employeeIds:Array.isArray(r.employee_ids)&&r.employee_ids.length?r.employee_ids:(r.employee_id?[r.employee_id]:[]),created:(r.created_at||"").slice(0,10),updated:r.updated_at})}
  };
  MAP.employees={
    toRow:o=>({number:num(o.number),name:o.name||"",kind:o.kind||"employee",phone:o.phone||null,email:(o.email||"").trim().toLowerCase()||null,cost_rate:num(o.costRate),charge_rate:num(o.chargeRate),notes:o.notes||null,can_login:!!o.canLogin,active:o.active!==false}),
    fromRow:r=>({number:r.number,name:r.name||"",kind:r.kind||"employee",phone:r.phone||"",email:r.email||"",costRate:r.cost_rate==null?"":String(r.cost_rate),chargeRate:r.charge_rate==null?"":String(r.charge_rate),notes:r.notes||"",canLogin:!!r.can_login,active:r.active!==false,userId:r.user_id||null,created:(r.created_at||"").slice(0,10)})};
  MAP.suppliers={
    toRow:o=>({name:o.name||"",account_no:o.accountNo||null,contact:o.contact||null,phone:o.phone||null,email:o.email||null,website:o.website||null,notes:o.notes||null,active:o.active!==false}),
    fromRow:r=>({name:r.name||"",accountNo:r.account_no||"",contact:r.contact||"",phone:r.phone||"",email:r.email||"",website:r.website||"",notes:r.notes||"",active:r.active!==false})};
  MAP.categories={
    toRow:o=>({name:o.name||"",parent_id:o.parent||null,sort:num(o.sort)||0}),
    fromRow:r=>({name:r.name||"",parent:r.parent_id||"",sort:r.sort||0})};
  MAP.products={
    toRow:o=>({name:o.name||"",part_no:o.partNo||null,supplier_code:o.supCode||null,brand:o.brand||null,category_id:o.cat||null,subcategory_id:o.sub||null,supplier_id:o.sup||null,unit:o.unit||"each",cost:num(o.cost),markup:num(o.markup),sell:num(o.sell),stock_qty:num(o.stock),min_qty:num(o.min),location:o.location||null,notes:o.notes||null,active:o.active!==false}),
    fromRow:r=>{const s=v=>v==null?"":String(+v);return {name:r.name||"",partNo:r.part_no||"",supCode:r.supplier_code||"",brand:r.brand||"",cat:r.category_id||"",sub:r.subcategory_id||"",sup:r.supplier_id||"",unit:r.unit||"each",cost:s(r.cost),markup:s(r.markup),sell:s(r.sell),stock:s(r.stock_qty),min:s(r.min_qty),location:r.location||"",notes:r.notes||"",active:r.active!==false,updated:r.updated_at}}};
  const clean=o=>{for(const k in o)if(o[k]===undefined)delete o[k];return o};

  let sb=null;try{sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:"ss-auth"}})}catch(e){}
  const data={};T.forEach(t=>data[t]=ld("ss_"+t,{}));
  let outbox=ld("ss_outbox",[]);
  let me=ld("ss_me",null); /* {id,email,role,name} cached so the app opens offline */
  let session=null,busy=false,lastSync=ld("ss_last",0),lastErr="";
  const subs={};T.forEach(t=>subs[t]=[]);
  const snap=t=>({docs:Object.entries(data[t]).map(([id,o])=>({id,data:()=>o}))});
  const emit=t=>subs[t].forEach(f=>f(snap(t)));
  const saveT=t=>sv("ss_"+t,data[t]);
  const isNet=e=>!e||(!e.code&&/fetch|network|load failed|timeout|offline/i.test(e.message||""))||e.status===0;

  function queue(t,id,obj){outbox=outbox.filter(x=>!(x.t===t&&x.id===id));outbox.push({t,id,obj});sv("ss_outbox",outbox)}

  async function flush(){
    if(busy||!sb||!session||!navigator.onLine)return;busy=true;ui();
    try{
      while(outbox.length){
        const it=outbox[0];
        const row=it.obj?clean({id:it.id,...MAP[it.t].toRow(it.obj),deleted:false}):{id:it.id,deleted:true};
        const {error}=await sb.from(it.t).upsert(row);
        if(error){
          if(isNet(error))break;
          if(/jwt/i.test(error.message||"")){await sb.auth.refreshSession().catch(()=>{});break}
          lastErr="A change couldn't be saved ("+(error.message||"error")+")";console.warn(error,it);
        }
        outbox.shift();sv("ss_outbox",outbox);
      }
    }catch(e){}finally{busy=false;ui()}
  }

  async function pull(){
    if(!sb||!session||!navigator.onLine)return;
    for(const t of T){
      let since=ld("ss_since_"+t,"1970-01-01T00:00:00Z"),changed=false;
      /* look back 5 minutes so changes saved around the same moment are never missed */
      const back=new Date(new Date(since).getTime()-5*60000).toISOString();
      const {data:rows,error}=await sb.from(t).select("*").gt("updated_at",since==="1970-01-01T00:00:00Z"?since:back).order("updated_at").limit(10000);
      if(error){if(!isNet(error))lastErr="Couldn't fetch "+t+" ("+error.message+")";ui();return}
      const pend=new Set(outbox.filter(x=>x.t===t).map(x=>x.id));
      for(const r of rows){
        if(!pend.has(r.id)){if(r.deleted)delete data[t][r.id];else data[t][r.id]=MAP[t].fromRow(r);changed=true}
        since=r.updated_at;
      }
      sv("ss_since_"+t,since);
      if(changed){saveT(t);emit(t)}
    }
    lastSync=Date.now();sv("ss_last",lastSync);lastErr="";ui();
  }

  async function sync(){await flush();await pull();await flush()}

  function ui(){
    const b=g("syncBtn");if(!b)return;
    const n=outbox.length;let cls,txt;
    if(!navigator.onLine){cls="off";txt=n?`Offline · ${n} waiting`:"Offline"}
    else if(lastErr){cls="err";txt="Sync problem"}
    else if(!session){cls=n?"wait":"off";txt=n?`${n} waiting · sign in`:(me?"Not signed in":"Sign in")}
    else if(busy||n){cls="wait";txt=n?`Saving ${n}…`:"Syncing…"}
    else{cls="ok";txt="Synced"}
    b.className="btn ghost "+cls;b.innerHTML=`<span class="dot"></span>${txt}`;
    const a=g("aSync");if(a)a.textContent=(lastSync?"Last synced "+new Date(lastSync).toLocaleString("en-GB",{weekday:"short",hour:"2-digit",minute:"2-digit"}):"Not synced yet")+(n?` · ${n} change${n>1?"s":""} waiting to upload`:"")+(lastErr?` · ${lastErr}`:"");
  }

  /* ---------- sign in ---------- */
  function gate(mode,text){
    const G=g("gate");
    if(!mode){G.hidden=true;G.dataset.mode="";return}
    G.hidden=false;g("gText").textContent=text||"Sign in to your job book.";g("gErr").textContent="";
    const wait=mode==="wait",reset=mode==="reset";G.dataset.mode=mode;
    g("gEmail").closest("label").hidden=wait||reset;g("gPwL").hidden=wait;
    g("gUp").hidden=wait||reset;g("gForgot").hidden=wait||reset;g("gIn").hidden=wait;
    g("gIn").textContent=reset?"Save new password":"Sign in";
    g("gPw").autocomplete=reset?"new-password":"current-password";g("gPw").value="";
    g("gOut").hidden=!wait;
  }
  async function loadProfile(){
    const u=session.user;
    const {data:p,error}=await sb.from("profiles").select("role,name").eq("user_id",u.id).maybeSingle();
    if(error){if(isNet(error)&&me&&me.id===u.id)return true;lastErr=error.message;return !!me}
    if(!p){gate("wait","Your account ("+u.email+") is set up, but it hasn't been given access to the job book yet. Ask Claude or the account owner to approve it, then reopen the app.");return false}
    if(me&&me.id!==u.id)wipe();
    me={id:u.id,email:u.email,role:p.role,name:p.name||""};sv("ss_me",me);return true;
  }
  function wipe(){T.forEach(t=>{data[t]={};localStorage.removeItem("ss_"+t);localStorage.removeItem("ss_since_"+t);emit(t)});outbox=[];sv("ss_outbox",outbox)}
  async function onSession(s){
    session=s;ui();
    if(!s){if(!me)gate("in");return}
    if(await loadProfile()){gate(null);sync()}
  }

  function wire(){
    g("gForm").addEventListener("submit",async e=>{e.preventDefault();
      if(g("gate").dataset.mode==="reset"){
        if(g("gPw").value.length<8){g("gErr").textContent="Use at least 8 characters.";return}
        g("gErr").textContent="Saving…";
        const {error}=await sb.auth.updateUser({password:g("gPw").value});
        if(error){g("gErr").textContent=error.message;return}
        g("gErr").textContent="";const {data:d}=await sb.auth.getSession();await onSession(d.session);return;
      }
      g("gErr").textContent="Signing in…";
      const {error}=await sb.auth.signInWithPassword({email:g("gEmail").value.trim(),password:g("gPw").value});
      g("gErr").textContent=error?(/confirm/i.test(error.message)?"Your email isn't confirmed yet. Ask Claude to confirm it.":error.message):""});
    g("gUp").addEventListener("click",async()=>{
      const email=g("gEmail").value.trim(),pw=g("gPw").value;
      if(!email||pw.length<8){g("gErr").textContent="Enter your email and a password of at least 8 characters, then tap Create account.";return}
      g("gErr").textContent="Creating account…";
      const {data:r,error}=await sb.auth.signUp({email,password:pw,options:{emailRedirectTo:location.origin}});
      if(error){g("gErr").textContent=error.message;return}
      g("gErr").style.color="inherit";
      g("gErr").textContent=r.session?"Account created.":"Account created for "+email+". Tell Claude it's done so it can confirm it and give you access, then tap Sign in.";
    });
    g("gForgot").addEventListener("click",async()=>{
      const email=g("gEmail").value.trim();
      if(!email){g("gErr").textContent="Type your email above, then tap Forgot password.";return}
      g("gErr").textContent="Sending…";
      const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
      g("gErr").style.color="inherit";
      g("gErr").textContent=error?error.message:"If that email has an account, a reset link is on its way. Open it on this device.";
    });
    const out=async()=>{try{await sb.auth.signOut()}catch(e){}me=null;localStorage.removeItem("ss_me");wipe();g("acct").hidden=true;gate("in")};
    g("gOut").addEventListener("click",out);g("aOut").addEventListener("click",out);
    g("syncBtn").addEventListener("click",()=>{if(!session&&!me){gate("in");return}
      g("aWho").textContent=me?("Signed in as "+me.email+(me.role==="admin"?" (owner)":"")):"";
      g("aImpL").hidden=!(me&&me.role==="admin");ui();g("acct").hidden=false});
    g("aClose").addEventListener("click",()=>g("acct").hidden=true);
    g("acct").addEventListener("click",e=>{if(e.target.id==="acct")g("acct").hidden=true});
    g("aNow").addEventListener("click",async()=>{if(!session){g("acct").hidden=true;gate("in","Sign in again to sync.");return}lastErr="";await sync()});
    g("aImp").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
      const a=g("aSync");
      try{
        const j=JSON.parse(await f.text());
        const backup=j.format==="smart-sparkies-backup-1";
        if(!backup&&j.format!=="smart-sparkies-export-1")throw new Error("That isn't a Smart Sparkies export or backup file.");
        if(!session)throw new Error("You need signal and to be signed in to import.");
        if(backup&&!confirm("Restore the backup from "+String(j.exported_at||"").slice(0,10)+"? Records in the backup will be put back as they were then. Records added since will be kept."))return;
        for(const t of T){
          const rows=backup?(j[t]||[]).map(r=>{const o={...r};delete o.updated_at;return o}):(j[t]||[]).map(d=>clean({id:d.id,...MAP[t].toRow(d.data),deleted:false}));
          for(let i=0;i<rows.length;i+=200){
            a.textContent=`Importing ${t}: ${Math.min(i+200,rows.length)} of ${rows.length}…`;
            const {error}=await sb.from(t).upsert(rows.slice(i,i+200));if(error)throw error;
          }
        }
        a.textContent="Import finished. Loading…";await pull();
        a.textContent=`Imported ${(j.customers||[]).length} customers, ${(j.sites||[]).length} sites and ${(j.jobs||[]).length} jobs.`;
      }catch(err){a.textContent="Import stopped: "+(err.message||err)}
    });
    addEventListener("online",()=>{ui();sync()});addEventListener("offline",ui);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
    setInterval(()=>{if(!document.hidden)sync()},60000);
  }

  return {
    onChange:null,
    get me(){return me},
    collection:t=>({onSnapshot:(f)=>{subs[t].push(f);setTimeout(()=>f(snap(t)),0);return()=>{}}}),
    doc:p=>{const [t,id]=p.split("/");return{
      set:async o=>{const c={...o};delete c.id;data[t][id]=c;saveT(t);queue(t,id,c);emit(t);ui();flush()},
      delete:async()=>{delete data[t][id];saveT(t);queue(t,id,null);emit(t);ui();flush()}
    }},
    start(){
      wire();ui();
      if(!sb){lastErr="Couldn't load the sync library";ui();if(!me)gate("in","The app couldn't start. Connect to the internet and reopen it.");return}
      if(!me)gate("in");
      sb.auth.onAuthStateChange((ev,s)=>{setTimeout(()=>{if(ev==="PASSWORD_RECOVERY"){session=s;gate("reset","Choose a new password for "+(s&&s.user?s.user.email:"your account")+".");return}if(g("gate").dataset.mode==="reset")return;if(ev==="SIGNED_OUT"){session=null;ui();return}if(ev==="TOKEN_REFRESHED"){session=s;return}onSession(s)},0)});
      if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
    }
  };
})();
