// All lineup views use the same four lines. A name never determines a player's position.
function tacticalRows(lineup){
  const order={LW:-2,LM:-2,LB:-2,RW:2,RM:2,RB:2};
  return ["att","mid","def","gk"].map(group=>lineup.filter(p=>POS[p.pos]===group)
    .sort((a,b)=>(order[a.pos]||0)-(order[b.pos]||0)||a.slot-b.slot));
}
function tacticsField(rows,content,id=""){
  return `<div class="tactics-field" ${id?`id="${id}" tabindex="-1"`:""}>${PLINES}
    ${tacticalRows(rows).map(line=>`<div class="tactics-line" style="--line:${line.length||1}">${line.map(content).join("")}</div>`).join("")}</div>`;
}
function careerLineupMaps(names,lineups,links=true){
  return `<div class="career-lineup-maps">${lineups.map((line,i)=>`<section><h3>${esc(names[i])}</h3>
    ${line.length?tacticsField(line,row=>`<div class="map-player" title="${esc(row.name)}"><b>${esc(row.pos)}</b>
      ${links?careerPlayer(row):`<span>${managerFace(row)}${esc(row.name)}</span>`}
      ${Number.isFinite(row.rating)?scoreTag(row.rating):""}</div>`):phrase("Lineup unavailable","Composition indisponible")}</section>`).join("")}</div>`;
}
function squadBoard(c,xi,forms){
  const lineup=careerShape[c.formation].map((pos,slot)=>({slot,pos,player:xi.find(row=>row.slot===slot)?.p}));
  const pitch=tacticsField(lineup,({pos,slot,player:p})=>{
    const label=p?.name||phrase("Vacant","Libre"),fitness=p?Math.round(p.fitness):0;
    const cover=c.selection[slot]&&p?.id!==c.selection[slot];
    const icon=p?.original?logo(config("photo:"+nk(p.name)),"leader-photo"):"";
    const jersey=shirt(pos==="GK"?"#5ddfc2":c.kit.home,true,undefined,c.kit.style,c.kit.trim);
    return `<button type="button" class="starter" data-drag-player="${esc(p?.id||"")}" data-career="focus-slot" data-value="${slot}"
      title="${esc(pos+" · "+label+" · "+fitness+"%")}" aria-label="${esc(pos+" · "+label)}">
      <span class="kit-icon">${jersey}${icon}<b>${p?careerRating(p):"+"}</b></span>
      <span class="starter-name">${esc(label)}</span><small style="color:${PCOL[POS[pos]]}">${pos}${cover?" ↻":p&&managerFit(p,pos)>1?" !":c.selection[slot]?" •":""}</small>
      <i style="--fitness:${fitness}%;--energy:${fitness>=75?"#67efb5":fitness>=55?"#ffd268":"#ff7979"}"></i>
    </button>`;
  },"career-lineup-pitch");
  const options=values=>values.map(([id,en,fr])=>[id,phrase(en,fr)]);
  const tactics=careerForm("tactics",careerLabel("Formation",careerChoose("formation",Object.keys(careerShape).map(x=>[x,x]),c.formation))+
    careerLabel(phrase("Mentality","Mentalité"),careerChoose("mentality",options([["cautious","Cautious","Prudente"],["balanced","Balanced","Équilibrée"],["attack","Attacking","Offensive"]]),c.mentality))+
    careerLabel(phrase("Pressing","Pression"),careerChoose("press",options([["low","Low block","Bloc bas"],["medium","Mid block","Bloc médian"],["high","High press","Pression haute"]]),c.press)),
    phrase("Apply tactics","Appliquer la tactique"));
  const bench=c.players.filter(p=>!xi.some(r=>p.id===r.p.id)).sort((a,b)=>Number(careerAvailable(b,c))-Number(careerAvailable(a,c))||careerRating(b)-careerRating(a));
  const fit=xi.length?Math.round(xi.reduce((v,r)=>v+r.p.fitness,0)/xi.length):0;
  return `<div class="squad-board">
    <section class="card"><div class="tactics-title"><h2>${phrase("Starting XI","Onze de départ")}</h2>
    <b>${c.formation}</b><span>${fit}% · ${phrase("Fitness","Condition")}</span></div>
    ${managerTools(c,xi)}<p class="hint">${phrase("Drag to swap or tap to choose. ! Out of position · ↻ Cover · • Locked","Glisse pour échanger ou touche pour choisir. ! Hors poste · ↻ Remplaçant · • Verrouillé")}</p>${pitch}
    <div class="manager-actions">${careerAction("lock-xi",phrase("Lock projected XI","Verrouiller le onze"),!xi.length)}
      ${careerAction("auto-xi",phrase("Clear manual picks","Revenir en automatique"),!c.selection.some(Boolean))}</div>
    </section>
    <div class="squad-side"><section class="card"><h2>${phrase("Tactics","Tactique")}</h2>${managerStrategies(c,xi)}${tactics}</section>
    <section class="card bench"><h2>${phrase("Reserves","Réservistes")} · ${bench.length}</h2>
    <input class="mg-find" type="search" aria-label="${t("searchp")}" placeholder="${phrase("Search name or position","Nom ou poste")}">
    <p class="hint">${phrase("Drag ↔ to the pitch or tap it to pick a position.","Glisse ↔ sur le terrain ou touche-le pour choisir un poste.")}</p>
    <div class="bench-list">${bench.map(p=>`<div class="mg-bench-row" data-bench="${esc(p.id)}"><span>${careerPlayer(p)}
    <small>${p.pos} · ${careerRating(p)} OVR · ${managerStatus(p,c)}</small></span>
    ${scoreTag(forms.get(p.id)?.mean)}<button type="button" data-reserve="${esc(p.id)}" data-drag-player="${esc(p.id)}" ${!careerAvailable(p,c)||c.ended?"disabled":""} aria-label="${phrase("Choose position","Choisir un poste")} · ${esc(p.name)}">↔</button></div>`).join("")}</div></section></div></div>`;
}

function managerTabs(){
  const fr=["Club","Messages","Progression","Effectif","Entraînement","Calendrier","Classement","Recrutement","Sélections","Anciens","Réglages"];
  return careerTabs.map(([id,label],i)=>[id,phrase(label,fr[i])]);
}
function startingRows(report){
  return report.ids.map(id=>(report.box||[]).filter(row=>row.club===id&&row.starts).map(row=>({...row})));
}
function matchStage(){
  return `<div class="match-stage"><canvas width="1000" height="650" role="img" aria-label="${phrase("Animated match","Match animé")}"></canvas>
    <div class="action-strip" aria-live="polite"></div></div>`;
}
function motionControls(){
  return `<div class="motion-controls"><button type="button" class="btn ghost" data-pause>Pause</button>
    <button type="button" class="btn ghost" data-speed aria-label="${phrase("Playback speed","Vitesse de lecture")}">1×</button></div>`;
}
function careerShowMatch(report,bulk){
  $("career-replay")?.close();
  const dialog=careerModal(bulk?phrase("Last result","Dernier résultat"):phrase("Highlights","Temps forts"),
    `<div class="replay-score"><span>${esc(report.names[0])}</span><strong data-replay-score>0–0</strong><span>${esc(report.names[1])}</span></div>
    <div class="match-theatre"><div>${matchStage()}<div class="replay-controls"><b data-replay-clock>${phrase("Kickoff","Coup d’envoi")}</b>
    ${motionControls()}<button class="btn ghost" data-replay-skip>${phrase("Skip","Passer")}</button>
    <button class="btn" data-replay-report hidden>${phrase("Match report","Fiche du match")}</button></div></div>
    <div class="replay-aside"><div data-replay-metrics></div>
    <label class="highlight-count">${phrase("Highlights","Temps forts")} <b data-replay-count></b>
    <progress value="0" max="${report.events?.length||1}"></progress></label><ol class="replay-feed"></ol></div></div>`);
  dialog.id="career-replay";dialog.classList.add("career-wide","theatre");
  const find=s=>dialog.querySelector(s),feed=find(".replay-feed"),goals=[0,0];
  const events=report.events||[];
  const animator=new MatchAnimator(dialog,report.names);
  let cursor=0;
  find("[data-replay-count]").textContent="0 / "+events.length;
  function add(event){
    cursor++;
    find("[data-replay-count]").textContent=cursor+" / "+events.length;
    find("progress").value=cursor;
    const side=report.ids.indexOf(event.club);
    if((!event.kind||event.kind==="goal")&&side>=0)goals[side]++;
    const li=document.createElement("li");
    li.innerHTML=eventCaption(event,report.names[side]);feed.prepend(li);feed.scrollTop=0;
    find("[data-replay-score]").textContent=goals.join(" – ");
    find("[data-replay-clock]").textContent=event.minute+"′";
  }
  function finish(){
    animator.stop();
    find(".highlight-count").hidden=true;
    while(cursor<events.length)add(events[cursor]);
    find("[data-replay-score]").textContent=report.goals.join(" – ");
    find("[data-replay-clock]").textContent=report.forfeit?phrase("Forfeit","Forfait"):phrase("Full time","Terminé")+" · 90′";
    find(".motion-controls").hidden=true;
    find("[data-replay-skip]").hidden=true;find("[data-replay-report]").hidden=false;
    const shots=report.box?.length?report.ids.map(id=>report.box.filter(r=>r.club===id).reduce((n,r)=>n+(r.shots||0),0)):null;
    find("[data-replay-metrics]").innerHTML=careerMatchMetrics(report.names,report.xg,shots);
    animator.reset(startingRows(report),90);
    animator.caption.textContent=phrase("Starting lineups","Compositions de départ");
  }
  dialog.addEventListener("close",()=>{animator.stop();if(tab==="manager"&&careerState)careerDecision(careerState)},{once:true});
  find("[data-replay-skip]").onclick=finish;
  find("[data-replay-report]").onclick=()=>{dialog.close();careerOpenMatch(report)};
  animator.play(startingRows(report),report.ids,events,add,finish);
}
function eventCaption(e,team){
  const goal=(!e.kind||e.kind==="goal");
  return `<time>${e.minute}′</time><div><small>${esc(team||"")}</small><span class="${goal?"goal":""}">${e.scorer&&e.kind!=="forfeit"?managerFace({name:e.scorer}):""}${esc(careerEventText(e))}</span></div>`;
}

function liveLayout(tactics){
  return `<div data-live-score></div><div class="match-theatre">
    <div><div data-live-pitch>${matchStage()}</div>
    <div class="manager-actions action-buttons">
      <button class="btn" data-step>${phrase("Play 15 min","Jouer 15 min")}</button>
      <button class="btn ghost" data-run>Auto</button>${motionControls()}
      <button class="btn ghost" data-finish>${phrase("Sim to end","Simuler la fin")}</button>
      <button class="btn" data-live-report hidden>${phrase("Match report","Fiche du match")}</button>
    </div></div>
    <div class="replay-aside"><div data-live-metrics></div><div class="live-tactics">
      <label>${phrase("Mentality","Mentalité")} ${careerChoose("mentality",[["cautious",phrase("Cautious","Prudente")],["balanced",phrase("Balanced","Équilibrée")],["attack",phrase("Attacking","Offensive")]],tactics.mentality)}</label>
      <label>${phrase("Pressing","Pression")} ${careerChoose("press",[["low",phrase("Low","Basse")],["medium",phrase("Medium","Moyenne")],["high",phrase("High","Haute")]],tactics.press)}</label>
    </div><div data-live-sub></div><ol class="replay-feed" data-live-events></ol></div>
  </div><details class="live-sheets"><summary>${phrase("Team sheets","Compositions")}</summary><div data-live-lines></div></details>`;
}
