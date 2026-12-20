// League screens share the existing data model and bilingual navigation.
function publicShareURL(kind,id){
  const url=new URL(previewURL(kind,id));
  if(url.host==="jfl-gray.vercel.app")url.host="new-korp-league.vercel.app";
  return url.href;
}

function monthPicker(date,context){
  const arrow=(n,label)=>`<button type="button" aria-label="${label}" data-months="${n}">${ic("chevl",19)}</button>`;
  return `<div class="week-nav month-nav" data-month="${context}">
    ${arrow(-1,phrase("Previous month","Mois précédent"))}
    <span aria-live="polite">${esc(fm(date.slice(0,7)+"-01"))}</span>
    ${arrow(1,phrase("Next month","Mois suivant"))}
  </div>`;
}
function shiftedMonth(date,delta){
  const [year,month]=date.split("-").map(Number);
  return new Date(Date.UTC(year,month-1+delta,1)).toISOString().slice(0,7);
}
document.addEventListener("click",e=>{
  const arrow=e.target.closest(".month-nav [data-months]");
  if(!arrow)return;
  const ctx=arrow.parentNode.dataset.month,delta=Number(arrow.dataset.months);
  if(ctx==="award")periods.month=shiftedMonth(periods.month,delta);
  else{
    const state=ctx==="stats"?statsPeriod:recordPeriod;
    state.date=shiftedMonth(state.date,delta)+"-01";
  }
  render();
  document.querySelector(`[data-month="${ctx}"] [data-months="${delta}"]`)?.focus({preventScroll:true});
});
function weekPicker(date,context){
  const start=monday(date), end=shiftDay(start,4);
  const button=(days,label)=>`<button type="button" aria-label="${label}" data-days="${days}">${ic("chevl",19)}</button>`;
  return `<div class="week-nav" data-week="${context}">
    ${button(-7,phrase("Previous week","Semaine précédente"))}
    <span aria-live="polite">${fd(start)} – ${fd(end)}</span>
    ${button(7,phrase("Next week","Semaine suivante"))}
  </div>`;
}
document.addEventListener("click",e=>{
  const arrow=e.target.closest(".week-nav [data-days]");
  if(!arrow)return;
  const ctx=arrow.parentNode.dataset.week, delta=Number(arrow.dataset.days);
  if(ctx==="award")periods.week=shiftDay(periods.week,delta);
  else{
    const state=ctx==="stats"?statsPeriod:recordPeriod;
    state.date=shiftDay(monday(state.date),delta);
  }
  render();
  document.querySelector(`[data-week="${ctx}"] [data-days="${delta}"]`)?.focus({preventScroll:true});
});
document.addEventListener("keydown",e=>{
  if(e.key===" "&&e.target.matches(".squad .fcw")){e.preventDefault();e.target.click();return}
  if(e.key==="Enter"&&e.target.matches(".fcw,.brand"))e.target.click();
});
document.addEventListener("error",e=>{
  if(e.target.matches?.(".card-face,.nationality-flag,.leader-photo"))e.target.remove();
},true);

// Keep the lines separated even in a five-man midfield or a 4-2-3-1.
function slotLocation([pos,x,y],formation){
  const deep=formation.some(([role])=>role==="CAM");
  const line=y<30?0:y<45?1:y<65?2:y<85?3:4;
  const row=(deep?[10,30,50,70,90]:[13,32,40,66,89])[line];
  return [pos,x,row+(y<30&&pos!=="ST"?3:pos==="CDM"&&!deep?4:0)];
}

const trophies={
  player:["Player of the season","Joueur de la saison",20],
  goalkeeper:["Goalkeeper of the season","Meilleur gardien de but",3],
  defender:["Defender of the season","Meilleur défenseur",5],
  prospect:["Most promising player","Joueur le plus prometteur",5],
  scorer:["Top scorer","Meilleur buteur"],
  playmaker:["Top assist provider","Meilleur passeur",1],
  fairplay:["Fair play award","Joueur le plus fair-play",3],
  performance:["Performance of the season","Meilleure performance",5],
  match:["Match of the season","Meilleur match",3],
  goal:["Goal of the season","Meilleur but",3],
  xi:["Team of the season","XI type de la saison"]
};
let awardType="all";
function awardName(id){
  if(id==="impact")return phrase("Impact substitute","Remplaçant décisif");
  return trophies[id]?phrase(...trophies[id]):id;
}
function results26(){
  const season="60ba3869-6e74-4005-8567-e0871d4759b3";
  return Object.keys(trophies).map(key=>leagueSettings["honour:"+season+":"+key]).filter(Boolean);
}
function ceremonyView(){
  const rows=results26().map((a,i)=>{
    const game=S.games.find(g=>String(g.id)===a.match);
    const label=a.player?playerLink(a.player):esc(a.note||"");
    return `<li><b>${String(i+1).padStart(2,"0")}</b><strong>${awardName(a.category)}</strong><span>${label}${game?"<br>"+matchLink(game):""}</span></li>`;
  }).join("");
  return `<section class="ceremony"><header><div class="eyebrow">${ic("trophy",20)} JFL Awards</div>
    <h1>${phrase("Winners","Lauréats")} <em>2026</em></h1></header><ol>${rows}</ol></section>`;
}

function seasonAwardsUI(){
  const saved=Object.entries(leagueSettings).filter(([k,a])=>k.startsWith("honour:")&&(!seasonFilter||a.season===seasonFilter));
  const results=saved.map(([,a])=>{
    const match=S.games.find(g=>String(g.id)===a.match);
    const target=[a.player?playerLink(a.player):"",match?matchLink(match):"",a.note?esc(a.note):"",a.squad?.map(n=>playerLink(n)).join(", ")].filter(Boolean).join(" · ");
    return [esc(seasonLabel(a.season)),esc(awardName(a.category))+(a.side?" "+esc(a.side):""),target];
  });
  const published=awardsPane==="season-awards"?saved.map(([,a])=>{
    if(a.category!=="xi"||FORM[a.formation]?.length!==11||a.squad?.length!==11)return "";
    return `<details class="xi-builder xi-public"><summary>${esc(seasonLabel(a.season))} · XI ${esc(a.side)} · ${esc(a.formation)}</summary>
      ${pitchHTML(a.side,{f:a.formation,s:a.squad},true)}</details>`;
  }).join(""):"";
  const form=isAdmin?`<form class="team-fields" data-league-form="honour">
    ${seasonSelect("honour-season",seasonFilter||"60ba3869-6e74-4005-8567-e0871d4759b3",false)}
    <select name="category">${Object.keys(trophies).map(k=>`<option value="${k}">${awardName(k)}</option>`).join("")}</select>
    <div id="honour-target"></div>
    <button class="btn" data-save-honour>${phrase("Save winner","Enregistrer le gagnant")}</button>
  </form>`:"";
  return `<section class="card" id="season-awards"><h2>${phrase("Season award winners","Gagnants des prix de saison")}</h2>
    ${results.length?metricTable([phrase("Season","Saison"),phrase("Award","Prix"),phrase("Winner","Lauréat")],results):t("none")}${published}${form}</section>`;
}
function eligibleDate(date,season){
  return inSeason(date,season)&&(seasonBy(season)?.name!=="2026"||(date>="2026-08-28"&&date<="2026-12-11"));
}
function honourFields(){
  const target=$("honour-target");
  if(!target)return;
  const field=target.closest("form").elements.category, season=gv("honour-season");
  const current=season==="60ba3869-6e74-4005-8567-e0871d4759b3";
  for(const option of field.options)option.disabled=current&&option.value!=="xi";
  if(current)field.value="xi";
  const category=field.value;
  const pick=field=>`<select name="${field}" required><option value="">${t("pickp")}</option>${names().map(n=>`<option>${esc(n)}</option>`).join("")}</select>`;
  const match='<select required name="match" aria-label="Match"></select><output class="award-line"></output>';
  target.dataset.owner=ME?.id||"";
  const save=target.closest("form").querySelector("[data-save-honour]");
  save.disabled=false;
  save.textContent=phrase("Save winner","Enregistrer le gagnant");
  target.classList.toggle("xi-builder",category==="xi");
  if(category==="xi")return buildSeasonXI(target,season,save);
  target.innerHTML=
    (category==="match"?"":pick("player"))+(["match","goal","performance"].includes(category)?match:"");
  const form=target.closest("form");
  const update=()=>updateAwardMatches(form,g=>eligibleDate(g.date,season));
  if(form.elements.player)form.elements.player.onchange=update;
  update();
}
document.addEventListener("change",e=>{
  if(e.target.matches('#honour-season, #season-awards [name="category"]'))honourFields();
});
async function saveHonour(form,data){
  const season=gv("honour-season"), category=data.category;
  const invalid=()=>{throw Error(phrase("Check the season, match and winner selection.","Vérifie la saison, le match et la sélection des lauréats."))};
  if(!seasonBy(season)||!Object.hasOwn(trophies,category))invalid();
  const record={season,category};
  if(category==="xi"){
    record.squad=new FormData(form).getAll("squad");
    record.side=data.side;
    record.formation=data.formation;
    if(!["A","B"].includes(record.side)||FORM[record.formation]?.length!==11||record.squad.length!==11||
      record.squad.some(n=>!n||!names().some(p=>nk(n)===nk(p)))||new Set(record.squad.map(nk)).size!==11)invalid();
    if(!confirm(phrase("Publish this team of the season?","Publier ce XI type ?")+" · "+record.side))return false;
  }else if(category!=="match")record.player=data.player;
  if(record.player&&!names().some(n=>nk(n)===nk(record.player)))invalid();
  if(data.match){
    const game=S.games.find(g=>String(g.id)===data.match&&eligibleDate(g.date,season));
    if(!game||record.player&&!game.teams.some(t=>t.players.some(p=>nk(p.n)===nk(record.player))))invalid();
    record.match=data.match;
  }
  await saveLeague("honour:"+season+":"+category+(record.side?":"+record.side:""),record);
  if(category==="xi"){xiDrafts.delete(xiKey(season,record.side));seasonFilter=season}
}
let featuredId="",leaderMetric="g";
let rotationPaused=matchMedia("(prefers-reduced-motion: reduce)").matches;
const leagueArrow='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
function stadium(){
  const season=featuredSeason()||seasonOf(today)||seasonOf(S.games[0]?.date)||{name:today.slice(0,4)};
  const name=config("league-name","");
  const title=(!name||name==="Ligue New Korp / New Korp League")?
    phrase('New Korp <em>League</em>','Ligue <em>New Korp</em>'):esc(name);
  const sides=Array.from({length:15},(_,i)=>`<i style="transform:translateZ(${i-7}px)"></i>`).join("");
  return `<header class="stadium">
    <div class="stadium-copy">
      <div class="eyebrow"><i></i>${phrase("Season","Saison")} ${esc(season.name)} <span> / </span> EEIL · Laval</div>
      <h1>${title}</h1>
      <p>${phrase("Lunchtime soccer at École d’éducation internationale de Laval","La ligue de soccer du midi à l’École d’éducation internationale de Laval")}</p>
      <div class="hero-actions"><button class="btn" data-go="games">${phrase("View matches","Voir les matchs")} ${leagueArrow}</button>
        <button class="btn ghost" data-go="stats" id="go-ceremony">${ic("trophy",18)} ${phrase("2026 Awards","Lauréats 2026")}</button></div>
    </div>
    <div class="crest-stage" role="group" tabindex="0" aria-label="${phrase("Rotate the crest by dragging or using arrow keys","Fais tourner le logo en glissant ou avec les flèches")}">
      <div class="crest-axis"><div class="spinner${rotationPaused?" paused":""}">${sides}<i class="front"></i><i class="back"></i></div></div>
    </div>
    <button id="spin-toggle" type="button"></button>
  </header>`;
}
function matchSpotlight(){
  const games=S.games, i=Math.max(0,games.findIndex(g=>g.id===featuredId)), g=games[i];
  if(!g)return `<p>${loaded?t("nogames"):t("loading")}</p>`;
  const team=(n)=>`<div class="club">${logoImage(teamLogoURL(g.teams[n]))||shirt(teamColor(g.teams[n],n),true)}<strong>${esc(teamLabel(g.teams[n]))}</strong></div>`;
  return `<header><h2>${i?phrase("Match result","Résultat du match"):phrase("Latest result","Dernier résultat")}</h2>
    <div class="turn"><button data-step="1" aria-label="${phrase("Older match","Match précédent")}" ${i===games.length-1?"disabled":""}>${ic("chevl")}</button>
    <button data-step="-1" aria-label="${phrase("Newer match","Match suivant")}" ${i===0?"disabled":""}>${ic("chevl")}</button></div></header>
    <div class="score-stage"><time>${esc(fd(g.date))}</time>
    <div class="clubs">${team(0)}<div><span>${phrase("Full time","Terminé")}</span>${matchLink(g,score(g,0)+" – "+score(g,1),"final-score")}</div>${team(1)}</div>
    <div>${competitionLink(g.type,matchTypeLabel(g))}</div></div>
    <footer>${matchLink(g,phrase("Match report","Fiche du match"),"report-link").replace("</a>",leagueArrow+"</a>")}${shareControl(g)}</footer>`;
}
function ranksPanel(){
  const keys=[["g",t("goals")],["a",t("assists")],["ga",phrase("G + A","B + PD")],["c",phrase("Clean sheets","Blanchissages")],["m",phrase("MOTM","HDM")]];
  const rows=topN(apps().filter(e=>inSeason(e.d,featuredSeason()?.id)),leaderMetric,5,false);
  const list=rows.map(r=>{
    const rank=rows.findIndex(other=>other[leaderMetric]===r[leaderMetric])+1;
    return `<li><b>${rank}</b><span class="portrait">${ic("user",18)}${logo(config("photo:"+nk(r.n)),"leader-photo")}</span><span>${playerLink(r.n)} ${posTag(nk(r.n))}</span><strong>${r[leaderMetric]}</strong></li>`;
  }).join("");
  return `<header><h2>${phrase("League leaders","Meneurs de la ligue")} · ${esc(featuredSeason()?.name||"")}</h2><button class="shortcut" data-go="leaders">${t("leaders")} ${leagueArrow}</button></header>
    <div class="rank-tabs">${keys.map(([key,label])=>`<button data-rank="${key}" aria-pressed="${key===leaderMetric}">${esc(label)}</button>`).join("")}</div>
    <ol>${list||phrase("No results this season yet.","Aucun résultat pour cette saison.")}</ol>`;
}
function recentPanel(){
  return `<header><h2>${phrase("Recent matches","Matchs récents")}</h2><button class="shortcut" data-go="games">${phrase("See all","Tout voir")} ${leagueArrow}</button></header>
  <ul>${S.games.slice(0,5).map(g=>`<li><a data-match-link="${esc(g.id)}" href="${esc(previewURL("match",String(g.id)))}">
    <time>${esc(fd(g.date))}</time><span>${esc(teamLabel(g.teams[0]))}</span>${crest(g.teams[0],0)}
    <b>${score(g,0)} – ${score(g,1)}</b>${crest(g.teams[1],1)}<span>${esc(teamLabel(g.teams[1]))}</span></a></li>`).join("")}</ul>`;
}
function winners26(){
  const winners=results26();
  if(!winners.length)return "";
  const cards=winners.map(a=>{
    const game=S.games.find(g=>String(g.id)===a.match);
    const title=a.player?fullName(a.player):game?game.teams.map(team=>teamLabel(team)).join(" vs "):awardName(a.category);
    return `<button class="award26" data-go="stats" data-result26="${esc(a.category)}">
      <span class="medal26">${a.player?leaguePortrait(a.player):ic("trophy",32)}</span>
      <span class="title26"><small>${awardName(a.category)}</small><strong>${esc(title)}</strong>
      ${game?`<span>${esc(fd(game.date))} · ${score(game,0)} – ${score(game,1)}</span>`:""}
      ${a.note?`<span>${esc(a.note)}</span>`:""}</span>${leagueArrow}</button>`;
  }).join("");
  return `<section class="winners26"><header>${ic("trophy",30)}<div><small>JFL &nbsp; / &nbsp; 2026</small>
    <h2>${phrase("Season winners","Lauréats de la saison")}</h2></div></header>
    <div class="gallery26">${cards}</div>
    <div class="controls26"><button type="button" data-step="-1" aria-label="${phrase("Previous","Précédent")}">←</button>
    <output aria-live="off"></output><button type="button" data-play></button>
    <button type="button" data-step="1" aria-label="${phrase("Next","Suivant")}">→</button></div></section>`;
}
function homeView(){
  return stadium()+J27.promo()+winners26()+managerInvite()+`<div class="league-grid">
    <section class="panel spotlight">${matchSpotlight()}</section>
    <section class="panel rankings">${ranksPanel()}</section>
    <section class="panel recent">${recentPanel()}</section>
    <section class="panel quiz">${playerQuiz()}</section>
  </div>`+latestMatchNews(S.games);
}
let crestYaw=0,crestPitch=0;
function bindCrest(stage){
  const axis=stage.querySelector(".crest-axis");
  let drag=null;
  function orient(yaw,pitch){
    crestYaw=yaw;crestPitch=Math.max(-60,Math.min(60,pitch));
    axis.style.transform=`rotateX(${crestPitch}deg) rotateY(${crestYaw}deg)`;
  }
  orient(crestYaw,crestPitch);
  stage.onpointerdown=e=>{
    if(drag||e.button!==0||!e.isPrimary)return;
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:crestYaw,pitch:crestPitch};
    stage.classList.add("turning");
  };
  stage.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const scale=180/stage.clientWidth;
    orient(drag.yaw+(e.clientX-drag.x)*scale,drag.pitch-(e.clientY-drag.y)*scale*.6);
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return;
    drag=null;
    stage.classList.remove("turning");
    if(!rotationPaused)orient(crestYaw,0);
  };
  stage.onkeydown=e=>{
    const delta={ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowDown:[0,-12],ArrowUp:[0,12]}[e.key];
    if(delta){e.preventDefault();orient(crestYaw+delta[0],crestPitch+delta[1])}
    if(e.key==="Home"){e.preventDefault();orient(0,0)}
  };
}
let stopAwards26=()=>{}, slide26=0, paused26=matchMedia("(prefers-reduced-motion: reduce)").matches;
function bindAwards26(view){
  stopAwards26();
  const rail=view.querySelector(".gallery26");
  if(!rail)return;
  const controls=rail.nextElementSibling, play=controls.querySelector("[data-play]");
  const cards=[...rail.children], reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.hidden=cards.length<2;
  let visible=false,timer;
  function schedule(){
    clearTimeout(timer);
    if(visible&&!paused26&&cards.length>1&&!document.hidden)
      timer=setTimeout(()=>show(slide26+1),4500);
  }
  function show(index,animate=true){
    slide26=(index+cards.length)%cards.length;
    cards.forEach((card,i)=>{
      card.inert=i!==slide26;
      card.style.transition=animate&&!reduced?"transform .55s ease":"none";
      card.style.transform="translateX(-"+slide26*100+"%)";
    });
    controls.querySelector("output").textContent=(slide26+1)+" / "+cards.length;
    play.textContent=paused26?phrase("Play","Lecture"):"Pause";
    schedule();
  }
  controls.onclick=e=>{
    const b=e.target.closest("button");
    if(!b)return;
    if(b===play)paused26=!paused26;
    show(slide26+Number(b.dataset.step||0));
  };
  let x,y;
  rail.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;clearTimeout(timer)};
  rail.ontouchend=e=>{
    const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
    if(Math.abs(dx)>Math.max(40,Math.abs(dy)))show(slide26+(dx<0?1:-1));
    else schedule();
  };
  rail.ontouchcancel=schedule;
  rail.onfocusin=()=>{paused26=true;show(slide26)};
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.4;
    schedule();
  },{threshold:.4});
  observer.observe(rail);
  document.addEventListener("visibilitychange",schedule);
  stopAwards26=()=>{
    clearTimeout(timer);
    observer.disconnect();
    document.removeEventListener("visibilitychange",schedule);
  };
  show(slide26,false);
}
function bindHome(view){
  bindAwards26(view);
  bindCrest(view.querySelector(".crest-stage"));
  function spinState(){
    const button=$("spin-toggle");
    view.querySelector(".spinner").classList.toggle("paused",rotationPaused);
    button.setAttribute("aria-label",rotationPaused?phrase("Rotate crest","Faire tourner le logo"):phrase("Pause rotation","Suspendre la rotation"));
    button.innerHTML=`<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor"><path d="${rotationPaused?"M5 3L17 10 5 17Z":"M5 4h3v12H5zM12 4h3v12h-3z"}"/></svg>`;
  }
  spinState();
  view.onclick=e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.id==="spin-toggle"){rotationPaused=!rotationPaused;spinState()}
    
    if(b.id==="challenges27")awardsPane="challenges";
    if(b.dataset.result26){awardsPane="ceremony"}
    if(b.id==="go-ceremony")awardsPane="ceremony";
    if(b.dataset.go==="leaders")sortKey=leaderMetric;
    if(b.dataset.rank){
      leaderMetric=b.dataset.rank;
      view.querySelector(".rankings").innerHTML=ranksPanel();
      view.querySelector(`[data-rank="${leaderMetric}"]`).focus({preventScroll:true});
    }
    if(b.dataset.step&&!b.closest(".controls26")){
      const index=Math.max(0,S.games.findIndex(g=>g.id===featuredId));
      featuredId=S.games[index+Number(b.dataset.step)]?.id;
      view.querySelector(".spotlight").innerHTML=matchSpotlight();
      view.querySelector(`[data-step="${b.dataset.step}"]`).focus({preventScroll:true});
    }
    playRound(b);
  };
}

// Move the horizontal section list without moving the page or changing sections.
function revealSection(rail,button=rail.querySelector(".on")){
  if(!button)return;
  const frame=rail.getBoundingClientRect(),item=button.getBoundingClientRect();
  if(item.left<frame.left+10)rail.scrollLeft+=item.left-frame.left-10;
  else if(item.right>frame.right-10)rail.scrollLeft+=item.right-frame.right+10;
}
function bindSectionRail(rail,offset){
  const prev=$("nav-prev"),next=$("nav-next");
  rail.setAttribute("aria-label",phrase("Site sections","Sections du site"));
  rail.querySelector(".on")?.setAttribute("aria-current","page");
  prev.setAttribute("aria-label",phrase("Scroll left","Défiler vers la gauche"));
  next.setAttribute("aria-label",phrase("Scroll right","Défiler vers la droite"));
  prev.innerHTML=next.innerHTML=ic("chevl",19);
  const update=()=>{
    const max=rail.scrollWidth-rail.clientWidth;
    prev.disabled=rail.scrollLeft<=1;
    next.disabled=rail.scrollLeft>=max-1;
    rail.style.setProperty("--fade-left",prev.disabled?"0px":"16px");
    rail.style.setProperty("--fade-right",next.disabled?"0px":"16px");
  };
  if(!rail.dataset.bound){
    rail.dataset.bound="1";
    rail.addEventListener("scroll",update,{passive:true});
    rail.addEventListener("wheel",e=>{
      if(e.ctrlKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
      if(e.deltaY>0?next.disabled:prev.disabled)return;
      e.preventDefault();
      rail.scrollLeft+=e.deltaY*(e.deltaMode===1?24:1);
    },{passive:false});
    rail.onkeydown=e=>{
      const b=e.target.closest("button");if(!b)return;
      const target={ArrowLeft:b.previousElementSibling,ArrowRight:b.nextElementSibling,Home:rail.firstElementChild,End:rail.lastElementChild}[e.key];
      if(!target)return;
      e.preventDefault();target.focus({preventScroll:true});revealSection(rail,target);
    };
    const page=direction=>{
      const frame=rail.getBoundingClientRect(),items=[...rail.children].map(el=>el.getBoundingClientRect());
      const item=direction>0?items.find(r=>r.right>frame.right-12):items.reverse().find(r=>r.left<frame.left+12);
      const shift=item?(direction>0?item.left-frame.left-10:item.right-frame.right+10):0;
      rail.scrollBy({left:Math.abs(shift)>30?shift:direction*frame.width*.75,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    };
    prev.onclick=()=>page(-1);next.onclick=()=>page(1);
    new ResizeObserver(()=>{revealSection(rail);update()}).observe(rail);
    document.fonts.ready.then(()=>{revealSection(rail);update()});
  }
  rail.scrollLeft=offset;
  const key=tab+"-"+LANG+"-"+isAdmin;
  if(rail.dataset.active!==key){rail.dataset.active=key;revealSection(rail)}
  update();
}
