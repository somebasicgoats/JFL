// Lineups remain local until the existing personal or league save is used.
function pitchHTML(tm,lineup=LU[tm],readOnly=false){
  const formation=FORM[lineup.f];
  return `<div class="pitch squad${formation.some(([p])=>p==="CAM")?" five-lines":""}">${PLINES}${formation.map((slot,i)=>{
    const [pos,x,y]=slotLocation(slot,formation),name=lineup.s[i];
    const label=esc([pos,name&&fullName(name),phrase("Choose player","Choisir un joueur")].filter(Boolean).join(" · "));
    return `<div class="slot" style="left:${x}%;top:${y}%;--role-color:${PCOL[POS[pos]]}">
      ${name?cardHTML(name,false,pos==="GK"?"keeper":"field"):`<button type="button" class="vacancy" data-slot="${i}" aria-label="${label}" tabindex="-1">+</button>`}
      ${readOnly?`<span class="pick-slot">${pos}</span>`:`<button type="button" class="pick-slot" aria-label="${label}" aria-haspopup="dialog" data-slot="${i}">${pos} <span>⌄</span></button>`}</div>`;
  }).join("")}</div>`;
}
function clubSearchKey(value){
  return nk(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
}
function slotCandidates(lineup,position){
  const used=new Map(Object.entries(lineup.s).filter(([,n])=>n).map(([i,n])=>[nk(n),Number(i)]));
  return names().filter(n=>n&&!isNA(n)).map(name=>{
    const key=nk(name),primary=primaryOf(key);
    const positions=[...new Set([primary,...(S.pos[key]?.positions||[])])].filter(p=>Object.hasOwn(POS,p));
    const fit=primary===position?0:positions.includes(position)?1:positions.some(p=>POS[p]===POS[position])?2:3;
    return {name,positions,fit,slot:used.get(key),rating:cardRatings(name,position==="GK"?"keeper":"field").ov,
      search:clubSearchKey(fullName(name)+" "+name)};
  }).sort((a,b)=>a.fit-b.fit||b.rating-a.rating||a.name.localeCompare(b.name));
}
function openSlot(index,lineup=LU[JT],onPick=null){
  const formation=FORM[lineup.f],pos=formation[index][0],current=lineup.s[index];
  const options=slotCandidates(lineup,pos),l=phrase;
  const dialog=document.createElement("dialog");
  dialog.className="club-picker";dialog.setAttribute("aria-labelledby","slot-heading");
  dialog.style.setProperty("--role-color",PCOL[POS[pos]]);
  dialog.innerHTML=`<header><b>${pos}</b><div><small>${t("g_"+POS[pos])} · ${esc(lineup.f)}</small><h2 id="slot-heading">${l("Choose a player","Choisir un joueur")}</h2></div>
    <button data-dismiss aria-label="${l("Close","Fermer")}">${ic("x",21)}</button></header>
    ${current?`<div class="club-current">${leaguePortrait(current)}<strong>${esc(fullName(current))}</strong><button data-empty>${l("Remove","Retirer")}</button></div>`:""}
    <div class="club-filter"><input type="search" aria-label="${t("searchp")}" placeholder="${t("searchp")}" autocomplete="off" autofocus>
    <select aria-label="${l("Position filter","Filtre par poste")}"><option value="">${l("All players","Tous les joueurs")}</option>
    <option value="natural">${pos} · ${t("natural")}</option>${Object.keys(PCOL).map(k=>`<option value="${k}">${t("g_"+k)}</option>`).join("")}</select></div>
    <div class="club-results"></div>`;
  const list=dialog.querySelector(".club-results"),search=dialog.querySelector("input"),filter=dialog.querySelector("select");
  function update(){
    const query=clubSearchKey(search.value),group=filter.value;
    let last=-1;
    list.innerHTML=options.map(({name,positions,fit,slot,rating,search},i)=>{
      if(slot===index||!search.includes(query)||group&&!(group==="natural"?fit<2:positions.some(p=>POS[p]===group)))return "";
      const title=last===fit?"":`<h3>${[l("Primary position","Poste principal"),l("Secondary position","Poste secondaire"),t("g_"+POS[pos]),t("others")][fit]}</h3>`;
      last=fit;
      return title+`<button data-candidate="${i}">${leaguePortrait(name)}<span><strong>${esc(fullName(name))}</strong>
        <small>${positions.map(p=>`<b style="color:${PCOL[POS[p]]}">${p}</b>`).join(" ")||"—"}</small></span>
        ${slot!=null?`<em>${current?l("Swap","Échanger"):l("Move","Déplacer")} · ${formation[slot][0]}</em>`:""}<b>${rating}</b></button>`;
    }).join("")||`<p>${l("No matching players.","Aucun joueur trouvé.")}</p>`;
    list.scrollTop=0;
  }
  function choose(player){
    if(player?.slot!=null){
      if(current)lineup.s[player.slot]=current;
      else delete lineup.s[player.slot];
    }
    if(player)lineup.s[index]=player.name;
    else delete lineup.s[index];
    lineup.t=1;dialog.close();
    if(onPick){onPick(index);return}
    render();
    document.querySelector(`.pick-slot[data-slot="${index}"]`)?.focus({preventScroll:true});
  }
  search.oninput=filter.onchange=update;
  dialog.onclick=e=>{
    const b=e.target.closest("button");
    if(b?.hasAttribute("data-dismiss")||e.target===dialog)dialog.close();
    else if(b?.hasAttribute("data-empty"))choose(null);
    else if(b?.dataset.candidate!=null)choose(options[b.dataset.candidate]);
  };
  dialog.onclose=()=>dialog.remove();
  if(matchMedia("(pointer:coarse)").matches){search.autofocus=false;dialog.querySelector("[data-dismiss]").autofocus=true}
  update();$("view").append(dialog);dialog.showModal();
}

let adminSection="players";
function organizeAdmin(view){
  const l=phrase;
  const groups=[
    ["players",t("players"),"users","#ap-sel,[data-directory]"],
    ["teams",l("Teams & groups","Équipes et groupes"),"ball","#team-editor,[data-league-form=group]"],
    ["league",l("League & seasons","Ligue et saisons"),"trophy","[data-league-form=league-name],[data-league-form=season]"],
    ["points",l("Award points","Points des prix"),"star","#spt,[data-league-form=points]"],
    ["accounts",l("Accounts & access","Comptes et accès"),"user","#rename-form"],
    ["manager",t("manager"),"wand","[data-league-form=career-roster],[data-career-admin-output]"],
    ["setup",l("Database","Base de données"),"bars","#setup-sql"]
  ];
  const cards=[...view.children];
  for(const card of cards){
    const match=groups.find(([, , ,selector])=>card.matches(selector)||card.querySelector(selector));
    card.dataset.panel=match?.[0]||(card.matches("details")?"accounts":"players");
  }
  const area=document.createElement("div");
  area.className="admin-area";
  area.innerHTML=`<div class="admin-heading"><div><small>${esc(config("league-name",t("app")))}</small><h1>Administration</h1></div>
    <button class="btn" data-go="add">+ ${l("Add match","Ajouter un match")}</button></div>
    <label class="admin-jump">${l("Manage","Gérer")}<select>${groups.map(([id,name])=>`<option value="${id}">${esc(name)}</option>`).join("")}</select></label>
    <div class="admin-layout"><div class="admin-menu">${groups.map(([id,name,icon])=>`<button data-section="${id}">${ic(icon,17)} ${esc(name)}</button>`).join("")}</div>
    <div class="admin-body"></div></div>`;
  const body=area.querySelector(".admin-body"),menu=area.querySelector(".admin-menu");
  body.append(...cards);view.append(area);
  cards.unshift(membershipPanel(body));
  const jump=area.querySelector(".admin-jump select");
  jump.onchange=()=>display(jump.value);
  const access=document.createElement("div");
  access.dataset.panel="accounts";cards.push(access);body.append(access);
  function display(id){
    jump.value=id;
    if(id==="accounts"&&!access.childElementCount)J27.roles(access);
    adminSection=id;
    for(const b of menu.children)b.setAttribute("aria-pressed",String(b.dataset.section===id));
    const active=menu.querySelector('[aria-pressed="true"]');
    if(menu.scrollWidth>menu.clientWidth)menu.scrollLeft=active.offsetLeft-menu.offsetLeft-12;
    for(const card of cards)card.hidden=card.dataset.panel!==id;
    const first=cards.find(c=>!c.hidden);
    if(first?.matches("details")&&id!=="setup")first.open=true;
  }
  menu.onclick=e=>{const b=e.target.closest("button");if(b)display(b.dataset.section)};
  const select=$("ap-sel"),row=select.closest(".row");
  const options=[...select.options];
  const controls=document.createElement("div");
  controls.className="admin-player";
  controls.innerHTML=`<label>${l("Find a player","Rechercher un joueur")}<input type="search" placeholder="${l("Name or initials","Nom ou initiales")}" autocomplete="off"></label>
    <button class="btn ghost" type="button">${t("newplayer")}</button>`;
  row.before(controls);controls.firstElementChild.after(select.closest("label"));row.remove();
  controls.querySelector("button").onclick=()=>{select.value="__new";select.dispatchEvent(new Event("change",{bubbles:true}));$("af")?.focus()};
  const input=controls.querySelector("input");
  const people=options.filter(o=>o.value&&o.value!=="__new").map(o=>({value:o.value,label:fullName(o.value),key:clubSearchKey(fullName(o.value)+" "+o.value)}));
  const directory=document.createElement("div");directory.className="admin-people";
  controls.after(directory);
  const update=()=>{
    const query=clubSearchKey(input.value);
    const filtered=people.filter(p=>p.key.includes(query));
    directory.hidden=!!ADM&&!query;
    if(directory.hidden)return;
    directory.innerHTML=filtered.map(({label,value})=>`<button type="button" data-person="${esc(value)}">${leaguePortrait(value)}<span>${esc(label)}</span>${posTag(nk(value))}</button>`).join("")||`<p>${l("No results","Aucun résultat")}</p>`;
  };
  directory.onclick=e=>{
    const b=e.target.closest("button");
    if(b){select.value=b.dataset.person;select.dispatchEvent(new Event("change",{bubbles:true}));$("ap-sel").scrollIntoView({block:"nearest",behavior:"instant"})}
  };
  input.oninput=update;update();
  display(adminSection);
}

// Keep each awards draft separate from the club lineups and from the other XI.
const xiDrafts=new Map(),xiSides=new Map();
function xiKey(season,side){return [ME?.id,season,side].join(":")}
function changeXIShape(lineup,next){
  const remaining=FORM[lineup.f].map(([role],i)=>({role,name:lineup.s[i]})).filter(p=>p.name);
  const slots={};
  for(const fits of [(a,b)=>a===b,(a,b)=>POS[a]===POS[b],()=>true]){
    FORM[next].forEach(([role],i)=>{
      if(slots[i])return;
      const j=remaining.findIndex(p=>fits(p.role,role));
      if(j>=0)slots[i]=remaining.splice(j,1)[0].name;
    });
  }
  lineup.s=slots;lineup.f=next;lineup.t=1;
}
function buildSeasonXI(target,season,save){
  const l=phrase,key=xiKey(season,"side");
  let side=xiSides.get(key)||"A";
  const shapes=Object.keys(FORM).filter(k=>FORM[k].length===11);
  function draw(focus){
    const id=xiKey(season,side),saved=leagueSettings["honour:"+season+":xi:"+side];
    const lineup=xiDrafts.get(id)||{
      f:shapes.includes(saved?.formation)?saved.formation:"4-3-3",
      s:{...saved?.squad},t:0
    };
    const players=FORM[lineup.f].map((_,i)=>lineup.s[i]||"");
    const count=players.filter(Boolean).length;
    save.disabled=!season||count!==11;
    save.textContent=l("Publish XI","Publier le XI")+" "+side;
    target.innerHTML=`<div class="xi-bar">
      <div class="xi-tabs">${["A","B"].map(s=>`<button type="button" data-xi="${s}" aria-pressed="${s===side}">${l("Team","Équipe")} ${s}</button>`).join("")}</div>
      <input type="hidden" name="side" value="${side}">
      <label>${t("formation")}<select name="formation">${shapes.map(f=>`<option ${lineup.f===f?"selected":""}>${f}</option>`).join("")}</select></label>
      <div role="status"><b>${count} / 11</b><span>${lineup.t?l("Draft","Brouillon"):saved?l("Published","Publié"):l("Selected","Sélectionnés")}</span></div>
    </div>
    <p>${l("Select a position to add a player. Pick someone already on the pitch to move or swap them.","Choisis un poste pour ajouter un joueur. Sélectionne un joueur déjà sur le terrain pour le déplacer ou échanger les postes.")}</p>
    ${pitchHTML(side,lineup)}
    ${players.map(n=>`<input type="hidden" name="squad" value="${esc(n)}">`).join("")}`;
    target.querySelector("select").onchange=e=>{
      changeXIShape(lineup,e.target.value);xiDrafts.set(id,lineup);draw("select");
    };
    for(const b of target.querySelectorAll("[data-xi]"))b.onclick=()=>{
      side=b.dataset.xi;xiSides.set(key,side);draw('[data-xi="'+side+'"]');
    };
    for(const b of target.querySelectorAll("[data-slot]"))b.onclick=()=>openSlot(+b.dataset.slot,lineup,i=>{
      xiDrafts.set(id,lineup);draw('.pick-slot[data-slot="'+i+'"]');
    });
    if(focus)target.querySelector(focus)?.focus({preventScroll:true});
  }
  draw();
}
