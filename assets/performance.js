// A score always belongs to a recorded line. Missing appearances are never inferred.
function awardPerformance(game,name){
  if(!name||isNA(name))return "";
  for(const [i,tm] of game.teams.entries()){
    const p=tm.players.find(row=>row.n&&nk(row.n)===nk(name));
    if(!p)continue;
    const b=score(game,1-i),rating=lineRating({p,b,tm});
    const stats=[(+p.g||0)+phrase(" G"," B"),(+p.a||0)+phrase(" A"," PD")];
    if(+p.c)stats.push(t("csa"));
    else if(keeperLine(p)&&tm.players.filter(keeperLine).length===1)stats.push(b+phrase(" GA"," BC"));
    if(game.motm&&nk(game.motm)===nk(name))stats.push("★ MVP");
    if(rating!=null)stats.push(rating.toFixed(1)+"/10");
    return stats.join(" · ");
  }
  return "";
}
function updateAwardMatches(form,eligible){
  const picker=form.elements.match;
  if(!picker)return;
  const player=form.elements.player,waiting=player&&!player.value;
  const options=[];
  if(!waiting)for(const game of S.games.filter(eligible)){
    const stats=player?awardPerformance(game,player.value):"";
    if(player&&!stats)continue;
    const option=new Option(matchLabel(game)+(stats?"  |  "+stats:""),game.id);
    option.dataset.stats=stats?matchLabel(game)+"\n"+stats:"";
    options.push(option);
  }
  const prompt=waiting?phrase("Choose a player first","Choisis d’abord un joueur"):options.length?phrase("Choose match","Choisir un match"):phrase("No eligible match","Aucun match admissible");
  picker.replaceChildren(new Option(prompt,""),...options);
  picker.disabled=!options.length;
  form.querySelector("button.btn").disabled=picker.disabled;
  const summary=form.querySelector(".award-line");
  summary.textContent="";
  picker.onchange=()=>{summary.textContent=picker.selectedOptions[0]?.dataset.stats||""};
}
function performanceScore(goals,assists,keeper,clean,against){
  if(keeper && !clean && !Number.isFinite(against))return null;
  const points=keeper?(clean||against===0?9.5:9-0.9*against):6+1.4*(+goals||0)+(+assists||0);
  return Math.round(Math.min(10,Math.max(1,points))*10)/10;
}
function formSample(values){
  const rated=values.filter(v=>Number.isFinite(v.value)).slice(0,5);
  return {rated,mean:rated.length?Math.round(rated.reduce((sum,r)=>sum+r.value,0)*10/rated.length)/10:null};
}
function keeperLine(p){
  return (+p.c>0||primaryOf(nk(p.n))==="GK");
}
function lineRating({p,b,tm}){
  if(!p.n||isNA(p.n))return null;
  const shared=tm.players.filter(keeperLine).length>1;
  return performanceScore(p.g,p.a,keeperLine(p),+p.c>0,shared?null:b);
}
function playerForm(name,filterGame=g=>!g.friendly){
  return formSample(loggedPlayer(name).filter(r=>filterGame(r.g)).map(r=>({...r,value:lineRating(r)})));
}
function passesFilters(g){
  return !!g.friendly===filter.startsWith("friendly")&&
    (filter==="all"||filter==="friendly"||filter===g.type||filter==="friendly-"+g.type)&&
    inPeriod(g.date,statsPeriod)&&inSeason(g.date,seasonFilter)&&
    (!dateRange.from||g.date>=dateRange.from)&&(!dateRange.to||g.date<=dateRange.to);
}
function scoreTag(value,count){
  if(!Number.isFinite(value))return '<span class="unrated">—</span>';
  const label=value.toFixed(1)+"/10"+(count?" · "+count+phrase(" recorded"," fiches"):"");
  return `<b class="rating-tag" data-tone="${value>=8?"great":value>=7?"good":value>=5?"base":"low"}" title="${label}">${value.toFixed(1)}</b>`;
}
function formKey(simulation=false){
  const rules=phrase("Outfield players start at 6, with 1.4 per goal and 1 per assist. Keepers get 9.5 for a clean sheet, otherwise 9 minus 0.9 per goal conceded. Scores range from 1 to 10.",
    "Joueurs de champ : 6 points de base, 1,4 par but et 1 par passe. Gardiens : 9,5 pour un blanchissage, sinon 9 moins 0,9 par but encaissé. Notes de 1 à 10.");
  const context=simulation?phrase("Only simulated league appearances count towards form. Keepers need 60 minutes for a clean sheet. Only goals conceded while on the pitch count.","Seuls les matchs de ligue simulés comptent pour la forme. Il faut jouer 60 minutes pour un blanchissage. Seuls les buts encaissés pendant la présence du gardien comptent."):
    phrase("Only named entries in match reports count. A recorded clean sheet or primary GK position identifies a keeper. Goals against use the opposing score. Shared keeper duties without an individual clean sheet are left unrated. Missing games may skew the average.",
    "Seules les fiches nominatives comptent. Un blanchissage inscrit ou le poste principal G indique un gardien. Le score adverse sert à estimer les buts encaissés. Si plusieurs gardiens sont inscrits, seuls les blanchissages individuels sont notés. Les fiches manquantes peuvent influencer la moyenne.");
  return `<details class="form-key"><summary>${phrase("How form is scored","Calcul de la forme")}</summary><p>${phrase("Form averages up to five recent rated entries in the selection.","La forme est la moyenne des cinq dernières notes disponibles de la sélection.")} ${rules} ${context}</p></details>`;
}
function formPanel(name){
  const {mean,rated}=playerForm(name);
  return `<section class="card form-panel">
    <div><div class="eyebrow">${phrase("Recent form","Forme récente")}</div><strong>${mean?.toFixed(1)??"—"}<small> / 10</small></strong>
    <div class="sub">${rated.length} / 5 · ${phrase("Competitive reports","Fiches en compétition")}</div></div>
    <div class="form-trail">${rated.reverse().map(r=>`<a data-match-link="${esc(r.g.id)}" href="${esc(previewURL("match",r.g.id))}" title="${esc(matchLabel(r.g))}">
      ${scoreTag(r.value)}<span>${keeperLine(r.p)?(+r.p.c||!r.b?t("csa"):r.b+phrase(" GA"," BC")):r.p.g+" "+t("gs")+" · "+r.p.a+" "+t("as_")}</span>
      <time>${shortDate(r.g.date)}</time></a>`).join("")||phrase("No rated entries","Aucune note disponible")}</div>
    ${formKey()}</section>`;
}
function shortDate(day){return new Intl.DateTimeFormat(loc(),{day:"numeric",month:"short"}).format(new Date(day+"T12:00:00"))}
function simulatedLineRating(report,row){
  if(!row.min)return null;
  const side=report.ids.indexOf(row.club);
  const conceded=report.events.filter(e=>(!e.kind||e.kind==="goal")&&e.club===report.ids[1-side]&&
    (row.starts?e.minute<=row.min:e.minute>90-row.min)).length;
  const keeper=row.pos==="GK";
  if(keeper&&row.min<60&&!conceded)return null;
  return performanceScore(row.g,row.a,keeper,row.cs>0,conceded);
}
function simulatedForms(c){
  const samples=new Map();
  for(const report of c.matches.slice().sort((a,b)=>b.date.localeCompare(a.date))){
    for(const row of report.box||[]){
      if(!samples.has(row.id))samples.set(row.id,[]);
      samples.get(row.id).push({value:simulatedLineRating(report,row)});
    }
  }
  return new Map([...samples].map(([id,values])=>[id,formSample(values)]));
}
function screenIntro(title,icon,content=""){
  return `<header class="section-intro"><h1>${ic(icon,28)} ${esc(title)}</h1>${content}</header>`;
}
function leaguePortrait(name){
  return `<span class="portrait">${ic("user",18)}${logo(config("photo:"+nk(name)),"leader-photo")}</span>`;
}
function boxScore(g,i){
  const team=g.teams[i],against=score(g,1-i);
  const rows=team.players.map(p=>{
    const value=lineRating({p,b:against,tm:team});
    const named=p.n&&!isNA(p.n);
    return `<tr><td><div class="box-name">${named?leaguePortrait(p.n):""}<span>${named?playerLink(p.n):phrase("Unassigned","Non attribué")}
    ${named&&g.motm&&nk(g.motm)===nk(p.n)?ic("star",14):""}${+p.o?" · "+p.o+" "+t("og"):""}
    <small>${named?posTag(nk(p.n)):""} ${named&&groupFor(nk(p.n))?groupLink(groupFor(nk(p.n))):""}</small></span></div></td>
    <td>${+p.g||0}</td><td>${+p.a||0}</td><td>${+p.c||"–"}</td><td>${scoreTag(value)}</td></tr>`;
  }).join("");
  return `<section class="boxscore"><h3>${crest(team,i)} ${esc(teamLabel(team))}</h3>
    <div class="table-scroll" tabindex="0"><table><thead><tr><th>${t("player")}</th><th title="${t("goals")}">${phrase("G","B")}</th>
    <th title="${t("assists")}">${phrase("A","PD")}</th><th title="${t("cleansheets")}">${t("csa")}</th><th>${phrase("Score","Note")}</th></tr></thead>
    <tbody>${rows}</tbody></table></div></section>`;
}
function teamsBox(g){return `<div class="team-boxes">${boxScore(g,0)+boxScore(g,1)}</div>${formKey()}`}
function fixtureScore(g,large=false){
  const club=i=>`<div><a class="team-route" href="${clubURL(g.teams[i])}">${crest(g.teams[i],i)}<b>${esc(teamLabel(g.teams[i]))}</b></a></div>`;
  const result=score(g,0)+" – "+score(g,1);
  return `<div class="fixture-score">${club(0)}<strong>${large?result:matchLink(g,result)}</strong>${club(1)}</div>`;
}
// A partially timed sequence must keep its recorded order.
function goalSequence(g){
  const events=(g.events||[]).slice();
  return events.every(e=>e.m!=null&&e.m!==""&&Number.isFinite(+e.m))?events.sort((a,b)=>a.m-b.m):events;
}
function winningComeback(g,goals){
  if(goals[0]===goals[1])return null;
  const winner=goals[0]>goals[1]?0:1,seen=[0,0];
  let value=0,low="",run=0,start="",end="";
  for(const event of goalSequence(g)){
    if(![0,1].includes(event.t))return null;
    const team=event.og?1-event.t:event.t;
    if(team!==winner)run=0;
    else if(run||seen[winner]<seen[1-winner]){
      if(!run)start=seen[winner]+"–"+seen[1-winner];
      run++;
    }
    seen[team]++;
    if(run>value){value=run;low=start;end=seen[winner]+"–"+seen[1-winner]}
  }
  if(!value||seen.some((n,i)=>n!==goals[i]))return null;
  return {g,value,winner,low,end,final:goals[winner]+"–"+goals[1-winner]};
}
function comebackPanel(rows){
  if(recordOrder==="best")rows.sort((a,b)=>b.value-a.value);
  return `<section class="card"><h2>${phrase("Biggest comebacks","Plus grandes remontées")}</h2>
    <p class="hint">${phrase("Longest unanswered run started while trailing in a win. Untimed goals follow entry order.","Plus longue série de buts sans réponse amorcée en étant mené, dans un match gagné. Sans minutes, on suit l’ordre de saisie.")}</p>
    <ul>${rows.map(({g,value,winner,low,end})=>`<li class="recovery"><div><strong>${esc(teamLabel(g.teams[winner]))}</strong> · ${value} ${value===1?phrase("goal","but"):phrase("straight goals","buts de suite")}<br>${matchLink(g)}</div><b>${low} → ${end}</b></li>`).join("")}</ul>
    ${rows.length?"":phrase("No comeback wins for these filters.","Aucune remontée victorieuse pour ces filtres.")}</section>`;
}
function gameCard(g){
  const edit=isAdmin?`<div class="match-edit"><button class="del" aria-label="${t("editg")}" data-ed="${esc(g.id)}">${ic("edit")}</button>
    <button class="del" aria-label="${phrase("Delete","Supprimer")}" data-del="${esc(g.id)}">${ic("trash")}</button></div>`:"";
  const leader=g.motm&&!isNA(g.motm)?`<div class="fixture-star">${ic("star",14)} ${playerLink(g.motm)}</div>`:"";
  return `<article class="match-card fixture" data-game="${esc(g.id)}"${matchBannerColors(g)}>
    <div class="fixture-main"><div class="fixture-date"><span>${matchLink(g,fd(g.date))}</span>${competitionLink(g.type,matchTypeLabel(g))}</div>
    ${fixtureScore(g)}<div class="match-footer">${matchLink(g,phrase("Match report","Fiche du match")+" →")}</div></div>
    <div class="fixture-bottom">${leader}${edit}</div>
    <details class="match-expand" data-expanded-game="${esc(g.id)}" ${expandedGames.has(String(g.id))?"open":""}>
    <summary>${t("vstats")}</summary><div>${expandedGames.has(String(g.id))?teamsBox(g):""}</div></details>
    ${g.events?.length?`<details class="match-expand events" data-expanded-game="${esc(g.id)}" ${timelineOpen(g)?"open":""}>
    <summary>${t("vtl")}</summary><div>${timelineOpen(g)?tlHTML(g):""}</div></details>`:""}</article>`;
}
function gameSummary(g){
  const a=g.teams[0],b=g.teams[1];
  const stats=[[t("goals"),score(g,0),score(g,1)],[t("assists"),sg(a,"a"),sg(b,"a")],[t("og"),sg(a,"o"),sg(b,"o")]];
  return `<section class="card comparison"><h2>${phrase("Team comparison","Comparaison des équipes")}</h2><div class="comp-clubs">${crest(a,0)}${crest(b,1)}</div>
    ${stats.map(([label,x,y])=>`<div><div class="comp-line"><strong>${x}</strong>${label}<strong>${y}</strong></div>
    <div class="split-bar"><i style="width:${100*x/(x+y||1)}%"></i><i style="width:${100*y/(x+y||1)}%"></i></div></div>`).join("")}</section>`;
}
function reportPage(g){
  const index=S.games.indexOf(g);
  const neighbor=(offset,label)=>S.games[index+offset]?matchLink(S.games[index+offset],label,"adjacent"):"";
  const star=g.motm&&!isNA(g.motm)?`<section class="card report-mvp">${leaguePortrait(g.motm)}<div><small>${ic("star")} ${t("motmline")}</small>${playerLink(g.motm)}</div></section>`:"";
  return `<div class="report-nav"><button data-go="games">${ic("chevl")} ${t("games")}</button>
  <div>${neighbor(1,phrase("‹ Previous","‹ Précédent"))}${neighbor(-1,phrase("Next ›","Suivant ›"))}</div></div>
  <article class="report"${matchBannerColors(g)}><header class="match-hero">
    <div class="report-meta">${competitionLink(g.type,matchTypeLabel(g))}<time>${fd(g.date)}</time></div>
    ${fixtureScore(g,true)}<div class="report-tools">${shareControl(g)}${isAdmin?`<button id="report-edit" class="btn">${ic("edit")} ${t("editg")}</button>`:""}</div></header>
    <div class="report-grid"><section class="card events"><h2>${t("vtl")}</h2>${tlHTML(g)}</section>
    <div>${star}${gameSummary(g)}${g.match_notes?`<section class="card"><h2>${phrase("Match notes","Notes du match")}</h2><p class="plain-text">${esc(g.match_notes)}</p></section>`:""}</div></div>
    <section class="card"><h2>${phrase("Player performances","Performances individuelles")}</h2>${teamsBox(g)}</section>${chatPanel(g)}</article>`;
}
function recordHighlights(games){
  const performances=games.flatMap(g=>g.teams.flatMap(team=>team.players.filter(p=>p.n&&!isNA(p.n)).map(p=>({g,p}))));
  const rows=[
    [phrase("Goals in a match","Buts en un match"),"boot",r=>+r.p.g],
    [phrase("Assists in a match","Passes en un match"),"users",r=>+r.p.a],
    [phrase("Goal contributions","Buts et passes"),"ball",r=>(+r.p.a||0)+(+r.p.g||0)]];
  return `<div class="record-highlights">${rows.map(([label,icon,get])=>{
    const high=performances.reduce((best,row)=>Math.max(best,get(row)||0),0);
    const tied=performances.filter(row=>get(row)===high);
    const best=tied[0];
    return `<article><div>${ic(icon,20)} ${label}</div><strong>${high||"—"}</strong>
      ${high?`<section>${leaguePortrait(best.p.n)}<div>${playerLink(best.p.n)}<small>${matchLink(best.g,fd(best.g.date))}${tied.length>1?" · +"+(tied.length-1)+" "+phrase("tied","ex æquo"):""}</small></div></section>`:t("none")}</article>`;
  }).join("")}</div>`;
}
function bindRecordBook(view){
  const panels=[...view.querySelectorAll(".records-single > section")];
  if(!panels.length)return;
  const tabs=document.createElement("div");tabs.className="record-tabs";
  const titles=[phrase("Players","Joueurs"),phrase("Duos","Duos"),phrase("Most goals","Plus de buts"),phrase("Margins","Écarts"),phrase("Comebacks","Remontées"),phrase("Shutouts","Blanchissages")];
  const update=()=>{
    panels.forEach((panel,i)=>{panel.hidden=i!==recordCategory;tabs.children[i].setAttribute("aria-pressed",String(recordCategory===i))});
    tabs.children[recordCategory]?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  };
  panels.forEach((panel,i)=>{
    const button=document.createElement("button");
    button.textContent=titles[i];button.onclick=()=>{recordCategory=i;update()};
    tabs.append(button);
    const first=panel.querySelector("details");
    if(first&&i!==1)first.open=true;
  });
  update();
  panels[0].before(tabs);
}
