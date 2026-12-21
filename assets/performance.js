// A score always belongs to a recorded line. Missing appearances are never inferred.
function awardPerformance(game,name){
  if(!name||isNA(name))return "";
  for(const [i,tm] of game.teams.entries()){
    const p=tm.players.find(row=>row.n&&nk(row.n)===nk(name));
    if(!p)continue;
    const b=score(game,1-i),rating=lineRating({p,b,tm,g:game});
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
function formSample(values){
  const rated=values.filter(v=>Number.isFinite(v.value)).slice(0,5);
  return {rated,mean:rated.length?Math.round(rated.reduce((sum,r)=>sum+r.value,0)*10/rated.length)/10:null};
}
function keeperLine(p){
  if(typeof p.keeper==="boolean")return p.keeper;
  return (+p.c>0||primaryOf(nk(p.n))==="GK");
}
function ratingParts({p,b,tm,g}){
  if(!p.n||isNA(p.n))return null;
  const keeper=keeperLine(p),i=g?.teams.indexOf(tm)??-1;
  const shots=i>=0?g.teams[1-i].shots:null;
  const recorded=i>=0?g.match_log?.body?.teams?.[i]?.roster?.find(x=>x.n===p.n)?.position:null;
  const defensive=!keeper&&J27.defensive(recorded??primaryOf(nk(p.n)));
  const parts=[],add=(key,n)=>{if(Number.isFinite(n)&&n!==0)parts.push([key,n])};
  const cap=(n,min,max)=>Math.max(min,Math.min(max,n));
  add(phrase("Base","Base"),6);
  add(t("goals"),1.2*(+p.g||0));
  add(t("assists"),0.85*(+p.a||0));
  add(t("og"),-0.8*(+p.o||0));
  if(keeper){
    const shared=tm.players.filter(keeperLine).length>1;
    if(shared&&!+p.c)return null;
    if(+p.c||b===0)add(phrase("Clean sheet","Blanchissage"),0.9);
    else add(phrase("Goals conceded","Buts encaissés"),-Math.min(2.4,0.4*b));
    if(!shared&&shots>0&&Number.isFinite(tm.saves)){
      add(phrase("Saves","Arrêts"),Math.min(1.6,0.2*tm.saves));
      add(phrase("Save rate","Taux d’arrêts"),(tm.saves/shots-0.6)*1.8*Math.min(shots/4,1));
    }
  }else{
    if(defensive){
      add(phrase("Goals conceded","Buts encaissés"),b===0?0.6:-Math.min(1,0.2*b));
      if(p.tackles==null&&Number.isFinite(shots))add(phrase("Shots faced","Tirs cadrés contre"),cap((5-shots)*0.22,-1,1.1));
    }
    if(p.tackles!=null)add(phrase("Tackles","Tacles"),Math.min(1.5,p.tackles*(defensive?0.32:0.18)));
    if(p.dribbles!=null)add(phrase("Dribbles","Dribbles"),Math.min(1,p.dribbles*0.16));
  }
  if(p.attempts>0&&p.completed!=null)add(phrase("Passing","Précision des passes"),cap((p.completed/p.attempts-0.7)*2.5,-0.75,0.75)*Math.min(1,p.attempts/10));
  if(g?.match_log&&i>=0){
    const diff=score(g,i)-b;
    add(phrase("Result","Résultat"),Math.sign(diff)*(p.captain?0.35:0.2));
  }
  if(g?.motm&&nk(g.motm)===nk(p.n))add(t("motm"),0.5);
  return {parts,value:Math.round(10*cap(parts.reduce((s,x)=>s+x[1],0),1,10))/10};
}
function lineRating(row){return ratingParts(row)?.value??null}
function ratingDetail(row){
  const r=ratingParts(row);
  if(!r)return scoreTag(null);
  return '<details class="score-details"><summary>'+scoreTag(r.value)+'</summary>'+r.parts.map(([label,x])=>'<div>'+esc(label)+' <b>'+(x>0?"+":"")+Number(x.toFixed(2))+'</b></div>').join("")+'</details>';
}
function playerForm(name,filterGame=g=>!g.friendly){
  return formSample(loggedPlayer(name).filter(r=>filterGame(r.g)).map(r=>({...r,value:lineRating(r)})));
}
function passesFilters(g,ignorePeriod=false){
  return !!g.friendly===filter.startsWith("friendly")&&
    (filter==="all"||filter==="friendly"||filter===g.type||filter==="friendly-"+g.type)&&
    (ignorePeriod||inPeriod(g.date,statsPeriod))&&inSeason(g.date,statsSeason())&&
    (!dateRange.from||g.date>=dateRange.from)&&(!dateRange.to||g.date<=dateRange.to);
}
function scoreTag(value,count){
  if(!Number.isFinite(value))return '<span class="unrated">—</span>';
  const label=value.toFixed(1)+"/10"+(count?" · "+count+phrase(" recorded"," fiches"):"");
  return `<b class="rating-tag" data-tone="${value>=8?"great":value>=7?"good":value>=5?"base":"low"}" title="${label}">${value.toFixed(1)}</b>`;
}
function formKey(simulation=false){
  if(simulation)return `<details class="form-key"><summary>${phrase("How match ratings work","Calcul de la note du match")}</summary><p>${phrase("Ratings start at 6. Goals, assists, pass accuracy, shot efficiency and cards count. Defenders and keepers are judged on goals conceded while playing, clean sheets after 60 minutes and keeper saves. Form averages up to five recent league appearances. Friendlies are rated separately.","La note part de 6. Elle tient compte des buts, des passes décisives, de la précision des passes, des tirs et des cartons. Pour la défense et les gardiens, on compte les buts encaissés sur le terrain, les blanchissages après 60 minutes et les arrêts du gardien. La forme est la moyenne des cinq dernières apparitions en ligue. Les amicaux sont notés séparément.")}</p></details>`;
  const rules=phrase("Start at 6/10. Goals +1.2, assists +0.85, own goals −0.8, player of the match +0.5. Passing, dribbles, tackles and results also count when recorded. Tap a match rating to see the breakdown.",
    "Base de 6/10. But +1,2, passe décisive +0,85, CSC −0,8, joueur du match +0,5. Les passes réussies, dribbles, tacles et résultats comptent aussi quand ils sont notés. Touche une note sur la feuille pour voir le détail.");
  const context=phrase("Defenders and CDMs use goals conceded and tackles. If tackles are blank, fewer shots on target faced help instead. Keepers earn points for saves, save rate and clean sheets. Missing positions use the current primary role. Ratings are capped at 1–10.",
    "Défenseurs et CDM sont évalués sur les buts encaissés et les tacles. Si les tacles sont vides, moins de tirs cadrés contre améliore la note. Les gardiens gagnent des points pour les arrêts, le taux d’arrêts et les blanchissages. Sans poste enregistré, la note utilise le poste principal actuel. Notes limitées de 1 à 10.");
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
function goalsWhilePlaying(report,row){
  const side=report.ids.indexOf(row.club);
  return (report.events||[]).filter(e=>(!e.kind||e.kind==="goal")&&e.club===report.ids[1-side]&&
    (row.starts?e.minute<=row.min:e.minute>90-row.min)).length;
}
function simulatedLineRating(report,row){
  if(!row.min)return null;
  const against=goalsWhilePlaying(report,row),clean=row.min>=60&&!against;
  const {g=0,a=0,shots=0,pass=0,complete=0,saves=0,yc=0,rc=0}=row;
  const distribution=pass?Math.min(1,pass/25)*(complete/pass-.75)*2:0;
  const shooting=(shots?g/shots*.25:0)-Math.min(.4,Math.max(0,shots-g)*.06);
  const defence=row.pos==="GK"?Math.min(2,saves*.23)-against*.48+(clean?1.1:0):
    POS[row.pos]==="def"?(clean?.8:0)-against*.24:0;
  const points=6+1.15*g+.85*a+distribution+shooting+defence-.35*yc-1.5*rc;
  return Math.round(Math.max(1,Math.min(10,points))*10)/10;
}
function rateCareerLine(report,row){
  row.rating=simulatedLineRating(report,row);
  if(row.pos==="GK")row.cs=Number(row.min>=60&&!goalsWhilePlaying(report,row));
}
function refreshCareerRatings(c){
  // Rebuild aggregates only where the save contains every appearance.
  function recalc(reports,players){
    const totals=new Map();
    for(const report of reports)for(const row of report.box||[]){
      rateCareerLine(report,row);
      if(report.friendly||!row.min)continue;
      const sum=totals.get(row.id)||{rating:0,cs:0,gp:0};
      sum.rating+=row.rating;sum.cs+=row.cs||0;sum.gp++;
      totals.set(row.id,sum);
    }
    for(const p of players){
      const total=totals.get(p.id),stats=p.stats||p;
      if(total&&total.gp===stats.gp)Object.assign(stats,total);
    }
  }
  recalc([...c.matches,...c.friendlies],[...c.players,...c.opponents,...(c.seasonDepartures||[])]);
  for(const season of c.seasons)recalc(season.matches||[],season.scorers||[]);
  for(const row of c.latest?.box||[])rateCareerLine(c.latest,row);
}
function simulatedForms(c){
  const samples=new Map();
  for(const report of c.matches.slice().sort((a,b)=>b.date.localeCompare(a.date))){
    for(const row of report.box||[]){
      if(!samples.has(row.id))samples.set(row.id,[]);
      samples.get(row.id).push({value:simulatedLineRating(report,row),report});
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
  const side=g.match_log?.body?.teams?.[i];
  const lineup=new Map((side?.roster||[]).map(r=>[nk(r.n),r]));
  const participants=new Map();
  const rows=team.players.slice();
  for(const p of rows)if(p.n)participants.set(nk(p.n),p);
  for(const [key,r] of lineup)if(r.status!=="bench"&&!participants.has(key))rows.push({...r,g:0,a:0,c:0});
  const lines=rows.map(p=>{
    const r=p.n&&lineup.get(nk(p.n));
    const roles=[p.n&&!isNA(p.n)&&(side?side.captain===p.n:p.captain)&&phrase("Captain","Capitaine"),
      p.n&&(p.keeper||side?.keeper===p.n)&&phrase("Keeper","Gardien"),
      r?.status==="sub"&&phrase("Came on","Entré en jeu")+(r.entry!=null?" · "+J27.elapsed(r.entry):"")].filter(Boolean);
    const rating=ratingDetail({p,b:against,tm:team,g});
    const named=p.n&&!isNA(p.n);
    return `<tr><td><div class="box-name">${named?leaguePortrait(p.n):""}<span>${named?playerLink(p.n,side?fullName(p.n):p.n):phrase("Unassigned","Non attribué")}
    ${named&&g.motm&&nk(g.motm)===nk(p.n)?ic("star",14):""}${+p.o?" · "+p.o+" "+t("og"):""}
    ${roles.length?`<small>${roles.join(" · ")}</small>`:""}<small>${named?(side?esc(J27.role(g,i,p)||"—"):posTag(nk(p.n))):""} ${named&&groupFor(nk(p.n))?groupLink(groupFor(nk(p.n))):""}</small></span></div></td>
    <td>${+p.g||0}</td><td>${+p.a||0}</td><td>${+p.c||"–"}</td><td>${rating}</td><td>${p.dribbles??"—"}</td><td>${p.tackles??"—"}</td><td>${p.attempts!=null?p.completed+"/"+p.attempts+(p.attempts?" · "+Math.round(1000*p.completed/p.attempts)/10+"%":""):"—"}</td></tr>`;
  }).join("");
  return `<section class="boxscore"><h3>${crest(team,i)} ${esc(teamLabel(team))}</h3>
    <div class="table-scroll" tabindex="0"><table><thead><tr><th>${t("player")}</th><th title="${t("goals")}">${phrase("G","B")}</th>
    <th title="${t("assists")}">${phrase("A","PD")}</th><th title="${t("cleansheets")}">${t("csa")}</th><th>${phrase("Score","Note")}</th><th>Dribbles</th><th>${phrase("Tackles","Tacles")}</th><th>Passes</th></tr></thead>
    <tbody>${lines}</tbody></table></div></section>`;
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
  return events.every(e=>e.m!=null&&e.m!==""&&Number.isFinite(+e.m))?events.sort((a,b)=>a.m-b.m||(a.sec||0)-(b.sec||0)):events;
}
function winningComeback(g,goals){
  if(goals[0]===goals[1])return null;
  const winner=goals[0]>goals[1]?0:1,seen=[0,0];
  let value=0,low="";
  for(const event of goalSequence(g)){
    if(![0,1].includes(event.t))return null;
    seen[event.og?1-event.t:event.t]++;
    const deficit=seen[1-winner]-seen[winner];
    if(deficit>value){value=deficit;low=seen[winner]+"–"+seen[1-winner]}
  }
  if(!value||seen.some((n,i)=>n!==goals[i]))return null;
  return {g,value,winner,low,final:goals[winner]+"–"+goals[1-winner]};
}
function comebackPanel(rows){
  if(recordOrder==="best")rows.sort((a,b)=>b.value-a.value);
  return `<section class="card"><h2>${phrase("Biggest comebacks","Plus grandes remontées")}</h2>
    <p class="hint">${phrase("Largest deficit before winning. Untimed goals follow entry order. Only complete sequences count.","Plus grand retard avant la victoire. Sans minutes, on suit l’ordre de saisie. Seules les séquences complètes comptent.")}</p>
    <ul>${rows.map(({g,value,winner,low,final})=>`<li class="recovery"><div><strong>${esc(teamLabel(g.teams[winner]))}</strong> · ${value} ${value===1?phrase("goal","but"):t("goals").toLowerCase()}<br>${matchLink(g)}</div><b>${low} → ${final}</b></li>`).join("")}</ul>
    ${rows.length?"":phrase("No comeback wins for these filters.","Aucune remontée victorieuse pour ces filtres.")}</section>`;
}
function gameCard(g){
  const edit=J27.canEdit(g)?`<div class="match-edit"><button class="del" aria-label="${t("editg")}" data-ed="${esc(g.id)}">${ic("edit")}</button>
    ${isAdmin?`<button class="del" aria-label="${phrase("Delete","Supprimer")}" data-del="${esc(g.id)}">${ic("trash")}</button>`:""}</div>`:"";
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
  if(g.match_log){
    stats.push([phrase("Shots on target","Tirs cadrés"),a.shots,b.shots],[phrase("Saves","Arrêts"),a.saves,b.saves]);
    const rate=(n,d)=>d&&n!=null?Math.round(1000*n/d)/10+" %":"—";
    stats.push([phrase("Save rate","% d’arrêts"),rate(a.saves,b.shots),rate(b.saves,a.shots)]);
  }
  return `<section class="card comparison"><h2>${phrase("Team comparison","Comparaison des équipes")}</h2><div class="comp-clubs">${crest(a,0)}${crest(b,1)}</div>
    ${stats.map(([label,x,y])=>`<div><div class="comp-line"><strong>${x}</strong>${label}<strong>${y}</strong></div>
    ${typeof x==="number"&&typeof y==="number"?`<div class="split-bar"><i style="width:${100*x/(x+y||1)}%"></i><i style="width:${100*y/(x+y||1)}%"></i></div>`:""}</div>`).join("")}</section>`;
}
function reportPage(g){
  const index=S.games.indexOf(g);
  const neighbor=(offset,label)=>S.games[index+offset]?matchLink(S.games[index+offset],label,"adjacent"):"";
  const star=g.motm&&!isNA(g.motm)?`<section class="card report-mvp">${leaguePortrait(g.motm)}<div><small>${ic("star")} ${t("motmline")}</small>${playerLink(g.motm)}</div></section>`:"";
  return `<div class="report-nav"><button data-go="games">${ic("chevl")} ${t("games")}</button>
  <div>${neighbor(1,phrase("‹ Previous","‹ Précédent"))}${neighbor(-1,phrase("Next ›","Suivant ›"))}</div></div>
  <article class="report"${matchBannerColors(g)}><header class="match-hero">
    <div class="report-meta">${competitionLink(g.type,matchTypeLabel(g))}<time>${fd(g.date)}${g.match_log?` · ${J27.exact(g.match_log.started)} · ${phrase("Duration","Durée")} ${J27.elapsed(g.match_log.body.duration)}`:""}</time></div>
    ${fixtureScore(g,true)}<div class="report-tools">${shareControl(g)}${J27.canEdit(g)?`<button id="report-edit" class="btn">${ic("edit")} ${t("editg")}</button>`:""}</div></header>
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
