function managerFace(p){
  if(!p?.name)return "";
  const photo=config("photo:"+nk(p.name),"");
  const initials=p.name.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("");
  return `<span class="mg-face" aria-hidden="true" data-initials="${esc(initials)}">${photo?logo(photo,"leader-photo"):""}</span>`;
}
function managerInvite(){
  if(!loaded)return "";
  careerLoad();
  const c=careerState,l=phrase,active=c&&!c.ended;
  const next=active&&c.fixtures[c.round]?.find(pair=>pair.includes("jfl"))?.find(id=>id!=="jfl");
  return `<section class="mg-invite"><img src="/assets/jfl.webp" alt=""><div><small>JFL FC · ${t("manager")}</small>
    <strong>${next?esc("JFL FC vs "+careerClub(c,next)):active?l("Your season recap","Ton bilan de saison"):l("Who makes your starting XI?","Qui sera dans ton onze ?")}</strong>
    <span>${active?l("Round ","Ronde ")+c.round+" / "+c.fixtures.length+" · "+careerMoney(c.balance):l("Build a squad, make live substitutions and chase promotion.","Compose ton équipe, fais tes changements en direct et vise la montée.")}</span></div>
    <button class="btn" data-go="manager">${active?l("Continue career","Reprendre la carrière"):l("Manage JFL FC","Diriger le JFL FC")} →</button></section>`;
}
function managerGoals(c){
  const l=phrase;
  const results=c.matches.filter(m=>m.ids.includes("jfl")&&!m.friendly).map(m=>{
    const i=m.ids.indexOf("jfl");return [m.goals[i],m.goals[1-i]];
  });
  let streak=0,best=0;
  for(const [a,b] of results){streak=a>b?streak+1:0;best=Math.max(best,streak)}
  const goals=[
    [l("Winning streak","Victoires de suite"),best,3],
    [l("Clean sheets","Blanchissages"),results.filter(([,b])=>b===0).length,3],
    [l("League goals","Buts en ligue"),results.reduce((s,[a])=>s+a,0),20]
  ];
  return `<section class="card mg-goals"><div><h2>${l("Season challenges","Défis de saison")}</h2>
    <button class="btn ghost" data-switch="career" data-value="squad">${l("Edit XI","Modifier le onze")} →</button></div>
    <div>${goals.map(([label,value,max])=>`<div class="${value>=max?"done":""}"><span>${value>=max?"✓ ":""}${label}</span><strong>${value} / ${max}</strong><progress aria-label="${label}" value="${Math.min(value,max)}" max="${max}"></progress></div>`).join("")}</div></section>`;
}
function managerFit(p,pos){
  return p.pos===pos?0:p.positions?.includes(pos)?1:POS[p.pos]===POS[pos]?2:3;
}
function managerStatus(p,c){
  return p.injury>0?phrase("Injured","Blessé"):p.suspension>0?phrase("Suspended","Suspendu"):!careerAvailable(p,c)?phrase("Called up","En sélection"):Math.round(p.fitness)+"%";
}
function managerSnapshot(c){
  const {formation,mentality,press,selection}=c;
  return {formation,mentality,press,selection:[...selection]};
}
function managerMove(c,slot,id){
  if(c.ended||!careerShape[c.formation][slot])return false;
  const xi=careerBuildXI(c,c.players,c.formation,c.selection);
  const target=xi.find(r=>r.slot===slot)?.p,source=xi.find(r=>r.p.id===id);
  if(id&&!c.players.some(p=>p.id===id&&careerAvailable(p,c)))return false;
  if(source?.slot===slot&&c.selection[slot]===id)return false;
  c.undoXI=managerSnapshot(c);
  if(source&&source.slot!==slot)c.selection[source.slot]=target?.id||"";
  c.selection[slot]=id;
  // Keep the other automatic picks steady if the displaced starter would reshuffle them.
  if(id&&!source){
    const projected=careerBuildXI(c,c.players,c.formation,c.selection);
    for(const row of xi){
      if(row.slot!==slot&&!c.selection[row.slot]&&projected.find(r=>r.slot===row.slot)?.p.id!==row.p.id)c.selection[row.slot]=row.p.id;
    }
  }
  return true;
}
function finishMove(c,slot,id){
  if(!managerMove(c,slot,id))return;
  careerSave();render();
  const b=document.querySelector(`.starter[data-value="${slot}"]`);
  b?.focus({preventScroll:true});b?.classList.add("just-moved");
}
function managerTools(c,xi){
  const l=phrase,disabled=c.ended?"disabled":"";
  const fit=xi.filter(r=>managerFit(r.p,r.position)<2).length;
  const avg=xi.length?Math.round(xi.reduce((n,r)=>n+careerRating(r.p),0)/xi.length):0;
  return `<div class="mg-tools"><span>${avg} OVR · ${fit}/11 ${l("in position","à leur poste")}</span>
    <button data-plan="undo" ${!c.undoXI?"disabled":disabled}>↶ ${l("Undo","Annuler")}</button>
    <button data-plan="rotate" ${disabled}>${l("Fresh XI","Onze reposé")}</button>
    <button data-plan="store" ${disabled}>${l("Save preset","Mémoriser")}</button>
    ${c.presetXI?`<button data-plan="restore" ${disabled}>${l("Load","Charger")} ${esc(c.presetXI.formation)}</button>`:""}</div>`;
}
function useManagerTool(c,action){
  if(c.ended)return;
  if(action==="store"){
    if(c.presetXI&&!confirm(phrase("Replace saved tactics and XI?","Remplacer la tactique et le onze mémorisés ?")))return;
    c.presetXI=managerSnapshot(c);
    toast(phrase("Tactics and XI saved","Tactique et onze mémorisés"));
  }else if(action==="undo"||action==="restore"){
    const preset=action==="undo"?c.undoXI:c.presetXI;
    if(!preset)return;
    c.undoXI=action==="undo"?null:managerSnapshot(c);
    Object.assign(c,preset,{selection:preset.selection.map(id=>c.players.some(p=>p.id===id)?id:"")});
  }else if(action==="rotate"){
    c.undoXI=managerSnapshot(c);
    const pool=c.players.filter(p=>careerAvailable(p,c));
    c.selection=careerShape[c.formation].map(pos=>{
      const rank=p=>p.fitness*.65+careerRating(p)*.35-[0,3,12,30][managerFit(p,pos)];
      pool.sort((a,b)=>rank(b)-rank(a));
      return pool.shift()?.id||"";
    });
  }else return;
  careerSave();render();
}
function careerAssignSlot(c,slot,benchId){
  const l=phrase,shape=careerShape[c.formation],pos=shape[slot];
  const xi=careerBuildXI(c,c.players,c.formation,c.selection);
  const bench=c.players.find(p=>p.id===benchId),starter=xi.find(r=>r.slot===slot)?.p;
  if(!bench&&!pos)return;
  const target=bench||starter;
  const candidates=bench?shape.map((role,i)=>({role,i,p:xi.find(r=>r.slot===i)?.p,fit:managerFit(bench,role)})):
    c.players.filter(p=>p!==starter).map(p=>({p,role:p.pos,i:xi.find(r=>r.p.id===p.id)?.slot,fit:managerFit(p,pos)}));
  candidates.sort((a,b)=>Number(!!b.p&&careerAvailable(b.p,c))-Number(!!a.p&&careerAvailable(a.p,c))||a.fit-b.fit||(!bench?careerRating(b.p)-careerRating(a.p):a.i-b.i));
  const dialog=careerModal(bench?l("Choose a position","Choisis un poste"):pos+" · "+l("Choose a starter","Choisis un titulaire"),
    `<div class="mg-target">${target?managerFace(target)+`<strong>${esc(target.name)}</strong><button data-profile="${esc(target.id)}">${l("Profile","Profil")}</button>`:""}
    ${!bench&&!c.ended&&(starter||c.selection[slot])?`<button data-auto>${c.selection[slot]?l("Use auto","Mode auto"):l("Lock starter","Verrouiller")} </button>`:""}</div>
    ${bench?"":`<div class="mg-filters"><input type="search" aria-label="${t("searchp")}" placeholder="${t("searchp")}"><select aria-label="${t("players")}"><option value="">${t("players")}</option><option value="bench">${l("Reserves","Réservistes")}</option><option value="fit">${pos} · ${t("natural")}</option><option value="fitness">${l("Fitness","Condition")}</option></select></div>`}
    <div class="mg-picks"></div>`);
  dialog.classList.add("mg-modal");
  const search=dialog.querySelector("input"),filter=dialog.querySelector("select"),results=dialog.querySelector(".mg-picks");
  function draw(){
    const mode=filter?.value;
    const rows=candidates.map((r,index)=>({...r,index})).filter(({p,i,fit})=>bench||clubSearchKey(p.name+" "+fullName(p.name)).includes(clubSearchKey(search.value))&&(mode!=="bench"||i==null)&&(mode!=="fit"||fit<2));
    if(mode==="fitness")rows.sort((a,b)=>b.p.fitness-a.p.fitness);
    results.innerHTML=rows.map(({p,i,role,fit,index})=>{
      const unavailable=!bench&&!careerAvailable(p,c);
      const status=bench?role:unavailable?managerStatus(p,c):i==null?l("Sub","Banc"):l("Swap","Échange")+" · "+shape[i];
      return `<div><button data-pick="${index}" ${unavailable||c.ended?"disabled":""}>${p?managerFace(p):"+"}
        <span>${esc(p?.name||l("Vacant","Libre"))}<small>${p?esc(p.pos)+" · "+careerRating(p)+" OVR · "+managerStatus(p,c):""}</small></span>
        <b class="${fit<2?"fits":""}">${status}${fit<2?" ✓":""}</b></button>
        ${p?`<button data-profile="${esc(p.id)}" aria-label="${l("Profile","Profil")} · ${esc(p.name)}">${ic("user",17)}</button>`:""}</div>`;
    }).join("")||`<p>${l("No results","Aucun résultat")}</p>`;
  }
  if(search){search.oninput=filter.onchange=draw;if(matchMedia("(pointer:fine)").matches)search.focus()}
  draw();
  dialog.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.profile){careerPlayerFrom="squad";careerPlayerId=b.dataset.profile;careerTab="player";dialog.close();render();return}
    if(c.ended)return;
    if(b.hasAttribute("data-auto")){dialog.close();finishMove(c,slot,c.selection[slot]?"":starter?.id||"");return}
    const row=candidates[b.dataset.pick];if(!row)return;
    dialog.close();finishMove(c,bench?row.i:slot,bench?bench.id:row.p.id);
  });
}

function bindDugout(view,c){
  const board=view.querySelector(".squad-board");
  if(!board)return;
  const filter=board.querySelector(".mg-find");
  filter.oninput=()=>{
    const q=clubSearchKey(filter.value);
    for(const row of board.querySelectorAll(".mg-bench-row")){
      const p=c.players.find(p=>p.id===row.dataset.bench);
      row.hidden=!clubSearchKey(p.name+" "+fullName(p.name)+" "+p.positions.join(" ")).includes(q);
    }
  };
  if(c.ended)return;
  const form=board.querySelector('[data-career-form="tactics"]');
  const preview=()=>{
    const draft={...c,...Object.fromEntries(new FormData(form))};
    const xi=careerBuildXI(draft,draft.players,draft.formation,draft.formation===c.formation?c.selection:[]);
    board.querySelector(".mg-power").innerHTML=managerPower(draft,xi);
    for(const b of board.querySelectorAll("[data-strategy]"))b.setAttribute("aria-pressed",String(b.dataset.strategy===draft.mentality&&b.dataset.press===draft.press));
  };
  form.addEventListener("change",preview);
  board.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(b?.dataset.strategy){
      form.elements.mentality.value=b.dataset.strategy;form.elements.press.value=b.dataset.press;
      preview();form.requestSubmit();return;
    }
    if(b?.dataset.plan)useManagerTool(c,b.dataset.plan);
    if(b?.dataset.reserve)careerAssignSlot(c,null,b.dataset.reserve);
  });
  board.addEventListener("pointerdown",e=>{
    const source=e.target.closest("[data-drag-player]");
    const id=source?.dataset.dragPlayer;
    if(!id||source.disabled||!e.isPrimary||e.button!==0)return;
    const p=c.players.find(x=>x.id===id);
    if(!p||!careerAvailable(p,c))return;
    const pointer=e.pointerId;
    let ghost,over,raf,x=e.clientX,y=e.clientY;
    function track(){
      if(!ghost)return;
      const target=document.elementFromPoint(x,y)?.closest(".starter,.mg-bench-row");
      if(over!==target){over?.classList.remove("mg-drop");over=target;over?.classList.add("mg-drop")}
      const top=document.querySelector("#view")?.getBoundingClientRect().top;
      if(y<100&&top<0)window.scrollBy({top:-12,behavior:"instant"});
      else if(y>innerHeight-70)window.scrollBy({top:12,behavior:"instant"});
      raf=requestAnimationFrame(track);
    }
    function move(ev){
      if(ev.pointerId!==pointer)return;
      x=ev.clientX;y=ev.clientY;
      if(!ghost){
        if(Math.hypot(x-e.clientX,y-e.clientY)<6)return;
        source.setPointerCapture(pointer);
        ghost=document.createElement("div");ghost.className="mg-ghost";
        ghost.innerHTML=managerFace(p)+esc(p.name);document.body.append(ghost);
        board.classList.add("mg-dragging");track();
      }
      ghost.style.transform=`translate(${x}px,${y}px) translate(-50%,-125%)`;
    }
    function finish(ev){
      if(ev.pointerId!=null&&ev.pointerId!==pointer)return;
      window.removeEventListener("pointermove",move);
      window.removeEventListener("pointerup",finish);
      window.removeEventListener("pointercancel",finish);
      window.removeEventListener("blur",finish);
      if(!ghost)return;
      cancelAnimationFrame(raf);ghost.remove();board.classList.remove("mg-dragging");over?.classList.remove("mg-drop");
      if(ev.type!=="pointerup"||!board.isConnected)return;
      const stop=click=>{click.preventDefault();click.stopImmediatePropagation()};
      board.addEventListener("click",stop,{capture:true,once:true});
      setTimeout(()=>board.removeEventListener("click",stop,true),0);
      const drop=document.elementFromPoint(ev.clientX,ev.clientY)?.closest(".starter,.mg-bench-row");
      if(!drop||!board.contains(drop)||drop===source)return;
      if(drop.matches(".starter"))finishMove(c,Number(drop.dataset.value),id);
      else if(source.matches(".starter"))finishMove(c,Number(source.dataset.value),drop.dataset.bench);
    }
    window.addEventListener("pointermove",move);
    window.addEventListener("pointerup",finish);
    window.addEventListener("pointercancel",finish);
    window.addEventListener("blur",finish);
  });
}

function managerPower(c,xi){
  const {off,def}=careerLinePower(c,xi,"jfl");
  const stat=(label,v)=>`<label>${label} <b>${Math.round(v)}</b><meter min="0" max="100" value="${Math.max(0,Math.min(100,v))}"></meter></label>`;
  return stat(phrase("Attack","Attaque"),off)+stat(phrase("Defence","Défense"),def);
}
function managerStrategies(c,xi){
  const l=phrase;
  return `<div class="mg-power">${managerPower(c,xi)}</div>
    <div class="mg-strategy">${[["cautious","low",l("Hold the lead","Protéger")],["balanced","medium",l("Balanced","Équilibre")],["attack","high",l("Chase a goal","Attaquer")]].map(([m,p,label])=>`<button data-strategy="${m}" data-press="${p}" aria-pressed="${c.mentality===m&&c.press===p}" ${c.ended?"disabled":""}>${label}</button>`).join("")}</div>`;
}
function managerStar(report){
  const top=(report.box||[]).filter(p=>p.min>0&&Number.isFinite(p.rating)).sort((a,b)=>b.rating-a.rating||b.g-a.g||b.a-a.a)[0];
  if(!top)return "";
  return `<div class="mg-star"><div><small>★ ${phrase("Player of the match","Joueur du match")}</small>${careerPlayer(top)}</div>
    <span>${top.g} ${phrase("G","B")} · ${top.a} ${phrase("A","PD")}${top.saves?" · "+top.saves+" "+phrase("saves","arrêts"):""}</span>${scoreTag(top.rating)}</div>`;
}
function subFaces(container,players){
  for(const select of container.querySelectorAll("select")){
    const preview=document.createElement("span");
    select.before(preview);
    const update=()=>preview.innerHTML=managerFace(players.find(p=>p.id===select.value));
    select.addEventListener("change",update);update();
  }
}
