// A profile counts only named match records, including friendly games in their own section.
let profileScope="all",profileType="all";
function resetLog(){
  profileScope="all";profileType="all";profileSeason="";
}
function scopeName(scope){
  return scope==="friendly"?phrase("Friendlies","Matchs amicaux"):phrase("Competitive","Compétition");
}
function shortCompetition(type){
  return type==="vs"?phrase("Interlevel","Interniveaux"):"Sec 5";
}
function splitSeasonRows(rows){
  const buckets=new Map();
  for(const row of rows){
    const season=seasonOf(row.g.date);
    const id=season?.id||"legacy";
    if(!buckets.has(id))buckets.set(id,{id,start:season?.start||"",competitive:[],friendly:[]});
    buckets.get(id)[row.g.friendly?"friendly":"competitive"].push(row);
  }
  return [...buckets.values()].sort((a,b)=>b.start.localeCompare(a.start));
}
function statStrip(data){
  const s=totals(data);
  const metrics=[
    [t("goals"),s.g],[t("assists"),s.a],[phrase("G + A","B + PD"),s.g+s.a],
    [phrase("W–D–L","V–N–D"),s.w+"–"+s.d+"–"+s.l],[t("cleansheets"),s.c],[phrase("MOTM","JDM"),s.m]
  ];
  return `<dl class="stat-strip">${metrics.map(([label,n])=>`<div><dt>${label}</dt><dd>${n}</dd></div>`).join("")}</dl>`;
}
function entryCount(data){
  return data.length+" "+(data.length===1?phrase("record","fiche"):phrase("records","fiches"));
}
function seasonBlock(id,scope,data){
  const title=esc(seasonLabel(id))+" · "+scopeName(scope);
  const icon=scope==="friendly"?"ball":"shield";
  const log=(type,label)=>`<button type="button" data-log-season="${esc(id)}" data-log-type="${type}" data-log-scope="${scope}">${label} ${leagueArrow}</button>`;
  const split=["scrimmage","vs"].map(type=>{
    const subset=data.filter(r=>r.g.type===type);
    return `<div class="season-detail"><div><b>${subset.length?log(type,shortCompetition(type)):shortCompetition(type)}</b>
      <small>${entryCount(subset)}</small></div>${subset.length?statStrip(subset):`<p class="hint">${t("nostat")}</p>`}</div>`;
  }).join("");
  return `<details class="season-block ${scope}">
    <summary><div class="season-label"><i>${ic(icon,22)}</i><div><b>${title}</b><small>${entryCount(data)}</small></div>${ic("caret",20)}</div>
      ${statStrip(data)}</summary>
    <div class="season-split">${split}${data.length?log("all",phrase("All match records","Toutes les fiches")):""}</div></details>`;
}
function profileOverview(name,rows){
  const groups=splitSeasonRows(rows);
  const current=seasonOf(today);
  if(current&&!groups.some(group=>group.id===current.id)){
    groups.unshift({id:current.id,competitive:[],friendly:[]});
  }
  const career=rows.filter(r=>!r.g.friendly);
  return `<section class="card season-sheet">
    <h2>${phrase("Season stats","Statistiques par saison")}</h2>
    <p class="hint">${phrase("Expand a total to compare Sec 5 and Interlevel. Only named records count.","Ouvre un total pour comparer Sec 5 et interniveaux. Seules les fiches nominatives comptent.")}</p>
    ${groups.map(group=>["competitive","friendly"].map(scope=>seasonBlock(group.id,scope,group[scope])).join("")).join("")||t("nostat")}
    </section>${formPanel(name)}
    <section class="card career-total"><div><h2>${phrase("Career · Competitive","Carrière · Compétition")}</h2><small>${entryCount(career)}</small></div>${statStrip(career)}</section>`;
}
function logRows(rows,season,scope,type){
  return rows.filter(r=>inSeason(r.g.date,season)&&(scope==="all"||!!r.g.friendly===(scope==="friendly"))&&(type==="all"||r.g.type===type));
}
function profileGameLog(rows){
  const list=logRows(rows,profileSeason,profileScope,profileType);
  const select=(id,items,value,label)=>`<select aria-label="${label}" id="${id}">${items.map(([key,text])=>`<option value="${key}" ${value===key?"selected":""}>${text}</option>`).join("")}</select>`;
  const legacy=rows.some(r=>!seasonOf(r.g.date))?[{id:"legacy",name:seasonLabel("legacy")}]:[];
  const controls=seasonSelect("profile-season",profileSeason,true,legacy)+
    select("log-scope",[["all",phrase("All fixtures","Tous les matchs")],["competitive",scopeName("competitive")],["friendly",scopeName("friendly")]],profileScope,phrase("Category","Catégorie"))+
    select("log-type",[["all",phrase("All types","Tous les types")],["scrimmage","Sec 5"],["vs",shortCompetition("vs")]],profileType,phrase("Match type","Type de match"));
  return `<section class="card player-log"><h2>${phrase("Game log","Historique des matchs")} · ${list.length}</h2>
    <div class="log-filters">${controls}</div>
    ${list.map(r=>{
      const other=r.g.teams.find(team=>team!==r.tm);
      const result=r.a>r.b?"win":r.a<r.b?"loss":"draw";
      return `<a data-match-link="${esc(r.g.id)}" href="${esc(previewURL("match",r.g.id))}" class="log-entry">
        <span><time>${fd(r.g.date)}</time><small>${shortCompetition(r.g.type)} · ${scopeName(r.g.friendly?"friendly":"competitive")}</small></span>
        <span class="log-score"><b>${esc(teamLabel(r.tm))}</b><strong class="${result}">${r.a} – ${r.b}</strong><b>${esc(teamLabel(other))}</b></span>
        <span class="log-numbers">${+r.p.g||0} ${t("gs")} · ${+r.p.a||0} ${t("as_")} · ${+r.p.c||0} ${t("csa")} ${r.m?ic("star",15):""}</span>
        ${scoreTag(lineRating(r))}${leagueArrow}</a>`;
    }).join("")||`<p class="hint">${t("nostat")}</p>`}</section>`;
}
document.addEventListener("click",e=>{
  const log=e.target.closest("[data-log-season]");
  if(!log)return;
  profileSeason=log.dataset.logSeason;profileScope=log.dataset.logScope;profileType=log.dataset.logType;
  profilePane="games";render();
  document.querySelector(".profile-nav .on")?.focus({preventScroll:true});
  document.querySelector(".profile-header")?.scrollIntoView({block:"start"});
});
document.addEventListener("change",e=>{
  if(e.target.id==="log-scope")profileScope=e.target.value;
  else if(e.target.id==="log-type")profileType=e.target.value;
  else return;
  render();$(e.target.id)?.focus({preventScroll:true});
});
function playerHonours(key){
  const awards=S.awards.filter(a=>nk(a.player)===key).map(a=>{
    if(a.kind==="week"){
      const start=monday(a.period),end=shiftDay(start,4);
      return {kind:"week",date:end,label:t("potw"),period:fd(start)+" – "+fd(end)};
    }
    const month=a.period.slice(0,7);
    return {kind:"month",date:shiftDay(shiftedMonth(month,1)+"-01",-1),label:t("potm"),period:fm(month+"-01")};
  });
  for(const [id,a] of Object.entries(leagueSettings)){
    if(!id.startsWith("honour:")||!(nk(a.player||"")===key||a.squad?.some(n=>nk(n)===key)))continue;
    awards.push({kind:"season",date:seasonBy(a.season)?.end||"",label:awardName(a.category)+(a.side?" · "+a.side:""),period:seasonLabel(a.season)});
  }
  return awards.sort((a,b)=>b.date.localeCompare(a.date)||a.kind.localeCompare(b.kind));
}
function honoursWall(key){
  const awards=playerHonours(key);
  const kinds={season:["trophy",phrase("Season","Saison")],month:["crown",phrase("Month","Mois")],week:["star",phrase("Week","Semaine")]};
  const badge=kind=>ic(kinds[kind][0],24);
  const counts=Object.entries(kinds).map(([kind,[,title]])=>{
    const n=awards.filter(a=>a.kind===kind).length;
    return `<div class="prize-${kind}">${badge(kind)} ${title} <b>${n}</b></div>`;
  }).join("");
  return `<section class="card honours-wall"><h2>${t("stats")} · ${awards.length}</h2>
    <div class="prize-counts">${counts}</div>${awards.map(a=>`<article class="prize-${a.kind}">
      <i>${badge(a.kind)}</i><strong>${esc(a.label)}</strong><span>${esc(a.period)}</span></article>`).join("")||t("none")}</section>`;
}
function cardStudio(name,mode){
  const keys=isKeeperCard(name,mode)?keeperKeys:["pac","sho","pas","dri","def","phy"];
  const labels={pac:["Pace","Vitesse"],sho:["Shooting","Tir"],pas:["Passing","Passes"],dri:["Dribbling","Dribble"],def:["Defending","Défense"],phy:["Physicality","Physique"]};
  const values=cardRatings(name,mode);
  const card=cardHTML(name,true,mode,undefined,false);
  return `<div class="card-studio">${card}<div class="card-ratings">${keys.map(key=>`<div><span>${phrase(...(labels[key]||goalieLabels[key]))}</span>
    <strong>${values[key]}</strong><i style="--score:${values[key]}%"></i></div>`).join("")}</div></div>`;
}
function inspectCard(el){
  const name=el.dataset.pl;
  const dialog=document.createElement("dialog");
  dialog.className="card-zoom";dialog.setAttribute("aria-label",name);
  dialog.innerHTML=`<header><h2>${esc(name)}</h2><button class="btn ghost" aria-label="${phrase("Close","Fermer")}">${ic("x",20)}</button></header>
    ${cardStudio(name,el.dataset.faceMode)}
    <button class="btn" data-profile-open>${phrase("Open player profile","Ouvrir le profil")} ${leagueArrow}</button>`;
  dialog.querySelector("header button").onclick=()=>dialog.close();
  dialog.querySelector("[data-profile-open]").onclick=()=>{dialog.close();enterProfile(name)};
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=()=>dialog.remove();
  $("view").append(dialog);dialog.showModal();
}
