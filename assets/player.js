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
function seasonLine(label,data){
  const s=totals(data||[]);
  const headers=[phrase("Records","Fiches"),phrase("W–D–L","V–N–D"),t("gs"),t("as_"),phrase("G+A","B+PD"),t("csa"),phrase("MOTM","JDM")];
  const values=data?[s.gp,s.w+"–"+s.d+"–"+s.l,s.g,s.a,s.g+s.a,s.c,s.m]:headers;
  return '<span class="season-label">'+label+'</span>'+values.map((v,i)=>'<span data-label="'+headers[i]+'">'+v+'</span>').join("");
}
function seasonBlock(id,scope,data){
  const title=esc(seasonLabel(id))+" · "+scopeName(scope);
  const log=(type,label)=>'<button type="button" data-log-season="'+esc(id)+'" data-log-type="'+type+'" data-log-scope="'+scope+'">'+label+' '+leagueArrow+'</button>';
  const split=["scrimmage","vs"].map(type=>{
    const part=data.filter(r=>r.g.type===type);
    const label=shortCompetition(type);
    return '<div class="season-detail season-line">'+seasonLine(part.length?log(type,label):label,part)+'</div>';
  }).join("");
  return '<details class="season-block '+scope+'"><summary class="season-line">'+seasonLine(ic("caret",14)+title,data)+'</summary>'+split+
    (data.length?log("all",phrase("All match records","Toutes les fiches")):"")+'</details>';
}
function profileOverview(name,rows){
  const groups=splitSeasonRows(rows);
  const current=seasonOf(today);
  if(current&&!groups.some(group=>group.id===current.id)){
    groups.unshift({id:current.id,competitive:[],friendly:[]});
  }
  const career=rows.filter(r=>!r.g.friendly);
  const blocks=groups.map(group=>["competitive","friendly"].map(scope=>seasonBlock(group.id,scope,group[scope])).join("")).join("");
  return formPanel(name)+'<section class="card season-sheet"><h2>'+phrase("Season stats","Statistiques par saison")+'</h2>'+
    '<div class="season-line season-head">'+seasonLine(phrase("Season · Category","Saison · Catégorie"))+'</div>'+(blocks||t("nostat"))+
    '<div class="season-line season-career">'+seasonLine(phrase("Career · Competitive","Carrière · Compétition"),career)+'</div>'+
    '<p class="hint">'+phrase("Select a season total for Sec 5 and Interlevel. Only named records count.","Clique sur un total pour voir Sec 5 et interniveaux. Seules les fiches nominatives comptent.")+'</p></section>';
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
    <table class="sport-table match-ledger"><thead><tr>
      <th>${t("date")}</th><th>${phrase("Competition","Compétition")}</th><th>${phrase("Match","Match")}</th>
      <th>${t("gs")}</th><th>${t("as_")}</th><th>${t("csa")}</th><th>${phrase("Rating","Note")}</th>
    </tr></thead><tbody>${list.map(r=>{
      const other=r.g.teams.find(team=>team!==r.tm);
      const result=r.a>r.b?"result-win":r.a<r.b?"result-loss":"";
      const type=shortCompetition(r.g.type)+(r.g.friendly?phrase(" · Friendly"," · Amical"):"");
      return `<tr class="log-entry">
        <td>${matchLink(r.g,fd(r.g.date))}</td><td>${type}</td>
        <td><a class="log-score" data-match-link="${esc(r.g.id)}" href="${esc(previewURL("match",r.g.id))}"><span>${esc(teamLabel(r.tm))}</span><b class="${result}">${r.a}–${r.b}</b><span>${esc(teamLabel(other))} ${r.m?ic("star",14):""}</span></a></td>
        <td data-label="${t("gs")}">${+r.p.g||0}</td><td data-label="${t("as_")}">${+r.p.a||0}</td><td data-label="${t("csa")}">${+r.p.c||0}</td>
        <td>${scoreTag(lineRating(r))}</td></tr>`;
    }).join("")}</tbody></table>${list.length?"":t("nostat")}</section>`;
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
      return {kind:"week",date:end,start,label:t("potw"),period:fd(start)+" – "+fd(end)};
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
  const icons={season:"trophy",month:"crown",week:"star"};
  const dates=new Intl.DateTimeFormat(loc(),{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
  const rows=awards.map(a=>['<span class="prize-'+a.kind+'">'+ic(icons[a.kind],19)+esc(a.label)+'</span>',
    esc(a.start&&dates.formatRange?dates.formatRange(new Date(a.start),new Date(a.date)):a.period)]);
  return '<section class="card honours-wall"><h2>'+t("stats")+' · '+rows.length+'</h2>'+
    metricTable([phrase("Award","Prix"),phrase("Period","Période")],rows)+'</section>';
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
