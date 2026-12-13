// State belongs to the open view, not the persistent career.
let fixturePage={};
const simDay=d=>new Date(d+"T12:00:00Z").getUTCDay();
const simLabel=(d,options)=>new Intl.DateTimeFormat(loc(),{...options,timeZone:"UTC"}).format(new Date(d+"T12:00:00Z"));
function simFormStrip(c,p,attributes){
  const l=phrase,sample=simulatedForms(c).get(p.id),games=sample?.rated||[];
  const report=careerPlayerFrom==="match-report"&&careerMatchArchive(c).find(r=>careerMatchKey(r)===careerSession);
  const entry=report&&report.box?.find(row=>row.id===p.id);
  return `${entry?`<div class="sim-selected"><div><small>${l("Match rating","Note du match")} · ${fd(report.date)}</small>
    <strong>${esc(report.names[0])} ${report.goals.join("–")} ${esc(report.names[1])}</strong></div>
    <span>${entry.min}′ · ${entry.g} ${l("G","B")} · ${entry.a} ${l("A","PD")}</span>${scoreTag(entry.rating)}</div>`:""}<section class="sim-form">
    <div><small>${l("League average","Moyenne en ligue")} · ${games.length}/5 ${l("recent games","derniers matchs")}</small>
    <strong>${sample?.mean?.toFixed(1)??"—"} <small>/ 10</small></strong></div>
    <div class="sim-trail">${games.map(({report,value},i)=>`<button data-career="report" data-value="${esc(careerMatchKey(report))}">
    ${scoreTag(value)}<span>${i?shortDate(report.date):l("Latest","Dernier")}</span></button>`).join("")||l("No league appearances yet","Aucune apparition en ligue")}</div>
    </section>${formKey(true)}<div class="sim-attributes">${attributes.map(([label,value])=>{
      const n=Number.isFinite(value)?Math.round(value):null;
      return `<div><span>${label}</span><b>${n??"—"}</b><meter min="0" max="100" value="${n||0}"></meter></div>`;
    }).join("")}</div>`;
}
function fixtureDays(c){
  const reports=c.matches.filter(r=>r.ids.includes("jfl"));
  const rows=c.fixtures.map((round,i)=>{
    const pair=round.find(x=>x.includes("jfl")),r=reports[i];
    return {i,r,date:r?.date||careerFixtureDate(c,i),home:pair[0]==="jfl",name:careerClub(c,pair.find(x=>x!=="jfl"))};
  });
  for(const r of c.friendlies){
    const home=r.ids[0]==="jfl";
    rows.push({r,date:r.date,home,name:r.names[home?1:0]});
  }
  return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
function monthJump(date,step){
  const d=new Date(date.slice(0,7)+"-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth()+step);
  return d.toISOString().slice(0,7);
}
function seasonCalendar(c){
  const l=phrase,all=fixtureDays(c),next=all.find(x=>!x.r);
  if(fixturePage.c!==c||fixturePage.start!==c.start||fixturePage.round!==c.round)
    fixturePage={c,start:c.start,round:c.round,month:(next?.date||c.date).slice(0,7)};
  const month=fixturePage.month,first=month+"-01",from=(simDay(first)+6)%7;
  const days=new Date(monthJump(month,1)+"-01T12:00:00Z");
  days.setUTCDate(0);
  const count=days.getUTCDate(),matches=all.filter(x=>x.date.startsWith(month));
  const head=simLabel(first,{month:"long",year:"numeric"});
  const badges=x=>{
    if(!x.r)return x===next?"next":"future";
    const diff=(x.r.goals[0]-x.r.goals[1])*(x.home?1:-1);
    return diff>0?"win":diff<0?"loss":"draw";
  };
  const game=(x,mini)=>{
    const v=x.r?x.r.goals.join("–"):x.home?l("H","D"):l("A","E");
    const text=x.r?l("Report","Fiche"):l("Preview","Aperçu");
    const venue=x.home?l("Home","Domicile"):l("Away","Extérieur");
    return `<button class="cal-event ${badges(x)}" data-career="${x.r?"report":"preview"}" data-value="${esc(x.r?careerMatchKey(x.r):String(x.i))}" aria-label="${esc([text,fd(x.date),x.name,venue,v].join(" · "))}">
      ${mini?`<b>${v}</b><span>${esc(x.name)}</span>`:`<time>${x.date.slice(8)}<small>${simLabel(x.date,{weekday:"short"})}</small></time>
      <span>${esc(x.name)}<small>${venue} · ${x.r?.friendly?l("Friendly","Amical"):l("Round ","Ronde ")+(x.i+1)}</small></span><b>${x.r?v:text} ›</b>`}</button>`;
  };
  const headings=Array.from({length:7},(_,i)=>`<strong>${simLabel(shiftDay("2026-01-05",i),{weekday:"short"})}</strong>`).join("");
  const grid=Array.from({length:Math.ceil((count+from)/7)*7},(_,i)=>{
    const n=i-from+1;
    if(n<1||n>count)return '<div class="cal-off"></div>';
    const d=month+"-"+String(n).padStart(2,"0");
    const games=matches.filter(x=>x.date===d);
    const sessions=!games.length&&d>c.date&&d<=c.end&&!c.ended?c.training.filter(s=>s.day===simDay(d)):[];
    return `<div class="cal-day ${d===c.date?"today":""}"><time>${n}</time>
      ${sessions.length?`<button class="cal-drill" data-switch="career" data-value="training" title="${esc(sessions.map(s=>s.time+" "+drillName(s.focus)).join(", "))}" aria-label="${l("Training","Entraînement")} · ${fd(d)}">●</button>`:""}
      ${games.map(x=>game(x,true)).join("")}</div>`;
  }).join("");
  const results=matches.filter(x=>x.r);
  return `<section class="card cal-panel">
    <header><div><small>${l("JFL FC · Schedule","JFL FC · Calendrier")}</small><h2>${head}</h2></div>
    <div><button data-calendar="-1" aria-label="${l("Previous month","Mois précédent")}" ${month<=c.start.slice(0,7)?"disabled":""}>‹</button>
    <button data-calendar="0">${next?l("Next match","Prochain match"):l("Today","Aujourd’hui")}</button>
    <button data-calendar="1" aria-label="${l("Next month","Mois suivant")}" ${month>=c.end.slice(0,7)?"disabled":""}>›</button></div></header>
    <div class="cal-layout"><div><div class="cal-grid">${headings}${grid}</div>
    <p class="hint">${l("H · Home   /   A · Away   /   ● Planned training","D · Domicile   /   E · Extérieur   /   ● Entraînement prévu")}</p></div>
    <section class="cal-agenda"><h3>${l("This month","Ce mois-ci")} · ${matches.length}</h3>
    ${results.length?`<div class="cal-record">${["win","draw","loss"].map((k,i)=>`<span>${results.filter(x=>badges(x)===k).length} ${l(["W","D","L"][i],["V","N","D"][i])}</span>`).join("")}</div>`:""}
    ${matches.map(x=>game(x,false)).join("")||`<p>${l("No matches this month.","Aucun match ce mois-ci.")}</p>`}
    <button class="btn ghost" data-switch="career" data-value="squad">${l("Edit lineup","Modifier le onze")} →</button></section></div></section>`;
}
function bindSeason(view,c){
  for(const b of view.querySelectorAll("[data-calendar]"))b.onclick=()=>{
    const step=Number(b.dataset.calendar);
    fixturePage.month=step?monthJump(fixturePage.month,step):(fixtureDays(c).find(x=>!x.r)?.date||c.date).slice(0,7);
    render();document.querySelector(`[data-calendar="${step}"]`)?.focus({preventScroll:true});
  };
  for(const b of view.querySelectorAll("[data-regimen]"))b.onclick=()=>{
    if(c.ended)return;
    const plan=plans()[b.dataset.regimen];
    if(!plan||!confirm(phrase("Replace the weekly schedule with ","Remplacer le planning de la semaine par ")+plan.label+" ?"))return;
    c.training=plan.sessions.map(([day,focus,length,intensity])=>({day,focus,length,intensity,time:"17:30",unit:"all"}));
    careerSave();render();
  };
}

function drillName(key){
  return phrase(careerFocus[key],{balanced:"Jeu réduit",technical:"Technique",finishing:"Finition",defending:"Défense",fitness:"Physique",recovery:"Récupération"}[key]);
}
function plans(){
  return {
    balanced:{label:phrase("Balanced","Équilibre"),sessions:[[2,"technical",75,1],[4,"balanced",60,1],[6,"recovery",45,1]]},
    push:{label:phrase("Development","Progression"),sessions:[[1,"fitness",60,1.25],[3,"finishing",70,1],[4,"defending",45,.75],[6,"recovery",60,1]]},
    rest:{label:phrase("Light week","Semaine légère"),sessions:[[1,"recovery",50,1],[3,"technical",45,.75],[6,"recovery",60,1]]}
  };
}
function practiceLoad(s){
  return s.focus==="recovery"?-5*s.length/60:(s.focus==="fitness"?8:5)*s.length/75*(s.intensity||1);
}
function practiceTargets(p,s){
  return !s.unit||s.unit==="all"||POS[p.pos]===s.unit;
}
function practiceTime(s){const [h,m]=s.time.split(":").map(Number);return h*60+m}
function planSession(c,d){
  const index=Number(d.index),s={day:Number(d.day),time:d.time,length:Number(d.length),focus:d.focus,unit:d.unit||"all",intensity:d.focus==="recovery"?1:Number(d.intensity||1)};
  if(!Number.isInteger(index)||index< -1||index>=c.training.length||index<0&&c.training.length>=5||
     !Number.isInteger(s.day)||s.day<0||s.day>6||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time)||
     !Number.isInteger(s.length)||s.length<30||s.length>120||practiceTime(s)+s.length>1440||
     ![.75,1,1.25].includes(s.intensity)||!Object.hasOwn(careerFocus,s.focus)||!["all","att","mid","def","gk"].includes(s.unit))
    throw Error(phrase("Check session settings.","Vérifie les paramètres de la séance."));
  if(c.training.some((r,i)=>i!==index&&r.day===s.day&&practiceTime(r)<practiceTime(s)+s.length&&practiceTime(s)<practiceTime(r)+r.length))
    throw Error(phrase("This overlaps another session.","Cette séance chevauche un autre entraînement."));
  if(index<0)c.training.push(s);else c.training[index]=s;
  c.training.sort((a,b)=>(a.day||7)-(b.day||7)||practiceTime(a)-practiceTime(b));
}
function trainingWeek(c){
  const l=phrase,items=c.training,minutes=items.reduce((sum,s)=>sum+s.length,0);
  const low=c.players.filter(p=>p.fitness<60&&!p.injury).length;
  const days=[1,2,3,4,5,6,0].map(day=>{
    const name=simLabel(shiftDay("2026-01-04",day),{weekday:"short"});
    return `<div><b>${name}</b>${items.map((s,i)=>s.day===day?`<button class="drill-${s.focus}" data-career="practice-map" data-value="${i}">
     <time>${esc(s.time)} · ${s.length} min</time><strong>${drillName(s.focus)}</strong>
     <small>${s.unit&&s.unit!=="all"?t("g_"+s.unit):l("All","Tous")} · ${s.focus==="recovery"?l("Rest","Repos"):Math.round(100*(s.intensity||1))+"%"}</small></button>`:"").join("")}
     ${!items.some(s=>s.day===day)?`<button class="rest-day" data-career="practice-map" data-value="-1" data-weekday="${day}" ${items.length>=5?"disabled":""}>${l("Rest","Repos")} +</button>`:""}</div>`;
  }).join("");
  return `<section class="card sim-week"><header><div><small>${items.length}/5 · ${minutes} min · ${low} ${l("below 60% fitness","sous 60 % de condition")}</small>
  <h2>${l("Weekly training","Entraînement hebdomadaire")}</h2></div>
  ${careerAction("practice-map",l("+ Add session","+ Séance"),items.length>=5,-1)}</header>
  <div class="sim-plans"><span>${l("Weekly plans","Programmes")}</span>${Object.entries(plans()).map(([id,plan])=>`<button data-regimen="${id}" ${c.ended?"disabled":""}>${plan.label}</button>`).join("")}</div>
  <div class="sim-week-grid">${days}</div>
  <p class="hint">${l("Select a session to edit. On match days the team rests. Before a match, intensity is halved.","Touche une séance pour la modifier. L’équipe se repose les jours de match. La veille, l’intensité est réduite de moitié.")}</p></section>`;
}
function careerPractice(c,index,day){
  if(c.ended)return;
  const l=phrase,old=c.training[index];
  if(index>=0&&!old||index<0&&c.training.length>=5)return;
  const s=old||{day:day==null?2:Number(day),time:"17:30",length:75,focus:"balanced"};
  const select=(name,label,values,value)=>careerLabel(label,careerChoose(name,values,value));
  const dialog=careerModal(old?l("Edit training","Modifier la séance"):l("New session","Nouvelle séance"),`<form>
   <input type="hidden" name="index" value="${index}"><div class="sim-drills">${Object.keys(careerFocus).map(k=>`<label><input type="radio" name="focus" value="${k}" ${k===s.focus?"checked":""}><span>${drillName(k)}</span></label>`).join("")}</div>
   <div class="sim-editor">
   ${select("day",l("Day","Jour"),[1,2,3,4,5,6,0].map(i=>[i,simLabel(shiftDay("2026-01-04",i),{weekday:"long"})]),s.day)}
   ${field(l("Start","Heure"),"time",'type="time" required value="'+esc(s.time)+'"')}
   ${field("Minutes","length",'type="number" required min="30" max="120" step="5" value="'+s.length+'"')}
   ${select("unit",l("Players","Joueurs"),[["all",l("Entire squad","Tout l’effectif")],...["att","mid","def","gk"].map(k=>[k,t("g_"+k)])],s.unit||"all")}
   ${select("intensity",l("Intensity","Intensité"),[[.75,l("Light","Légère")],[1,l("Normal","Normale")],[1.25,l("High","Élevée")]],s.intensity||1)}
   </div><p class="sim-impact" aria-live="polite"></p><p role="alert"></p>
   <div class="manager-actions"><button class="btn">${t("save")}</button>${old?`<button class="btn ghost" type="button" data-remove>${l("Remove","Retirer")}</button>`:""}</div></form>`);
  dialog.classList.add("sim-training");
  const form=dialog.querySelector("form"),read=()=>Object.fromEntries(new FormData(form));
  const draw=()=>{
    const d=read(),load=practiceLoad(d),count=c.players.filter(p=>practiceTargets(p,d)).length;
    form.elements.intensity.disabled=d.focus==="recovery";
    const clash=+d.day>0&&+d.day<6&&d.time<"16:00";
    const effect={balanced:l("Mixed skills","Attributs variés"),technical:l("Ball control","Contrôle du ballon"),finishing:l("Attack","Attaque"),defending:l("Defence","Défense"),fitness:l("Physical","Physique"),recovery:l("Fitness and morale","Condition et moral")};
    form.querySelector(".sim-impact").textContent=effect[d.focus]+" · "+count+" "+l("players","joueurs")+" · "+l("Fitness","Condition")+" "+(load<0?"+":"−")+Math.abs(load).toFixed(1)+l(" per session"," par séance")+(clash?l(" · School conflict"," · Conflit avec les cours"):"");
  };
  draw();form.oninput=draw;
  const done=()=>{careerSave();dialog.close();render()};
  form.onsubmit=e=>{e.preventDefault();try{careerSubmit("practice",read());done()}catch(err){form.querySelector("[role=alert]").textContent=err.message}};
  const remove=form.querySelector("[data-remove]");
  if(remove)remove.onclick=()=>{careerRouteAction("remove-practice",index);done()};
}

function seasonOffers(c){
  const l=phrase;
  return {
    fundraiser:{name:l("Community fundraiser","Collecte de quartier"),cash:Math.round((450+c.rep*9)*careerDifficulty(c).funding),fitness:-5,rep:1},
    clinic:{name:l("Specialist clinic","Atelier technique"),cash:-650,sharpness:9,cohesion:8},
    film:{name:l("Video analysis night","Soirée d’analyse vidéo"),sharpness:6,morale:-2,cohesion:3},
    sponsor:{name:l("Local sponsor shoot","Tournage pour un commanditaire"),cash:380,rep:2,sharpness:-4},
    physio:{name:l("Extra recovery session","Séance de récupération spéciale"),cash:-320,fitness:9,injury:-3},
    derby:{name:l("Open training for fans","Entraînement ouvert aux supporters"),rep:3,fitness:-4,morale:4},
    dinner:{name:l("Team dinner","Souper d’équipe"),cash:-220,cohesion:6,morale:5},
    break:{name:l("Weekend off","Fin de semaine de congé"),fitness:8,morale:4,sharpness:-6},
    camp:{name:l("Intensive mini-camp","Mini-camp intensif"),fitness:-8,sharpness:10,cohesion:4},
    mentor:{name:l("Coach the juniors","Encadrer les plus jeunes"),fitness:-3,rep:2,cohesion:3}
  };
}
function offerDetails(c){
  const l=phrase,offer=seasonOffers(c)[c.boardEvent.kind];
  const labels={fitness:l("Fitness","Condition"),sharpness:l("Sharpness","Vivacité"),morale:l("Morale","Moral"),rep:l("Reputation","Réputation"),cohesion:l("Cohesion","Cohésion"),injury:l("Injury days","Jours de blessure")};
  const changes=Object.entries(offer).filter(([key])=>key!=="name").map(([key,n])=>key==="cash"?careerMoney(n):labels[key]+" "+(n>0?"+":"")+n);
  return {...offer,summary:changes.join(" · "),blocked:c.balance+(offer.cash||0)<0};
}
function careerBoardEvent(c){
  if(c.ended||c.boardEvent||c.round<2||c.round>=c.fixtures.length)return;
  if(c.offerSeason!==c.start){c.offerSeason=c.start;c.offerHistory=[];c.lastOffer=0}
  const gap=c.round-c.lastOffer;
  if(gap<2||(gap<4&&careerDice(c)>.48))return;
  const pool=Object.entries(seasonOffers(c)).filter(([id,offer])=>!c.offerHistory.includes(id)&&c.balance+(offer.cash||0)>=0);
  if(!pool.length)return;
  const [kind,event]=pool[careerInt(c,0,pool.length-1)];
  c.lastOffer=c.round;c.offerHistory.push(kind);
  c.boardEvent={kind,date:c.date};
  careerLog(c,event.name+" · "+offerDetails(c).summary,phrase("Decision","Décision"));
}
function careerBoardDecision(c,accept){
  if(!c.boardEvent)return;
  const offer=offerDetails(c);
  if(accept&&offer.blocked)throw Error(phrase("Insufficient funds.","Solde insuffisant."));
  c.boardEvent=null;
  if(accept){
    if(offer.cash)careerLedger(c,offer.cash,offer.name);
    c.rep=careerBound(c.rep+(offer.rep||0),0,100);
    c.cohesion=careerBound((c.cohesion||0)+(offer.cohesion||0),0,50);
    for(const p of c.players){
      if(offer.injury)p.injury=Math.max(0,p.injury+offer.injury);
      for(const key of ["fitness","morale","sharpness"])if(offer[key])
        p[key]=careerBound(p[key]+offer[key],key==="fitness"?20:key==="morale"?15:0,100);
    }
  }
  careerLog(c,offer.name+" · "+(accept?offer.summary:phrase("Declined","Refusé")),phrase("Decision","Décision"));
}
function offerCard(c){
  const o=offerDetails(c);
  return `<section class="card sim-offer"><small>${phrase("Club decision","Décision du club")}</small><h2>${o.name}</h2>
    <p>${esc(o.summary)}</p><div class="manager-actions">${careerAction("event-yes",phrase("Accept","Accepter"),o.blocked)}${careerAction("event-no",phrase("Pass","Refuser"))}</div></section>`;
}

function seasonPreview(c,pair){
  const l=phrase,table=careerStandings(c),date=careerFixtureDate(c);
  const ready=c.players.filter(p=>careerAvailable(p,c)).length;
  const team=id=>{
    const name=careerClub(c,id),rank=table.findIndex(t=>t.id===id)+1;
    const initials=name.split(/[ -]/).map(w=>w[0]).join("").slice(0,3);
    const badge=id==="jfl"?'<img src="/assets/jfl.webp" alt="">':`<span class="sim-shield">${esc(initials)}</span>`;
    return `<div class="sim-side">${badge}<strong>${esc(name)}</strong>
      <small>${c.table[id]?.gp?"#"+rank+" · "+c.table[id].pts+" pts":l("Season opener","Début de saison")}</small>
      ${careerFormGuide(c,id,c.round)}</div>`;
  };
  return `<section class="sim-next">
    <div class="sim-duel">${team(pair[0])}<div class="sim-round"><small>${l("Round","Ronde")} ${c.round+1}</small>
      <strong>VS</strong><time>${shortDate(date)}</time></div>${team(pair[1])}</div>
    <div class="sim-ready"><small>${l("Next fixture","Prochain match")} · ${pair[0]==="jfl"?l("Home","Domicile"):l("Away","Extérieur")}</small>
      <h3>${simLabel(date,{weekday:"long",month:"long",day:"numeric"})}</h3>
      <p>${esc(c.formation)} · ${ready}/${c.players.length} ${l("available","disponibles")}</p>
      <div>${careerAction("preview",l("Preview","Aperçu"),false,c.round)}
      <button class="btn ghost" data-switch="career" data-value="fixtures">${l("Calendar","Calendrier")}</button>
      <button class="btn" data-switch="career" data-value="training">${l("Training","Entraînement")}</button></div></div>
  </section>`;
}
