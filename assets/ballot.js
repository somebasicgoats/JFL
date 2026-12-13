// The server owns eligibility, visibility, revisions and the voting window.
let ballotCategory="";
async function mountBallot(view){
 const root=document.createElement("section"), l=phrase;
 root.className="ballot26";
 root.dataset.user=(ME?.id||"guest")+isAdmin;
 view.append(root);
 root.innerHTML='<p role="status">'+l("Loading ballot…","Chargement du bulletin…")+'</p>';
 let data,busy=false,preview=false;
 const button=(act,label,i="",ghost=true)=>`<button type="button" class="btn ${ghost?"ghost":""}" data-action26="${act}" data-i="${i}">${label}</button>`;
 const current=()=>data.categories.find(x=>x.category===ballotCategory);
 const state=c=>({
  draft:data.admin?c.entries.length+" / "+c.slots:l("Coming soon","À venir"),
  open:!data.window?l("Closed","Terminé"):c.mine!=null?"✓ "+l("Voted","Voté"):l("Open","Ouvert"),
  paused:l("Closed","Fermé"),published:l("Winner","Lauréat")
 })[c.phase];
 async function refresh(msg=""){
  const {data:result,error}=await sb.rpc("jfl_ballot26");
  if(!root.isConnected)return;
  if(error||!result){root.innerHTML=`<p role="alert">${esc(dataError(error))}</p>${button("refresh",l("Retry","Réessayer"))}`;return}
  data=result;
  const keys=Object.keys(trophies);
  data.categories.sort((a,b)=>keys.indexOf(a.category)-keys.indexOf(b.category));
  if(!current())ballotCategory=(data.categories.find(x=>x.phase==="open"&&x.mine==null)||data.categories[0]).category;
  draw(msg);
 }
 function editor(c){
  const game=["match","goal","performance"].includes(c.category);
  const players=Object.values(S.pinfo).map(p=>p.name).filter(n=>game||!c.entries.some(e=>e.player===n)).sort((a,b)=>fullName(a).localeCompare(fullName(b)));
  return `<form>
   ${c.category==="match"?"":`<select name="player" aria-label="${t("pickp")}" required><option value="">${t("pickp")}</option>${players.map(n=>`<option value="${esc(n)}">${esc(fullName(n))}</option>`).join("")}</select>`}
   ${game?`<select name="match" aria-label="Match" required></select><output class="award-line"></output>
    <input name="note" aria-label="Description" maxlength="120" placeholder="${c.category==="goal"?l("Describe the goal","Décrire le but"):l("Details (optional)","Détails (facultatif)")}" ${c.category==="goal"?"required":""}>`:""}
   <button class="btn">+ ${l("Add","Ajouter")}</button></form>`;
 }
 function draw(msg=""){
  const c=current(),admin=data.admin&&!preview,draft=c.phase==="draft",direct=c.slots===1,complete=c.entries.length===c.slots;
  const open=c.phase==="open",paused=c.phase==="paused",canVote=open&&data.window&&ME&&!preview;
  const player=c.category==="player",ranked=player&&(!draft||preview&&complete);
  const active=data.categories.filter(x=>x.phase==="open"||x.phase==="paused");
  const published=c.phase==="published",showTotals=published||admin;
  const total=Object.values(showTotals&&c.counts||{}).reduce((n,v)=>n+v,0);
  const nav=data.categories.map(x=>`<button type="button" data-cat26="${x.category}" aria-pressed="${x===c}">${awardName(x.category)}<small class="${x.phase}">${state(x)}</small></button>`).join("");
  let controls="";
  if(admin){
   if(draft&&!direct){
    const min=Math.max(2,c.entries.length);
    controls+=c.source==="points"?`<p>${l("Restore your manual list to change the number of nominees.","Reprends ta liste manuelle pour changer le nombre de nominations.")}</p>`:
     `<div class="source26"><label for="size26"><strong>${l("Number of nominations","Nombre de nominations")}</strong></label>
      <div class="controls26" style="margin-top:10px"><input id="size26" type="number" inputmode="numeric" required min="${min}" max="100" value="${c.slots}" style="width:95px">
      ${button("size",l("Apply","Appliquer"))}</div>
      <p>${l("From","De")} ${min} ${l("to 100. Remove existing nominations first to lower the minimum.","à 100. Retire des nominations pour réduire le minimum.")}</p></div>`;
   }
   if(player&&draft)controls+=nominationControls26(c,button);
   if(draft&&!complete)controls+=editor(c);
   if(complete&&!direct&&data.window&&(draft||paused))controls+=button("open",l("Open voting","Ouvrir le vote"),"",false);
   if(open)controls+=button("pause",l("Close voting","Fermer le vote"));
   if(paused&&!total)controls+=button("draft",l("Edit list","Modifier la liste"));
   if(showTotals&&!draft&&!direct)controls+=`<strong>${total} ${player?l("ballots","bulletins"):l("votes","voix")}</strong>`;
  }
  const rows=ranked?"":c.entries.map((e,i)=>{
   const match=S.games.find(g=>String(g.id)===e.match);
   const chosen=c.mine===i,win=c.winner===i,count=c.counts?.[i]||0;
   return `<li class="${win||chosen?"picked":""}">
    ${e.player?leaguePortrait(e.player):ic("trophy",24)}
    <div class="candidate26">${e.player?`<strong>${esc(fullName(e.player))}</strong>`:""}${match?matchLink(match):""}${match&&e.player?`<span class="award-line">${esc(awardPerformance(match,e.player))}</span>`:""}${e.note?`<span>${esc(e.note)}</span>`:""}
    ${showTotals&&!draft&&!direct?`<small>${count} ${l("votes","voix")} · ${total?Math.round(100*count/total):0}%</small><meter value="${count}" max="${total||1}"></meter>`:""}</div>
    ${win?`<strong class="won26">${ic("trophy",18)} ${l("Winner","Lauréat")}</strong>`:""}${chosen?`<b>✓ ${l("My vote","Mon vote")}</b>`:canVote?button("vote",l("Vote","Voter"),i):preview&&!direct?`<button class="btn ghost" disabled>${l("Vote","Voter")}</button>`:""}
    ${admin&&draft&&c.source!=="points"?button("remove",l("Remove","Retirer"),i):""}
    ${admin&&(paused||direct&&draft)?button("publish",l("Reveal","Dévoiler"),i,false):""}
   </li>`;
  }).join("");
  root.innerHTML=`<div class="b26head"><div><small>JFL · ${l("DEC 12–24","12–24 DÉC.")} 2026</small>
   <h2>${ic("trophy",24)} ${preview?l("Ballot preview","Aperçu du bulletin"):admin?l("Award management","Gestion des lauréats"):l("My ballot","Mon bulletin")}</h2></div>
   ${ME&&active.length?`<strong>${active.filter(x=>x.mine!=null).length} / ${active.length} ${l("votes saved","votes enregistrés")}</strong>`:""}
   ${data.admin?button("preview",preview?l("Manage","Gérer"):l("Preview","Aperçu")):""}${button("refresh",l("Refresh","Actualiser"))}</div>
   <div class="b26grid"><div class=rail26>${nav}<button data-switch="awards" data-value="season-awards">XI · A & B ↗</button></div>
   <div class="card"><small>${direct?l("STATISTICAL AWARD","PRIX STATISTIQUE"):state(c)}</small><h2>${awardName(c.category)}</h2>
   ${["defender","goalkeeper"].includes(c.category)?`<p>${l("Must have played most matches in this position.","Il faut avoir joué la majorité de ses matchs à ce poste.")}</p>`:""}
   <p>${preview?l("Preview only. No votes are recorded.","Aperçu seulement. Aucun vote ne sera enregistré."):draft&&!admin?l("The league has not released this list yet.","La ligue n’a pas encore dévoilé cette liste."):direct?l("No vote for this award.","Ce prix est attribué sans vote."):draft?l("Private draft. Opening voting locks the list.","Brouillon privé. L’ouverture du vote verrouille la liste."):open&&data.window?ME?player?l("One ranking per account. You can edit it until voting closes.","Un classement par compte, modifiable jusqu’à la fermeture."):l("One choice per account. Vote again to change it.","Un choix par compte. Vote de nouveau pour le modifier."):`<button class="btn" data-go="acct">${l("Sign in to vote","Se connecter pour voter")}</button>`:state(c)}</p>
    ${!direct&&!draft&&!published?`<div class="privacy26">${open&&data.window?l("Votes are private. Only admins can see the totals.","Les votes sont privés. Seuls les admins voient les totaux."):l("Voting is closed. Results are hidden until the league reveals them.","Vote fermé. Les résultats restent privés jusqu’au dévoilement par la ligue.")} ${admin&&paused?l("Reveal a winner to publish the results on the home page.","Clique sur Dévoiler à côté du gagnant pour publier les résultats sur l’accueil."):""}</div>`:""}
   <div class="controls26">${controls}</div><div role="status">${esc(msg)}</div>
   ${ranked?rankSection26(c,button,{admin,preview,canVote}):`<ul>${rows}</ul>`}</div></div>`;
  const rail=root.querySelector(".rail26"),item=rail.querySelector('[aria-pressed="true"]');
  rail.scrollLeft=item.offsetLeft-rail.offsetLeft-8;
  const form=root.querySelector("form");
  if(form?.elements.match){
   const update=()=>updateAwardMatches(form,g=>!g.friendly&&g.date>="2026-08-28"&&g.date<="2026-12-11");
   if(form.elements.player)form.elements.player.onchange=update;
   update();
  }
 }

 async function act(act,idx=null,entries_in=null){
  if(busy)return;
  const c=current(),entry=c.entries[idx];
  const label=entry?[entry.player&&fullName(entry.player),entry.match&&root.querySelectorAll("li")[idx].querySelector("a")?.textContent,entry.note].filter(Boolean).join(" · "):"";
  const question={
   points:l("Use this Ballon d’Or top "+c.slots+"? The manual list will be kept.","Utiliser ce top "+c.slots+" du Ballon d’Or ? La liste manuelle sera conservée."),
   manual:l("Restore your manual nominations?","Reprendre ta liste manuelle de nominés ?"),
   remove:l("Remove this nomination?","Retirer cette nomination ?"),
   open:l("Show the list and open voting?","Dévoiler cette liste et ouvrir le vote ?"),
   pause:l("Close voting? Results will stay private.","Fermer le vote ? Les résultats resteront privés."),
   publish:l("Reveal this winner on the home page and publish final results permanently?","Dévoiler ce lauréat sur l’accueil et publier définitivement les résultats ?"),
   vote:c.category==="player"?l("Save all "+c.slots+" positions? This replaces your previous ranking.","Enregistrer les "+c.slots+" positions ? Ce bulletin remplace ton classement précédent."):l("Confirm your vote?","Confirmer ton vote ?")
  }[act];
  if(question&&!confirm([awardName(c.category),label,question].filter(Boolean).join("\n")))return;
  if(act==="remove"){entries_in=c.entries.filter((_,i)=>i!==idx);act="save"}
  busy=true;
  root.setAttribute("aria-busy","true");
  try{
   const {error}=act==="size"?await sb.rpc("jfl_slots26",{cat:c.category,rev:c.revision,size_in:entries_in}):await sb.rpc("jfl_action26",{act,cat:c.category,rev:c.revision,idx,entries_in});
   if(error){
    const msg={ranking:l("Rank every nominee once.","Classe chaque nominé une seule fois."),leader:l("Only a leader can be published.","Seul un joueur en tête peut être publié."),duplicate:l("Already nominated.","Déjà nommé."),closed:l("Voting is closed.","Le vote est fermé."),stale:l("List changed. Refresh first.","Liste modifiée. Actualise le bulletin."),note:l("Describe the goal.","Décris le but.")}[error.message]||dataError(error);
    const status=document.querySelector('.rank-modal [role="status"]');
    if(status)status.textContent=msg;else toast(msg);
    return false;
   }
   if(act==="publish")await loadAll();
   await refresh(act==="vote"?l("Vote saved","Vote enregistré"):l("Saved","Enregistré"));
   return true;
  }finally{busy=false;root.removeAttribute("aria-busy")}
 }
 root.onclick=e=>{
  const b=e.target.closest("button");
  if(!b||busy)return;
  if(b.dataset.cat26){ballotCategory=b.dataset.cat26;draw();return}
  const a=b.dataset.action26;
  if(a==="size"){
   const input=root.querySelector("#size26");
   if(input.reportValidity()&&input.valueAsNumber!==current().slots)return act("size",null,input.valueAsNumber);
   return;
  }
  if(a==="points")return act("points",null,pointsNominees26(current().slots).map(({player})=>({player})));
  if(a==="sort")return rankingDialog26(current(),preview,order=>act("vote",null,order));
  if(a==="refresh")return refresh();
  if(a==="preview"){preview=!preview;draw();return}
  if(a)act(a,b.dataset.i===""?null:Number(b.dataset.i));
 };
 root.onsubmit=e=>{
  e.preventDefault();
  const entry=Object.fromEntries(new FormData(e.target));
  if(entry.note!=null)entry.note=entry.note.trim();
  act("save",null,[...current().entries,entry]);
 };
 await refresh();
}
