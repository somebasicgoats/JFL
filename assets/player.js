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
function seasonBox(name,b,scope){
 const rows=b[scope];
 if(!rows.length)return "";
 const tracked=x=>x.g.date>="2027-01-01"&&x.g.match_log;
 const modern=rows.some(tracked);
 const headers=[...(modern?[phrase("GP","MJ")]:[]),t("gs"),t("as_"),phrase("G+A","B+PD"),t("csa"),phrase("MOTM","JDM")];
 function line(data,type,label){
  if(!data.length)return "";
  const r=totals(data);
  const cells=[...(modern?[data.filter(tracked).length||"—"]:[]),r.g,r.a,r.g+r.a,r.c,scope==="friendly"?"—":r.m];
  return '<tr><th scope="row"><button type="button" data-log-season="'+esc(b.id)+'" data-log-scope="'+scope+'" data-log-type="'+type+'">'+label+' '+leagueArrow+'</button></th>'+cells.map(x=>'<td>'+x+'</td>').join("")+'</tr>';
 }
 const title=esc(seasonLabel(b.id)),category=scopeName(scope);
 return '<section class="card box-season"><div class="box-head"><h2>'+title+'</h2><span>'+category+'</span></div>'+
  '<table aria-label="'+title+' · '+category+'"><thead><tr><th>'+phrase("Format","Format")+'</th>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+
  ["scrimmage","vs"].map(type=>line(rows.filter(x=>x.g.type===type),type,shortCompetition(type))).join("")+
  '</tbody><tfoot>'+line(rows,"all",phrase("Total","Total"))+'</tfoot></table>'+
  (modern?J27.profile(name,rows):"")+'</section>';
}
function profileOverview(name,rows){
 const groups=splitSeasonRows(rows);
 const blocks=groups.map(b=>["competitive","friendly"].map(s=>seasonBox(name,b,s)).join("")).join("");
 const career=totals(rows.filter(r=>!r.g.friendly));
 const summary=rows.some(r=>!r.g.friendly)?'<div class="box-career"><strong>'+phrase("Career · Competitive","Carrière · Compétition")+'</strong>'+
 [[t("goals"),career.g],[t("assists"),career.a],[phrase("G+A","B+PD"),career.g+career.a],[t("motm"),career.m]].map(([label,n])=>'<div><b>'+n+'</b><span>'+esc(label)+'</span></div>').join("")+'</div>':"";
 return '<div class="player-boxes">'+summary+(blocks||'<div class="card">'+t("nostat")+'</div>')+'</div>'+formPanel(name);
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
  return `<section class="card player-log"><h2>${phrase("Game log","Historique des matchs")}</h2>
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
