// Match data is counted only where a full roster was logged.
const J27=(()=>{
 const L=(en,fr)=>phrase(en,fr);
 let chooser=null;
 const fold=x=>String(x).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[.'’\s-]+/g," ").trim();
 function portrait(n){
  const initials=fullName(n).trim().split(/\s+/);
  return '<span class="jpface" aria-hidden="true">'+esc((initials[0][0]+(initials.length>1?initials.at(-1)[0]:"")).toUpperCase())+logo(config("photo:"+nk(n)),"jpphoto")+'</span>';
 }
 function enhance(root){
  for(const s of root.querySelectorAll('select[data-jfield^="captain:"],select[data-jfield^="keeper:"],select[data-jfield^="add:"],select[data-jfield="s"],select[data-jfield="a"],select[data-jfield="enter"],#rename-form select[name="account"],select.pnsel,#evs select.es,#evs select.ea')){
   const label=s.closest("label")?.firstChild.textContent.trim()||s.options[0]?.text||t("player");
   const caption=o=>o.text.trim()||label;
   function item(o){
    if(!o.value||isNA(o.value)||o.value==="__new")return '<span>'+esc(caption(o))+'</span>';
    const n=o.value,full=fullName(n);
    return portrait(n)+'<span>'+esc(full)+(caption(o)!==full?'<small>'+esc(caption(o))+'</small>':'')+'</span>';
   }
   if(s._jp){s._jp();continue}
   const b=document.createElement("button");
   b.type="button";b.className="jpopen";b.setAttribute("aria-haspopup","dialog");
   s.after(b);s.classList.add("jpnative");s.tabIndex=-1;s.setAttribute("aria-hidden","true");
   s._jp=()=>{
    const o=s.selectedOptions[0]||s.options[0];if(!o)return;
    b.disabled=s.disabled;b.innerHTML=item(o)+'<span aria-hidden="true">⌄</span>';
    b.setAttribute("aria-label",o.value&&o.value!=="__new"?label+" · "+fullName(o.value):label+" · "+caption(o));
   };
   s._jp();s.addEventListener("change",s._jp);
   s.addEventListener("invalid",e=>{e.preventDefault();if(!document.querySelector(".jpdialog[open]"))b.click()});
   b.onclick=()=>{
    if(chooser?.open||s.disabled)return;
    const d=document.createElement("dialog");chooser=d;d.className="j27 jdialog jpdialog";
    d.setAttribute("aria-label",label);
    const hint=L("Search by first or last name","Chercher par prénom ou nom");
    d.innerHTML='<header><strong>'+esc(label)+'</strong><button type="button" class="jbtn" aria-label="'+L("Close","Fermer")+'">×</button></header><input type="search" autocomplete="off" aria-label="'+hint+'" placeholder="'+hint+'"><small role="status"></small><div class="jplist"></div>';
    const input=d.querySelector("input"),list=d.lastElementChild;
    const rows=[...s.options].filter(o=>!o.disabled&&(o.value||s.dataset.jfield==="a"||s.matches(".pnsel,.es,.ea"))).map(o=>({o,key:fold((isNA(o.value)?"na ":"")+o.value+" "+caption(o)+" "+(o.value?fullName(o.value):""))}));
    function renderList(){
     const terms=fold(input.value).split(" ");
     const found=rows.filter(r=>r.o.value==="__new"||terms.every(k=>r.key.includes(k)));
     const count=found.filter(r=>r.o.value&&r.o.value!=="__new").length;
     d.querySelector("small").textContent=count?count+" "+L(count===1?"player":"players",count===1?"joueur":"joueurs"):L("No player found","Aucun joueur trouvé");
     list.innerHTML=found.map(({o})=>'<button type="button" data-idx="'+o.index+'" aria-pressed="'+o.selected+'">'+item(o)+(o.selected?'<b aria-hidden="true">✓</b>':'')+'</button>').join("");
     list.scrollTop=0;
    }
    input.oninput=renderList;
    d.querySelector("button").onclick=()=>d.close();
    d.onclick=e=>{
     const row=e.target.closest("[data-idx]");if(!row)return;
     const o=s.options[+row.dataset.idx];if(!o||o.disabled||!s.isConnected)return d.close();
     s.selectedIndex=o.index;d.close();chooser=null;s.dispatchEvent(new Event("change",{bubbles:true}));
    };
    d.onkeydown=e=>{
     const keys=[...list.children],i=keys.indexOf(e.target);
     if(e.key==="Enter"&&e.target===input){e.preventDefault();keys[0]?.click()}
     if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();(e.key==="ArrowDown"?keys[i+1]:keys[i-1]||input)?.focus()}
    };
    d.onclose=()=>{if(chooser===d)chooser=null;d.remove()};
    const touch=navigator.maxTouchPoints>0||matchMedia("(any-pointer: coarse)").matches;
    const initial=touch?d.querySelector("button"):input;
    initial.setAttribute("autofocus","");
    document.body.append(d);renderList();d.showModal();
   };
  }
 }
 document.addEventListener("error",e=>{if(e.target.classList?.contains("jpphoto"))e.target.remove()},true);
 const kinds={free:["Free kick","Coup franc"],corner:["Corner","Corner"],head:["Header","Tête"],pen:["Penalty","Penalty"],tap:["Tap-in","Tap-in"],open:["Open play","Tir dans le jeu"]};
 const kind=k=>kinds[k]?L(...kinds[k]):"—";
 const pct=(n,d)=>d?Math.round(1000*n/d)/10:null;
 const labels={played:["GP","MJ"],winRate:["Win %","Victoires %"],starts:["Starts","Titularisations"],subs:["Sub apps","Entrées"],caps:["Captain","Capitaine"],capWins:["Captain wins","Victoires cap."],gk:["GK games","MJ gardien"],faced:["On target faced","Tirs cadrés reçus"],saved:["Saves","Arrêts"],saveRate:["Save %","Arrêts %"],dribbles:["Dribbles won","Dribbles réussis"],tackles:["Tackles won","Tacles réussis"],attempts:["Attempted","Passes tentées"],completed:["Completed","Passes réussies"],accuracy:["Pass %","Passes %"],...kinds};
 function role(g,i,p){
  if(p.keeper)return "GK";
  const row=g?.match_log?.body?.teams?.[i]?.roster?.find(x=>x.n===p.n);
  return row?.position??"";
 }
 const defensive=position=>["RB","CB","LB","CDM"].includes(position);
 function defaultRole(n){
  const pos=primaryOf(nk(n));
  return pos!=="GK"&&Object.hasOwn(POS,pos)?pos:"";
 }
 function snapshotPositions(b){
  for(const tm of b.teams)for(const p of tm.roster){
   if(isNA(p.n))continue;
   if(p.n===tm.keeper)p.position="GK";
   else if(p.position==null||p.position==="GK")p.position=defaultRole(p.n);
  }
 }
 function defenseRows(data){
  const totals=new Map();
  for(const e of data){
   if(e.keeper||e.friendly||!defensive(e.position)||!Number.isFinite(e.shotsAgainst)||e.shotsAgainst<0||isNA(e.n))continue;
   const k=nk(e.n),r=totals.get(k)||{n:e.n,games:0,shots:0};
   r.games++;r.shots+=e.shotsAgainst;totals.set(k,r);
  }
  return [...totals.values()].filter(r=>r.games>=4).map(r=>({...r,x:r.shots/r.games})).sort((a,b)=>a.x-b.x||a.n.localeCompare(b.n));
 }
 function extra(g,i,p){
  if(!g.match_log)return {};
  return {tracked:true,position:role(g,i,p),shotsAgainst:g.teams[1-i].shots,details:p,cleanTeam:score(g,1-i)===0,starter:p.starter,cap:p.captain,keeper:p.keeper,stops:p.keeper?g.teams[i].saves:0,faced:p.keeper?g.teams[1-i].shots:0,kinds:(g.events||[]).filter(e=>!e.og&&e.s===p.n).map(e=>e.kind)};
 }
 function add(r,e){
  if(!e.tracked)return;
  if(!r.played)Object.assign(r,Object.fromEntries([...Object.keys(labels),"won"].map(k=>[k,0])));
  if(!r.played)for(const k in optional)delete r[k];for(const k in optional)if(e.details[k]!=null)r[k]=(r[k]||0)+e.details[k];r.accuracy=pct(r.completed,r.attempts);r.played++;r.won+=e.w;r.winRate=pct(r.won,r.played);r.starts+=+e.starter;r.subs+=+!e.starter;r.caps+=+e.cap;r.capWins+=e.cap?e.w:0;
  r.gk+=+e.keeper;r.saved+=e.stops;r.faced+=e.faced;r.saveRate=pct(r.saved,r.faced);
  for(const k of e.kinds)if(Object.hasOwn(kinds,k))r[k]++;
 }
 function metric(r,k){return !r.played||(["saved","faced","saveRate"].includes(k)&&!r.gk)?null:r[k]}
 function value(r,k){const x=metric(r,k);return x==null?"—":x+((k.endsWith("Rate")||k==="accuracy")?"%":"")}
 function columns(wide){return (wide?Object.keys(labels):["played","winRate","saved","saveRate"]).map(k=>[k,L(...labels[k])])}
 function profile(n,rows){
  const heading=L("More stats","Plus de stats");
  const sets=splitSeasonRows(rows.filter(x=>x.g.date>="2027-01-01"&&x.g.match_log)).flatMap(b=>["competitive","friendly"].filter(scope=>b[scope].length).map(scope=>({
   id:b.id,scope,rows:b[scope],title:seasonLabel(b.id)+" · "+scopeName(scope)
  })));
  if(!sets.length)return "";
  const preferred=sets.findIndex(s=>s.rows.some(x=>x.g.match_log));
  const selected=Math.max(0,preferred);
  const panel=({id,scope,rows},index)=>{
   const complete=rows.filter(x=>x.g.match_log),r={};
   for(const x of complete)add(r,{...extra(x.g,x.g.teams.indexOf(x.tm),x.p),w:+(x.a>x.b)});
   const history='<button class="btn ghost rec-history" type="button" data-log-season="'+esc(id)+'" data-log-scope="'+scope+'" data-log-type="all">'+L("View game log","Voir les matchs")+' '+leagueArrow+'</button>';
   const open='<div data-record-set="'+index+'" '+(selected===index?'':'hidden')+'>';
   if(!complete.length)return open+'<p class="hint">'+L("No complete match sheets for this period. Earlier results are available in the game log.","Aucune feuille complète pour cette période. Les résultats restent disponibles dans l’historique.")+'</p>'+history+'</div>';
   const draws=complete.filter(x=>x.a===x.b).length;
   const results=[["win",L("Wins","Victoires"),r.won],["draw",L("Draws","Nuls"),draws],["loss",L("Losses","Défaites"),r.played-r.won-draws]];
   const metrics=(title,keys,folded=false)=>{
    const missing=keys.every(k=>metric(r,k)==null);
    const group=folded||missing?"details":"div",tag=group==="details"?"summary":"h3";
    const names={subs:L("Sub appearances","Entrées en jeu"),caps:L("As captain","Comme capitaine"),capWins:L("Wins as captain","Victoires comme capitaine"),gk:L("Games in goal","Matchs comme gardien"),attempts:L("Passes attempted","Passes tentées"),completed:L("Passes completed","Passes réussies"),accuracy:L("Pass accuracy","Précision des passes")};
    return '<'+group+' class="rec-group"><'+tag+'>'+title+(missing?' <small>'+L("Not recorded","Non renseigné")+'</small>':'')+'</'+tag+'><dl>'+keys.map(k=>'<div><dt>'+esc(names[k]||L(...labels[k]))+'</dt><dd>'+value(r,k)+'</dd></div>').join("")+'</dl></'+group+'>';
   };
   return open+`<div class="rec-summary">
    <div class="rec-ring" style="--rate:${r.winRate}%"><b>${value(r,"winRate")}</b><span>${L("Win rate","Victoires")}</span></div>
    <div class="rec-breakdown"><strong>${r.played} ${r.played===1?L("complete sheet","feuille complète"):L("complete sheets","feuilles complètes")}</strong>
     <div class="rec-bar" aria-hidden="true">${results.map(([key,,num])=>'<i class="rec-'+key+'" style="flex:'+num+'"></i>').join("")}</div>
     <div class="rec-results">${results.map(([key,label,num])=>'<div class="rec-'+key+'"><b>'+num+'</b>'+label+'</div>').join("")}</div>
    </div></div>
    <div class="rec-groups">
     ${metrics(L("Appearances","Participation"),["starts","subs","caps","capWins"])}
     ${r.gk?metrics(L("Goalkeeping","Gardien"),["gk","faced","saved","saveRate"]):""}
     ${metrics(L("Passing & duels","Passes et duels"),["dribbles","tackles","attempts","completed","accuracy"])}
     ${!r.gk?metrics(L("Goalkeeping","Gardien"),["gk","faced","saved","saveRate"],true):""}
     ${metrics(L("Goals by type","Buts par type"),Object.keys(kinds),!Object.keys(kinds).some(k=>r[k]>0))}
    </div><div class="rec-end">${hint()}${history}</div></div>`;
  };
  return '<details class="j27 record-panel"><summary>'+heading+'</summary>'+sets.map(panel).join("")+'</details>';
 }
 function hint(){return '<p class="hint">'+L("GP and rates use complete match sheets only. A dash means unavailable.","Les MJ et les taux utilisent les feuilles complètes. Un tiret indique une donnée indisponible.")+'</p>'}
 function report(g){
  if(!g.match_log)return "";
  const {started,body}=g.match_log;
  const row=(label,values)=>'<div class="jrcomparison"><b>'+esc(values[0]??"—")+'</b><span>'+label+'</span><b>'+esc(values[1]??"—")+'</b></div>';
  const rates=g.teams.map((tm,i)=>pct(tm.saves,g.teams[1-i].shots));
  return '<section class="card j27 jrreport"><div class="jrhead"><h2>'+L("Match sheet","Feuille de match")+'</h2><span>'+exact(started)+' · '+elapsed(body.duration)+'</span></div>'+
   '<div class="jrteams">'+g.teams.map(tm=>'<strong style="--side:'+safeColor(tm.color)+'">'+esc(teamLabel(tm))+'</strong>').join("")+'</div>'+
   row(L("Shots on target","Tirs cadrés"),g.teams.map(tm=>tm.shots))+row(L("Saves","Arrêts"),g.teams.map(tm=>tm.saves))+row(L("Save rate","% d’arrêts"),rates.map(v=>v==null?"—":v+" %"))+
   '<div class="jsides">'+body.teams.map(tm=>'<section class="jrteam" style="--side:'+safeColor(tm.color)+'"><h3>'+esc(tm.label)+'<small>'+players(tm).length+' '+L("played","en jeu")+'</small></h3>'+
   Object.keys(statuses).map(k=>tm.roster.filter(p=>p.status===k).map(p=>{
    const info=[p.n===tm.captain&&L("Captain","Capitaine"),p.n===tm.keeper&&L("Keeper","Gardien"),k!=="start"&&L(...statuses[k]),k==="sub"&&p.entry!=null&&elapsed(p.entry),p.n===g.motm&&t("motm")].filter(Boolean);
    const goals=g.events.filter(e=>e.s===p.n&&!e.og).length,assists=g.events.filter(e=>e.a===p.n).length;
    return '<div class="jrperson">'+portrait(p.n)+'<div>'+playerLink(p.n,fullName(p.n))+(info.length?'<small>'+info.join(" · ")+'</small>':'')+'</div><b>'+[goals&&goals+" "+t("gs"),assists&&assists+" "+t("as_")].filter(Boolean).join(" · ")+'</b></div>';
   }).join("")).join("")+'</section>').join("")+'</div></section>';
 }
 const challenges=[
 ["01-11","01-22","a","January creators","Les passeurs de janvier","Assists","Passes décisives"],
 ["02-08","02-12","saved","Save week","La semaine des arrêts","Saves","Arrêts"],
 ["03-08","03-26","g","March goal race","La course aux buts de mars","Goals","Buts"],
 ["04-12","04-23","def","Defensive wall","Mur défensif","Fewest shots on target faced per game · 4+ games at LB, CB, RB or CDM","Moins de tirs cadrés contre par match · 4 matchs minimum en défense (LB, CB, RB) ou CDM"],
 ["05-10","05-14","capWins","Captain’s week","La semaine des capitaines","Wins as captain","Victoires comme capitaine"],
 ["06-01","06-11","ga","Final sprint","Sprint final","Goals + assists","Buts + passes décisives"]];
 function challengeIndex(){const i=challenges.findIndex(c=>"2027-"+c[1]>=today);return i<0?5:i}
 const dates=c=>[c[0],c[1]].map(d=>new Date("2027-"+d+"T12:00:00Z").toLocaleDateString(L("en-CA","fr-CA"),{day:"numeric",month:"short",timeZone:"America/Toronto"})).join(" – ");
 function promo(){
  const c=challenges[challengeIndex()];
  return '<section class="j27 jpromo"><div><small>JFL / 2027</small><h2>'+L("2027 season challenges","Défis de la saison 2027")+'</h2><p>'+L("Full rosters, captains, shot tracking and live match logging.","Effectifs complets, capitaines, tirs cadrés et saisie en direct.")+'</p></div><button class="jfeature" data-go="stats" id="challenges27"><small>'+dates(c)+'</small><strong>'+L(c[3],c[4])+' →</strong>'+L("View all six challenges","Voir les six défis")+'</button></section>';
 }
 function events(){
  const entries=apps().filter(e=>e.tracked);
  return '<section class="j27"><h1>'+L("2027 challenges","Défis 2027")+'</h1><p class="hint">'+L("Competitive matches only. Ties share a rank. Dates are local to Laval.","Matchs compétitifs seulement. Les ex æquo partagent le même rang. Dates de Laval.")+'</p><div class="jsides">'+challenges.map(c=>{
   const data=entries.filter(e=>e.d>="2027-"+c[0]&&e.d<="2027-"+c[1]);
   const defense=c[2]==="def";
   const rows=defense?defenseRows(data):agg(data,false).map(r=>({n:r.n,x:r[c[2]]})).filter(r=>r.x>0).sort((a,b)=>b.x-a.x||a.n.localeCompare(b.n));
   let rank=0;
   return '<section class="card"><small>'+dates(c)+' · '+(today<"2027-"+c[0]?L("Upcoming","À venir"):today>"2027-"+c[1]?L("Final","Terminé"):L("Live","En cours"))+'</small><h2>'+L(c[3],c[4])+'</h2><p>'+L(c[5],c[6])+'</p>'+(rows.map((r,i)=>{if(!i||r.x!==rows[i-1].x)rank=i+1;return '<div class="jline"><b>'+rank+'</b>'+playerLink(r.n)+'<strong>'+(defense?r.x.toLocaleString(L("en-CA","fr-CA"),{minimumFractionDigits:2,maximumFractionDigits:2})+'<small>'+r.shots+' / '+r.games+' '+L("games","matchs")+'</small>':r.x)+'</strong></div>'}).join("")||'<p class="hint">'+L("No results yet","Aucun résultat pour le moment")+'</p>')+'</section>'
  }).join("")+'</div></section>';
 }
 const statuses={start:["Starter","Titulaire"],sub:["Came on","Entré en jeu"],bench:["Unused","Sur le banc"]};
 const clock=x=>new Date(x).toLocaleTimeString("fr-CA",{timeZone:"America/Toronto",hour:"2-digit",minute:"2-digit"});
 const date=x=>new Date(x).toLocaleDateString("sv-SE",{timeZone:"America/Toronto"});
 const rpc=async(op,room=null,version_no=null,payload=null)=>{
  const {data,error}=await sb.rpc("jfl_log27",{op,room,version_no,payload});if(error)throw Error(error.message);return data;
 };
 let logger=null,room=null,form=null,legacy=false,practice=false,timer,offset=0,busy=false,mode="live",panel="setup",dialog=null;
 const allowed=()=>isAdmin||!!ME&&ME.id===logger;
 let editable=new Set();
 const canEdit=g=>!!g&&(isAdmin||!!g.match_log&&allowed()&&editable.has(String(g.id)));
 async function refreshEdits(){
  const uid=ME?.id;
  if(!uid||isAdmin||logger!==uid)return;
  try{
   const ids=await rpc("editable");
   if(ME?.id!==uid||logger!==uid)return;
   const changed=ids.length!==editable.size||ids.some(id=>!editable.has(id));
   editable=new Set(ids);
   if(changed&&["games","match"].includes(tab))render();
  }catch{editable.clear();if(["games","match"].includes(tab))render()}
 }
 async function access(){
  editable.clear();
  const uid=ME?.id;
  logger=null;room=null;form=null;legacy=false;practice=false;clearInterval(timer);
  if(!uid||isAdmin)return;
  try{if(await rpc("access")&&ME?.id===uid){logger=uid;nav();await refreshEdits()}}catch{toast(L("Could not check Logger access.","Accès Logger à vérifier."))}
 }
 const options=(items,v,empty="")=>(empty?'<option value="">'+empty+'</option>':"")+items.map(item=>{
  const [key,label]=Array.isArray(item)?item:[item,item];return '<option value="'+esc(key)+'" '+(key===v?'selected':'')+'>'+esc(label)+'</option>';
 }).join("");
 const pick=(id,items,v,label,empty)=>'<label>'+label+'<select data-jfield="'+id+'">'+options(items,v,empty)+'</select></label>';
 const input=(id,type,v,label,extra="")=>'<label>'+label+'<input data-jfield="'+id+'" type="'+type+'" value="'+esc(v)+'" '+extra+'></label>';
 const btn=(action,title,css="")=>'<button type="button" class="jbtn '+css+'" data-jdo="'+action+'">'+title+'</button>';
 const pool=()=>[...new Map([...names(),...S.accts.map(a=>a.name),...form.teams.flatMap(t=>t.roster.map(p=>p.n))].filter(n=>n&&!isNA(n)).map(n=>[nk(n),n])).values()].sort((a,b)=>a.localeCompare(b));
 const unknown=()=>["N/A",L("N/A · Unknown player","N/A · Joueur non identifié")];
 const includeUnknown=names=>[unknown(),...names.filter(n=>!isNA(n))];
 const players=tm=>tm.roster.filter(p=>p.status!=="bench").map(p=>p.n);
 const msg=x=>{if($("review-status"))$("review-status").textContent=x;if($("jnotice"))$("jnotice").textContent=x;else toast(x)};
 const newForm=()=>({type:"scrimmage",friendly:false,notes:"",date:date(Date.now()),time:"12:00",motm:"",teams:TYPES.scrimmage.teams.map((n,i)=>({label:tn(n),color:defaultColor(n,i),captain:"",keeper:"",shots:0,roster:[]})),events:[]});
 let enterOpponents=false;
 const untracked=(b,i)=>{
  if(b.type!=="vs"||i!==1)return false;
  const {roster,captain,keeper}=b.teams[i];
  return (!roster.length||(roster.length===1&&isNA(roster[0].n)))&&(!captain||isNA(captain))&&(!keeper||isNA(keeper));
 };
 function clearUnusedOpponent(b){
  if(untracked(b,1)&&!b.events.some(e=>Number(e.t)===1))b.teams[1].roster=[];
 }
 const archivedSide=(b,tm)=>room?.editing&&b.type==="vs"&&tm.captain===""&&!!tm.keeper;
 function check(b){
  for(const tm of b.teams){
   if(tm.label.trim()&&untracked(b,b.teams.indexOf(tm)))continue;
   const ns=players(tm);
   if(!tm.label.trim()||(!archivedSide(b,tm)&&!isNA(tm.captain)&&!ns.includes(tm.captain))||(!isNA(tm.keeper)&&!ns.includes(tm.keeper))||!tm.roster.some(p=>p.status==="start"))return L("Check the team name, captain, goalkeeper and starters for ","Vérifie le nom, le capitaine, le gardien et les titulaires de ")+(tm.label||TYPES[b.type].teams[b.teams.indexOf(tm)]);
  }
  if(b.motm&&!b.teams.flatMap(players).includes(b.motm))return L("Change the player of the match first.","Change d’abord le joueur du match.");
  for(const e of b.events){const a=players(b.teams[e.t]);if(!a.includes(e.s)||e.a&&!a.includes(e.a))return L("Correct the goal log first.","Corrige les buts de ce joueur avant de le retirer.")}
  return "";
 }
 async function roles(v){
  const box=document.createElement("section");box.className="card j27";box.innerHTML='<h2>Logger</h2><p>'+L("Match logging only. Administrators already have access.","Saisie des matchs uniquement. Les administrateurs ont déjà accès.")+'</p><div></div>';v.append(box);
  const out=box.lastElementChild;
  async function show(op="roles",uid=null){
   try{
    const ids=await rpc(op,uid);
    out.innerHTML='<div class="jrow"><select aria-label="Logger">'+options(S.accts.filter(a=>!a.is_admin&&!ids.includes(a.id)).map(a=>[a.id,a.name]),"",L("Choose account","Choisir un compte"))+'</select>'+btn("grant",L("Assign","Attribuer"),"primary")+'</div>'+S.accts.filter(a=>ids.includes(a.id)).map(a=>'<div class="jline">'+esc(a.name)+btn("revoke:"+a.id,L("Remove","Retirer"))+'</div>').join("");
   }catch(e){out.textContent=e.message}
  }
  out.onclick=e=>{const a=e.target.closest("[data-jdo]")?.dataset.jdo;if(!a)return;const [op,id]=a.split(":"),uid=id||out.querySelector("select").value;if(uid)show(op,uid)};
  await show();
 }
 function teamPanel(tm,i){
  const other=form.teams[1-i],taken=new Set(other.roster.map(p=>nk(p.n))),mine=new Set(tm.roster.map(p=>nk(p.n)));
  const choices=pool().filter(n=>!taken.has(nk(n)));
  if(untracked(form,i)&&(room||!enterOpponents))return '<section class="card jteam" style="--side:'+safeColor(tm.color)+'"><h3>'+esc(tm.label)+'</h3><p>'+L("Goals only. No players, captain or goalkeeper required. If they score, use + Goal.","Buts uniquement. Aucun joueur, capitaine ou gardien requis. Si cette équipe marque, touche + But.")+'</p>'+(room?"":btn("identify",L("Enter players","Saisir les joueurs")))+'</section>';
  return '<section class="card jteam" style="--side:'+safeColor(tm.color)+'"><div class="jrow">'+input("label:"+i,"text",tm.label,L("Team","Équipe")+' '+(i?"B":"A"),'maxlength="48"')+input("color:"+i,"color",tm.color,L("Colour","Couleur"))+'</div>'+
  (form.type==="vs"&&i===1&&!tm.roster.length?btn("anonymous",L("Goals only","Buts uniquement"),"full"):"")+
  (archivedSide(form,tm)?"":pick("captain:"+i,includeUnknown(choices),tm.captain,L("Captain","Capitaine"),L("Select captain","Choisir le capitaine")))+
  pick("keeper:"+i,includeUnknown(choices),tm.keeper,L("Goalkeeper","Gardien"),L("Select keeper","Choisir le gardien"))+
  '<div class="jline"><strong>'+L("Squad","Effectif")+' · '+tm.roster.length+'</strong><span>'+players(tm).length+' '+L("played","en jeu")+'</span></div>'+
  tm.roster.map((p,j)=>'<div class="jline jroster">'+portrait(p.n)+'<span>'+esc(p.n)+(p.status==="sub"&&p.entry!=null?' · '+elapsed(p.entry):'')+(!isNA(p.n)&&p.n===tm.captain?' · C':'')+(!isNA(p.n)&&p.n===tm.keeper?' · '+L("GK","G"):'')+'</span><select aria-label="'+esc(p.n)+'" data-jfield="status:'+i+':'+j+'">'+options(Object.entries(statuses).filter(([k])=>!isNA(p.n)||k!=="bench").map(([k,v])=>[k,L(...v)]),p.status)+'</select>'+btn("drop:"+i+":"+j,"×")+'</div>').join("")+
  pick("add:"+i,[...(mine.has("n/a")?[]:[unknown()]),...choices.filter(n=>!mine.has(nk(n)))],"",L("Add player","Ajouter un joueur"),L("Select a player…","Choisir un joueur…"))+
  btn("new:"+i,L("+ New name","+ Nouveau nom"))+'</section>';
 }
 const goals=(b,i)=>b.events.filter(e=>(e.og?1-e.t:e.t)===i).length;
 const normal=(b,i)=>b.events.filter(e=>!e.og&&e.t===i).length;
 const minute=()=>Math.min(300,Math.max(0,Math.floor((Date.now()+offset-Date.parse(room.started))/60000)+1));
 function scoring(){
  return '<div class="jsides jplay">'+form.teams.map((tm,i)=>{
   const other=form.teams[1-i],stops=other.shots-normal(form,1-i),rate=pct(stops,other.shots);
   return '<section class="card jteam" style="--side:'+safeColor(tm.color)+'"><h3>'+esc(tm.label)+'</h3>'+
   btn("goal:"+i,L("+ Goal","+ But"),"primary full")+(untracked(form,i)?"":btn("arrival:"+i,L("+ Add player","+ Entrée"),"full"))+'<div class="jrow jshots">'+btn("minus:"+i,"−")+input("shots:"+i,"number",tm.shots,L("Shots on target","Tirs cadrés"),'min="0" max="999" inputmode="numeric"')+btn("plus:"+i,"+")+'</div><p>'+esc(tm.keeper||tm.label)+' · '+stops+' '+(stops===1?L("save","arrêt"):L("saves","arrêts"))+' · '+(rate==null?"—":rate+"%")+'</p></section>';
  }).join("")+'</div><p class="hint">'+L("Goals add a shot automatically, except own goals. Use + for saved shots. One keeper per team for the entire match.","Un but ajoute un tir cadré, sauf un CSC. Utilise + pour un tir arrêté. Un gardien par équipe pour tout le match.")+'</p>'+
  '<section class="card"><h2>'+L("Goals","Buts")+'</h2>'+form.events.map((e,j)=>'<div class="jline"><b>'+(e.sec!=null?elapsed(e.sec):'—')+'</b><span>'+esc(e.s)+(e.og?' · '+t("og"):'')+(e.kind?' · '+kind(e.kind):'')+(e.sec!=null?' · '+exact(Date.parse(room.started)+1000*e.sec):'')+(e.a?'<br>'+L("Assist","Passe")+' · '+esc(e.a):'')+'</span>'+btn("correct:"+j,L("Edit","Modifier"))+btn("delete:"+j,"×")+'</div>').reverse().join("")+'</section>';
 }
 function awardControl(){
  if(form.friendly)return "";
  const groups=form.teams.map(tm=>{
   const active=players(tm).filter(n=>!isNA(n));
   if(!active.length)return "";
   return '<optgroup label="'+esc(tm.label)+'">'+options(active.map(n=>[n,fullName(n)+(fullName(n)===n?"":" · "+n)]),form.motm)+'</optgroup>';
  }).join("");
  return '<label class="award-select">'+L("Player of the match","Joueur du match")+'<select data-jfield="motm"><option value="">'+L("No award","Sans attribution")+'</option>'+groups+'</select></label>';
 }
 let pendingReview=false;
 function stageReview(e){
  const key=e.target.dataset?.jfield;
  if(!room||panel!=="review"||!["motm","notes"].includes(key)||busy)return;
  form={...form,[key]:e.target.value};
  pendingReview=true;
  const status=$("review-status");
  if(status)status.textContent=L("Unsaved changes","Modifications non enregistrées");
 }
 async function flushReview(){
  if(!pendingReview)return true;
  const b=clone(form);
  if(practice){pendingReview=false;return save(b)}
  const status=$("review-status");
  if(status)status.textContent=L("Saving…","Enregistrement…");
  if(!await save(b))return false;
  pendingReview=false;
  if($("review-status"))$("review-status").textContent=L("Draft saved","Brouillon enregistré");
  return true;
 }
 function review(){
  return '<section class="card"><h2>'+L("Match review","Bilan du match")+'</h2>'+form.teams.map((tm,i)=>'<p><b>'+esc(tm.label)+'</b> · '+(untracked(form,i)?L("Goals only","Buts uniquement"):players(tm).length+' '+L("players","joueurs"))+' · '+tm.shots+' '+L("shots on target","tirs cadrés")+'</p>').join("")+
   awardControl()+
   '<label>'+L("Match notes","Notes du match")+'<textarea maxlength="3000" data-jfield="notes">'+esc(form.notes)+'</textarea></label>'+
   '<div id="review-status" role="status">'+(pendingReview?L("Unsaved changes","Modifications non enregistrées"):"")+'</div>'+
   btn("save-review",L("Save draft","Enregistrer le brouillon"),"full")+
   (room.live&&!form.ended?"":btn("finish",practice?L("Finish practice","Terminer la simulation"):room.editing?L("Save corrections","Enregistrer les corrections"):L("Publish final score","Publier le résultat"),"primary full"))+'</section>';
 }
 function goalDialog(i,index=-1){
  const time=room.live&&!form.ended?seconds():null;
  const e=form.events[index]||{sec:time,m:time==null?"":Math.floor(time/60)+1,s:"",a:"",og:0,kind:""};
  const d=document.createElement("dialog");d.className="j27 jdialog";dialog=d;
  d.innerHTML='<form><h2>'+esc(form.teams[i].label)+'</h2>'+input("m","number",e.m??"",L("Minute","Minute"),'min="0" max="1440"')+
   pick("s",includeUnknown(players(form.teams[i])),e.s||(untracked(form,i)?"N/A":""),L("Scorer","Buteur"),L("Choose…","Choisir…"))+
   pick("a",includeUnknown(players(form.teams[i])),e.a,L("Assist","Passe décisive"),L("Unassisted","Sans passe"))+
   pick("kind",Object.keys(kinds).map(k=>[k,kind(k)]),e.kind||"",L("Goal type · optional","Type de but · facultatif"),L("Not recorded","Non noté"))+
   '<label><input type="checkbox" '+(e.og?'checked':'')+'> '+L("Own goal by this team","But contre son camp de cette équipe")+'</label><p role="alert"></p><div class="jrow">'+btn("cancel",L("Cancel","Annuler"))+'<button class="jbtn primary">'+L("Save goal","Valider le but")+'</button></div></form>';
  document.body.append(d);const f=d.firstElementChild,field=k=>d.querySelector('[data-jfield="'+k+'"]'),og=f.querySelector('[type=checkbox]');
  const update=()=>{field("a").disabled=og.checked;if(og.checked||field("s").value===field("a").value)field("a").value="";field("a")._jp?.();for(const o of field("a").options)o.disabled=!!o.value&&o.value===field("s").value};
  f.onchange=update;update();field("s").required=true;
  d.querySelector('[data-jdo]').onclick=()=>d.close();d.onclose=()=>{dialog=null;d.remove()};
  f.onsubmit=async event=>{
   event.preventDefault();if(busy)return;
   const v=k=>field(k).value,goal={t:i,s:v("s"),a:v("a"),kind:v("kind"),og:+og.checked,m:v("m")===""?null:Number(v("m"))};
   if(goal.a===goal.s)return;
   if(goal.m!=null){
    goal.sec=goal.m===e.m&&e.sec!=null?e.sec:Math.max(0,goal.m-1)*60;
    if(goal.sec>(form.duration??seconds())||form.teams[i].roster.some(p=>[goal.s,goal.a].includes(p.n)&&p.entry!=null&&goal.sec<p.entry&&!((Math.floor(goal.sec/60)===Math.floor(p.entry/60))&&goal.sec%60===0))){d.querySelector("p").textContent=L("Check the match and player entry times.","Vérifie la durée du match et l’heure d’entrée du joueur.");return}
   }
   const b=clone(form);
   if([goal.s,goal.a].includes("N/A")&&!b.teams[i].roster.some(p=>isNA(p.n)))b.teams[i].roster.push({n:"N/A",status:"start",entry:null});
   if(index<0)b.events.push(goal);else b.events[index]=goal;
   b.teams[i].shots+=normal(b,i)-normal(form,i);
   if(await save(b))d.close();else d.querySelector('[role=alert]').textContent=L("Not saved. Check the latest score and try again.","Non enregistré. Vérifie le dernier score et réessaie.");
  };enhance(d);d.showModal();
 }
 const seconds=()=>Math.max(0,Math.floor((Date.now()+offset-Date.parse(room.started))/1000));
 const elapsed=n=>n==null?"—":[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,"0")).join(":");
 const exact=x=>new Date(x).toLocaleTimeString("en-GB",{timeZone:"America/Toronto",hour12:false});
 const optional={dribbles:["Successful dribbles","Dribbles réussis"],tackles:["Successful tackles","Tacles réussis"],attempts:["Pass attempts","Passes tentées"],completed:["Completed passes","Passes réussies"]};
 function individual(){
  return '<p class="hint">'+L("Check each position. Leave untracked stats blank. Zero means a stat was tracked.","Vérifie le poste de chacun pour ce match. Laisse les statistiques inconnues vides. Zéro signifie que la statistique a été suivie.")+'</p><div class="jsides">'+form.teams.map((tm,i)=>'<section class="card jteam" style="--side:'+safeColor(tm.color)+'"><h3>'+esc(tm.label)+'</h3>'+tm.roster.map((p,j)=>p.status==='bench'||untracked(form,i)?'':'<div class="jline">'+portrait(p.n)+'<span>'+esc(fullName(p.n))+' · '+esc(!isNA(p.n)&&p.n===tm.keeper?"GK":(p.position??defaultRole(p.n))||"—")+'<small>'+L("Dribbles / Tackles / Passes","Dribbles / Tacles / Passes")+'</small><b>'+(p.dribbles??"—")+' / '+(p.tackles??"—")+' / '+(p.attempts?pct(p.completed,p.attempts)+"%":"—")+'</b></span>'+btn("player:"+i+":"+j,L("Enter","Saisir"))+'</div>').join("")+'</section>').join("")+'</div>';
 }
 function arrival(i){
  const tm=form.teams[i],d=document.createElement("dialog");dialog=d;d.className="j27 jdialog";
  const taken=new Set([...players(tm),...form.teams[1-i].roster.map(p=>p.n)].map(nk));
  const bench=tm.roster.filter(p=>p.status==="bench").map(p=>p.n);
  const choices=pool().filter(n=>!taken.has(nk(n))&&!bench.includes(n));
  const at=room.live&&!form.ended?seconds():null;
  d.innerHTML='<form><h2>'+esc(tm.label)+'</h2><p>'+L("Add a substitute or a late arrival.","Faire entrer un remplaçant ou un joueur arrivé en retard.")+'</p>'+
   pick("enter",[...(tm.roster.some(p=>isNA(p.n))?[]:[unknown()]),...bench.map(n=>[n,n+" · "+L("Bench","Banc")]),...choices,["__new",L("+ New name","+ Nouveau nom")]],"",t("player"),L("Choose…","Choisir…"))+
   '<div hidden>'+input("newName","text","",L("Name","Nom"),'maxlength="64" placeholder="A. Smith"')+'</div>'+
   input("entryMinute","number",at==null?"":Math.floor(at/60)+1,L("Minute of entry","Minute d’entrée"),'min="1" max="1440"')+
   '<p role="alert"></p><div class="jrow">'+btn("cancel",L("Cancel","Annuler"))+'<button class="jbtn primary">'+L("Add to match","Faire entrer")+'</button></div></form>';
  document.body.append(d);
  const f=d.firstElementChild,sel=f.querySelector("select"),name=f.querySelector('[data-jfield="newName"]'),when=f.querySelector('[data-jfield="entryMinute"]'),notice=f.querySelector('[role=alert]');
  sel.required=true;sel.onchange=()=>{name.closest("div").hidden=sel.value!=="__new";name.required=sel.value==="__new"};
  d.querySelector("[data-jdo]").onclick=()=>d.close();d.onclose=()=>{dialog=null;d.remove()};
  f.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   const n=sel.value==="__new"?name.value.trim().replace(/\s+/g," "):sel.value;
   if(sel.value==="__new"&&(!NAME_RE.test(n)||pool().some(x=>nk(x)===nk(n)))){notice.textContent=L("Select an existing player or enter a new name like A. Smith.","Choisis un joueur existant ou entre un nouveau nom comme A. Smith.");return}
   const entry=when.value===""?null:at!=null&&+when.value===Math.floor(at/60)+1?at:(+when.value-1)*60;
   if(entry!=null&&entry>(form.duration??seconds())){notice.textContent=L("Check the entry minute.","Vérifie la minute d’entrée.");return}
   const b=clone(form),roster=b.teams[i].roster,found=roster.find(p=>p.n===n);
   if(found)Object.assign(found,{status:"sub",entry});else roster.push({n,status:"sub",entry});
   if(await save(b)){d.close();msg(n+" · "+tm.label+(entry!=null?" · "+elapsed(entry):""))}
   else if(d.open)notice.textContent=L("Save failed. Retry.","Échec. Réessaie.");
  };enhance(d);d.showModal();
 }
 function statDialog(i,j){
  const d=document.createElement("dialog");dialog=d;d.className="j27 jdialog";
  const p=form.teams[i].roster[j];
  const outfield=p.n!==form.teams[i].keeper&&!isNA(p.n);
  const position=outfield?pick("position",Object.keys(POS).filter(k=>k!=="GK").map(k=>[k,k+(defensive(k)?L(" · Defence"," · Défense"):"")]),p.position??defaultRole(p.n),L("Position this match","Poste pour ce match"),L("Not recorded","Non noté")):"";
  d.innerHTML='<form><h2>'+esc(p.n)+'</h2>'+position+Object.keys(optional).map(k=>'<div class="jrow">'+btn("less:"+k,"−")+input(k,"number",p[k]??"",L(...optional[k]),'min="0" max="9999" inputmode="numeric" placeholder="—"')+btn("more:"+k,"+")+'</div>').join("")+'<p role="status"></p><div class="jrow">'+btn("cancel",L("Cancel","Annuler"))+'<button class="jbtn primary">'+L("Save stats","Enregistrer les stats")+'</button></div></form>';
  document.body.append(d);const f=d.firstElementChild,get=k=>f.querySelector('[data-jfield="'+k+'"]');
  function preview(){
   const a=get("attempts").value,c=get("completed").value,bad=(a==="")!==(c==="")||+c>+a;
   f.querySelector("p").textContent=bad?L("Check both pass counts.","Vérifie les deux nombres de passes."):L("Accuracy","Précision")+' · '+(+a?pct(+c,+a)+'%':'—');
   f.querySelector(".primary").disabled=bad;
  }
  f.oninput=preview;f.onclick=e=>{const act=e.target.closest("[data-jdo]")?.dataset.jdo;if(!act)return;if(act==="cancel")return d.close();const [op,k]=act.split(":"),el=get(k);el.value=Math.max(0,Number(el.value)+(op==="less"?-1:1));preview()};
  d.onclose=()=>{dialog=null;d.remove()};
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;const b=clone(form),row=b.teams[i].roster[j];if(outfield)row.position=get("position").value;for(const k in optional){const x=get(k).value;if(x==="")delete row[k];else row[k]=+x}if(await save(b))d.close();else if(d.open)f.querySelector("p").textContent=L("Save failed. Retry.","Échec. Réessaie.")};preview();d.showModal();
 }
 function draw(){
  const box=$("desk27");if(!box)return;
  const b=form,live=room?.live&&!b.ended;
  let html=practice?'<p class="jalert">'+L("Practice · Only on this device. Nothing will be published.","Simulation · Sur cet appareil seulement. Aucun résultat ne sera publié.")+'</p>':"";
  if(!room){
   html+='<div class="jrow">'+btn("live",L("Live","En direct"),mode==="live"?"chosen":"")+btn("manual",L("After the match","Après le match"),mode==="manual"?"chosen":"")+(isAdmin&&!practice?btn("archive",L("2026 archive","Archives 2026")):"")+'</div>'+
   '<section class="card"><div class="jrow">'+pick("type",Object.keys(TYPES).map(k=>[k,tyl(k)]),b.type,L("Format","Format"))+pick("friendly",[["0",L("Competitive","Compétition")],["1",L("Friendly","Amical")]],b.friendly?"1":"0",L("Category","Catégorie"))+'</div>'+
   (mode==="manual"?'<div class="jrow jdates">'+input("date","date",b.date,L("Date","Date"),'min="2026-01-01"')+input("time","time",b.time,L("Kickoff","Début"))+input("minutes","number",b.duration?b.duration/60:"",L("Duration (min)","Durée (min)"),'min="1" max="300"')+'</div>':'<p class="hint">'+L("Kickoff saves the date and time in Laval. Other loggers can then join the sheet.","Le coup d’envoi enregistre la date et l’heure de Laval. Les autres loggers pourront alors rejoindre la feuille.")+'</p>')+'</section>';
  }else{
   html+='<div class="jscore"><strong>'+esc(b.teams[0].label)+'</strong><div><small>'+date(room.started)+' · '+exact(room.started)+'</small><b>'+goals(b,0)+' – '+goals(b,1)+'</b><span id="jclock">'+elapsed(live?seconds():b.duration)+'</span></div><strong>'+esc(b.teams[1].label)+'</strong></div>'+
    '<div class="jrow jtabs">'+[["score",L("Score","Score")],["team",L("Squads","Effectifs")],["player",L("Positions & stats","Postes et stats")],["review",L("Finish","Bilan")]].map(([k,x])=>btn("panel:"+k,x,k===panel?"chosen":"")).join("")+'</div>';
   if(room.editing)html+='<p class="jalert">'+L("Editing a published match","Correction d’un match publié")+"</p>";if(!practice)html+='<small id="jrev">'+L("Shared sheet","Feuille partagée")+' · '+esc(room.by||"JFL")+' · v'+room.rev+'</small>';
   if(panel==="score")html+=scoring();
   if(panel==="player")html+=individual();
   if(panel==="review")html+=review();
  }
  if(!room||panel==="team")html+='<div class="jsides">'+b.teams.map(teamPanel).join("")+'</div>';
  if(practice&&!room)html+=btn("leave",L("Exit practice","Quitter la simulation"));if(!room)html+=btn("begin",mode==="live"?L("Kick off","Donner le coup d’envoi"):L("Enter match","Saisir le match"),"primary full");
  else if(live)html+=btn("stop",L("Full time · stop clock","Fin du match · arrêter le chrono"),"full");
  if(room)html+='<div class="jrow">'+btn("leave",L("Leave sheet","Quitter la feuille"))+(!practice&&(room.owner||isAdmin)?btn("discard",L("Discard draft","Abandonner le brouillon"),"danger"):"")+'</div>';
  box.innerHTML=html;enhance(box);
 }
 function adopt(x){
  pendingReview=false;room=x;form=x.body;offset=Date.parse(x.now)-Date.now();draw();
 }
 async function send(op,b=null,id=null){
  if(busy)return false;
  busy=true;const box=$("desk27");if(box)box.inert=true;
  try{
   const result=await rpc(op,id||room?.id,room?.rev,b);
   if(!box?.isConnected)return false;
   if(result.closed||result.game){pendingReview=false;if(result.game&&allowed()&&!isAdmin)editable.add(String(result.game));room=null;form=null;dialog?.close();await loadAll();tab=result.game?"games":"add";rememberView();render();return true}
   if(result.conflict){
    dialog?.close();const latest=await rpc("read",room.id);
    if(latest.closed){pendingReview=false;room=null;form=null;render()}else{
     const keep=pendingReview?["motm","notes"].filter(k=>form[k]!==room.body[k]).map(k=>[k,form[k]]):[];
     adopt(latest);
     if(keep.length){form={...form,...Object.fromEntries(keep)};pendingReview=true;draw()}
    }
    msg(L("Someone updated this sheet. Your change was not applied. Check and retry.","Feuille mise à jour par un autre logger. Ton action n’a pas été enregistrée. Vérifie et réessaie."));return false
   }
   if(["manual","start","edit"].includes(op))panel="score";
   if(op==="stop")panel="review";
   adopt(result);msg("");if($("jrooms"))$("jrooms").hidden=true;return true;
  }catch(e){draw();msg(e.message);return false}
  finally{busy=false;if(box)box.inert=false}
 }
 async function save(b){
  if(busy)return false;
  if(room){clearUnusedOpponent(b);const problem=check(b);if(problem){draw();msg(problem);return false}}
  if(!room||practice){form=b;if(room)room.body=b;draw();msg("");return true}
  snapshotPositions(b);return send("save",b);
 }
 async function action(e){
  const el=e.target.closest("[data-jdo]");if(!el||busy)return;
  const [a,x,y]=el.dataset.jdo.split(":"),i=Number(x),j=Number(y);
  const b=clone(form),tm=b.teams[i];
  if(a==="save-review"){
   if(!pendingReview){$("review-status").textContent=L("Draft up to date","Brouillon à jour");return}
   return flushReview();
  }
  if(["panel","stop","leave"].includes(a)&&pendingReview&&!await flushReview())return;
  if(a==="identify"||a==="anonymous"){
   const side=b.teams[1];
   if(room)return;
   enterOpponents=a==="identify";
   side.roster=[];
   side.captain=side.keeper="";
   return save(b);
  }
  if(a==="join"){panel="score";return send("read",null,x)}
  if(a==="archive"){legacy=true;form=null;render();return}
  if(a==="live"||a==="manual"){mode=a;draw();return}
  if(a==="panel"){panel=x;draw();$("desk27").scrollIntoView({block:"start"});return}
  if(a==="begin"){
   clearUnusedOpponent(b);snapshotPositions(b);
   const error=check(b);if(error)return msg(error);
   if(mode==="manual"){
    if(!b.date||b.date<"2026-01-01")return msg(L("Choose a date from January 1, 2026 onward.","Choisis une date à partir du 1er janvier 2026."));
    if(!b.time)return msg(L("Enter the kickoff time.","Indique l’heure de début."));
    if(!Number.isInteger(b.duration)||b.duration<60||b.duration>18000)return msg(L("Duration must be 1–300 minutes.","La durée doit être comprise entre 1 et 300 minutes."));
   }
   if(practice){const now=new Date().toISOString();offset=0;panel="score";adopt({started:now,live:mode==="live",now,body:b});return}
   if(mode==="live"&&date(Date.now())<"2027-01-01"&&!confirm(L("Start a real match dated today in Laval? Use practice for a test.","Commencer un vrai match daté d’aujourd’hui à Laval ? Pour un test, utilise la simulation.")))return;
   return send(mode==="live"?"start":"manual",b);
  }
  if(a==="leave"){const demo=practice;room=null;form=null;practice=false;if(demo)tab="home";render();return}
  if(a==="discard"){if(confirm(L("Discard this shared draft for everyone?","Abandonner ce brouillon partagé pour tous ?")))await send("discard");return}
  if(a==="stop"){
   if(!confirm(L("Stop the clock? You can still correct the sheet.","Arrêter le chrono ? La feuille restera modifiable.")))return;
   if(practice){b.duration=seconds();b.ended=new Date().toISOString();panel="review";return save(b)}return send("stop")
  }
  if(a==="finish"){
   if(room.live&&!b.ended)return msg(L("Stop the clock first.","Arrête le chrono avant de publier."));
   if(!practice&&!confirm(room.editing?L("Update this match and the standings?","Mettre à jour le match et le classement ?"):L("Publish this match to the standings?","Publier le résultat au classement ?")))return;
   if(practice){pendingReview=false;practice=false;room=null;form=null;tab="home";render();return}
   if(!await flushReview())return;
   if($("review-status"))$("review-status").textContent=L("Saving changes…","Enregistrement en cours…");
   return send("publish");
  }
  if(a==="new"){
   const n=prompt(L("Name (e.g. A. Smith)","Nom (ex. A. Smith)"))?.trim().replace(/\s+/g," ");
   if(!n)return;if(!NAME_RE.test(n)||n.length>64||pool().some(x=>nk(x)===nk(n)))return msg(t("pnewfmt"));
   tm.roster.push({n,status:room?"sub":"start",entry:room?.live&&!form.ended?seconds():null});
  }
  if(a==="drop"){const n=tm.roster[j].n;if(!isNA(n)&&(n===tm.captain||n===tm.keeper))return msg(L("Reassign the role first.","Réattribue son rôle avant de le retirer."));tm.roster.splice(j,1)}
  if(a==="arrival")return arrival(i);
  if(a==="player")return statDialog(i,j);
  if(a==="goal")return goalDialog(i);
  if(a==="correct")return goalDialog(b.events[i].t,i);
  if(a==="delete"){if(!confirm(L("Remove this goal?","Retirer ce but ?")))return;const [ev]=b.events.splice(i,1);if(!ev.og)b.teams[ev.t].shots--}

  if(a==="minus"||a==="plus")tm.shots=Math.min(999,Math.max(normal(b,i),tm.shots+(a==="plus"?1:-1)));
  await save(b);
 }
 async function change(e){
  const field=e.target.dataset.jfield;if(!field||busy)return;
  const [k,x,y]=field.split(":"),i=+x,b=clone(form),tm=b.teams[i],v=e.target.value;
  if(k==="motm"||k==="notes")return stageReview(e);
  if(k==="captain"||k==="keeper"||k==="add"){
   if(!v)return draw();
   if((k==="add"||!isNA(v))&&!tm.roster.some(p=>p.n===v))tm.roster.push({n:v,status:room?"sub":"start",entry:room?.live&&!form.ended?seconds():null});
   if(k!=="add")tm[k]=v;
  }else if(k==="status"){const p=tm.roster[+y];p.status=v;p.entry=v==="sub"&&room?.live&&!form.ended?seconds():null}
  else if(k==="shots"){
   if(!v||!Number.isInteger(+v)||+v<normal(b,i)||+v>999){draw();return msg(L("Shots must cover all non-own goals.","Les tirs doivent couvrir tous les buts hors CSC."))}
   tm.shots=+v;
  }else if(k==="type"){b.type=v;b.teams.forEach((t,i)=>{const id=TYPES[v].teams[i];t.label=tn(id);t.color=defaultColor(id,i)});
   const side=b.teams[1];
   enterOpponents=false;
   if(v!=="vs"&&untracked(form,1))side.roster=[];
  }
  else if(k==="friendly")b.friendly=v==="1";
  else if(k==="minutes")b.duration=+v*60;
  else if(tm)tm[k]=v;else b[k]=v;
  if(!room&&["label","date","time","minutes"].includes(k)){form=b;return}
  await save(b);
 }
 async function poll(box){
  if(pendingReview||busy||practice||!box.isConnected||document.hidden||chooser||dialog||box.contains(document.activeElement)&&document.activeElement.matches("input,select,textarea"))return;
  const id=room?.id,rev=room?.rev;
  try{
   const res=await rpc(id?"read":"list",id,rev);
   if(pendingReview||!box.isConnected||busy||dialog||id!==room?.id||rev!==room?.rev)return;
   if(!id){$("jrooms").innerHTML=res.length?'<h3>'+L("Resume or join","Reprendre ou rejoindre")+'</h3>'+res.map(x=>btn("join:"+x.id,(x.editing?L("Correction","Correction"):x.live?L("Live","Direct"):L("Draft","Brouillon"))+" · "+esc(x.labels.join(" · "))+" · "+date(x.started)+" "+clock(x.started))).join(""):"";return}
   if(res.closed){room=null;form=null;await loadAll();render();return}
   if(!chooser&&!res.unchanged&&!box.contains(document.activeElement?.closest("input,select,textarea")))adopt(res);
   if($("jrev"))$("jrev").textContent=L("Shared sheet","Feuille partagée")+" · "+(room.by||"JFL")+" · v"+room.rev;
  }catch{if($("jrev"))$("jrev").textContent=L("Reconnecting…","Reconnexion…")}
 }
 function mount(v,game){
  if(isAdmin&&(game&&!game.match_log||legacy&&!game)){
   legacy=false;bindGameEditor(v,game,()=>{S.edit=null;tab="games";render()});return;
  }
  if(!form){pendingReview=false;enterOpponents=false;form=newForm()}
  v.innerHTML='<div class="j27"><h1>'+L("Match desk","Feuille de match")+'</h1><div id="jrooms" '+(room||practice?'hidden':'')+'></div><div id="jnotice" role="alert"></div><div id="desk27"></div></div>';
  const box=$("desk27");v.onclick=action;v.onchange=change;v.oninput=stageReview;
  clearInterval(timer);let ticks=0,reading=false;
  timer=setInterval(async()=>{
   if(!box.isConnected){clearInterval(timer);return}
   if(room?.live&&!form?.ended&&$("jclock"))$("jclock").textContent=elapsed(seconds());
   if(++ticks%2===0&&!reading){reading=true;try{await poll(box)}finally{reading=false}}
  },1000);
  if(game&&S.edit){pendingReview=false;room=null;practice=false;S.edit=null;send("edit",null,game.id);return}
  draw();poll(box);
 }

 return {role,defensive,canEdit,refreshEdits,enhance,access,allowed,roles,mount,report,profile,events,promo,columns,metric,value,extra,add,kind,hint,elapsed,exact};
})();
