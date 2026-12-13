// Use the same scoring and tie order as the Ballon d'Or table, independent of the active filters.
function pointsNominees26(limit=20){
  const season="60ba3869-6e74-4005-8567-e0871d4759b3";
  const eligible=apps().filter(r=>r.d>="2026-08-28"&&r.d<="2026-12-11");
  return topN(eligible,"pts",limit,true,{mode:"all",season}).map(r=>({player:S.pinfo[nk(r.n)]?.name||r.n,points:r.pts}));
}

function nominationControls26(c,button){
  const pool=pointsNominees26(c.slots),l=phrase,automatic=c.source==="points";
  const valid=pool.length===c.slots&&pool.every(x=>S.pinfo[nk(x.player)]);
  const changed=pool.filter(x=>!c.entries.some(e=>e.player===x.player)).length;
  return `<div class="source26"><strong>${l("Nomination list","Liste des nominés")}</strong>
    <p>${automatic?l("Ballon d’Or selection saved. Your manual list is preserved.","Sélection Ballon d’Or enregistrée. Ta liste manuelle est conservée."):l("Manual list active. Edit the names below or preview the top "+c.slots+".","Liste manuelle active. Modifie les noms ci-dessous ou compare le top "+c.slots+".")}</p>
    ${automatic?button("manual",l("Restore manual list","Reprendre ma liste")):""}
    <details><summary>${l("Ballon d’Or · Preview top "+c.slots,"Ballon d’Or · Voir le top "+c.slots)}</summary>
    <p>${l("Competitive matches, Aug 28 – Dec 11, including awards and season adjustments. Ties follow the rankings page.","Matchs compétitifs du 28 août au 11 décembre, prix et ajustements de saison inclus. Les égalités suivent l’ordre de la page Classements.")}</p>
    <p>${changed} ${l("new names compared with the active list","nouveaux noms par rapport à la liste active")}</p>
    ${pool.map((row,i)=>`<div class="pool-line"><b>${i+1}</b><span>${esc(fullName(row.player))} ${c.entries.some(e=>e.player===row.player)?"":" · +"}</span><b>${row.points} pts</b></div>`).join("")}
    ${valid?button("points",l("Use this top "+c.slots,"Utiliser ce top "+c.slots),"",false):l(c.slots+" registered players are required.","Il faut "+c.slots+" joueurs inscrits au registre.")}</details></div>`;
}

function rankSection26(c,button,{canVote,preview,admin}){
  const l=phrase,results=c.phase==="published"||admin&&!preview?c.results:null,published=c.phase==="published",mine=preview?null:c.ranking;
  const start=preview||canVote;
  const rules=l("Rank all "+c.slots+" nominees. First place earns "+c.slots+" points, down to 1 point for last place.","Classe les "+c.slots+" nominés. Le premier reçoit "+c.slots+" points, jusqu’à 1 point pour le dernier.");
  const ties=l("Ties are broken by first-place votes. If still tied for first, the league decides.","En cas d’égalité, le nombre de premières places départage les joueurs. Si la tête du classement reste à égalité, la ligue tranche.");
  const names=(mine||c.entries.map((_,i)=>i).sort((a,b)=>fullName(c.entries[a].player).localeCompare(fullName(c.entries[b].player))));
  const list=`<ul>${names.map((id,i)=>{
    const name=c.entries[id].player;
    return `<li>${mine?`<b>${i+1}</b>`:""}${leaguePortrait(name)}<strong>${esc(fullName(name))}</strong>${posTag(nk(name))}${mine?`<small>${c.limit-i} pts</small>`:""}</li>`;
  }).join("")}</ul>`;
  const summary=results?`<section class="results26"><h3>${published?l("Final standings","Classement final"):l("Provisional standings · Admin","Classement provisoire · Admin")}</h3>
    <p>${ties}</p>
    <ul>${results.map(({candidate:i,place,points,firsts})=>{
      const name=c.entries[i].player,win=c.winner===i;
      return `<li class="${win?"picked":""}"><b>${place}</b>${leaguePortrait(name)}
        <div class="candidate26"><strong>${esc(fullName(name))} ${win?ic("trophy",18):""}</strong><span>${l("First-place votes","Premières places")} · ${firsts}</span></div>
        <b>${points} pts</b>${admin&&c.phase==="paused"&&place===1&&points?button("publish",l("Reveal","Dévoiler"),i,false):""}</li>`;
    }).join("")}</ul></section>`:"";
  return `<div class="rank-intro"><p>${rules} ${results?"":ties}</p>
    ${start?button("sort",preview?l("Try ranking","Tester le classement"):mine?l("Edit my ranking","Modifier mon classement"):l("Rank the "+c.slots+" nominees","Classer les "+c.slots+" nominés"),"",false):""}
    ${mine?`<details ${published||admin?"":"open"}><summary>✓ ${l("My saved ranking","Mon classement enregistré")}</summary>${list}</details>`:results?"":list}</div>${summary}`;
}

function reorder26(order,from,to){
  const next=order.slice();
  const [item]=next.splice(from,1);
  next.splice(to,0,item);
  return next;
}
function rankingDialog26(c,preview,submit){
  const l=phrase,dialog=document.createElement("dialog");
  dialog.className="rank-modal";dialog.setAttribute("aria-labelledby","rank-title");
  const players=c.entries.map((entry,id)=>({id,name:fullName(entry.player),player:entry.player})).sort((a,b)=>a.name.localeCompare(b.name));
  let order=preview?[]:[...(c.ranking||[])],pane=order.length?"order":"pool",dirty=false;
  const limit=c.limit;
  dialog.innerHTML=`<header><div><small>JFL · 2026</small><h2 id="rank-title">${awardName("player")}</h2></div>
    <button class="btn ghost" data-close>${l("Close","Fermer")}</button></header>
    <div class="rank-tabs26"><button data-pane="pool">${l("Nominees","Nominés")}</button><button data-pane="order">${l("My ranking","Mon classement")}</button></div>
    <div class="rank-columns"><section class="pick26"><strong>${l("Pick in order, starting with your favourite.","Choisis les joueurs dans l’ordre, en commençant par ton favori.")}</strong><input type="search" placeholder="${t("searchp")}" aria-label="${t("searchp")}"><div class="pick-list"></div></section>
    <section class="order26"><h3>${l("My ranking","Mon classement")}</h3><div class="order-list"></div></section></div>
    <footer><div role="status"></div><button class="btn ghost" data-undo>${l("Undo","Annuler")}</button>
    <button class="btn" data-send>${preview?l("Finish preview","Terminer l’aperçu"):l("Submit ranking","Valider le classement")}</button></footer>`;
  const find=q=>dialog.querySelector(q),pool=find(".pick-list"),ranked=find(".order-list"),search=find("input"),history=[];
  function fillPool(){
    const remaining=players.filter(p=>!order.includes(p.id)&&clubSearchKey(p.name+" "+p.player).includes(clubSearchKey(search.value)));
    pool.innerHTML=remaining.map(({name,player,id})=>`<button data-pick26="${id}">${leaguePortrait(player)}<span>${esc(name)} ${posTag(nk(player))}</span><b>＋</b></button>`).join("")||
      `<p>${order.length===limit?l("All players ranked.","Tous les joueurs sont classés."):l("No results","Aucun résultat")}</p>`;
  }
  function draw(){
    dialog.dataset.pane=pane;
    for(const b of dialog.querySelectorAll("[data-pane]"))b.setAttribute("aria-pressed",String(b.dataset.pane===pane));
    const n=order.length;
    find("[role=status]").textContent=n+" / "+limit+(n<limit?" · "+l("Next","Prochain")+" #"+(n+1)+" · "+(limit-n)+" pts":" ✓");
    find("[data-send]").disabled=n!==limit;find("[data-undo]").disabled=!history.length;
    fillPool();
    ranked.innerHTML=order.map((id,i)=>{
      const player=c.entries[id].player,name=esc(fullName(player));
      return `<div class="rank-row"><select data-move="${i}" aria-label="${l("Rank","Rang")} · ${name}">${order.map((_,j)=>`<option value="${j}" ${i===j?"selected":""}>${j+1}</option>`).join("")}</select>
      <span>${name}<small>${limit-i} pts</small></span>
      <button data-shift="-1" data-index="${i}" aria-label="${l("Move up","Monter")} · ${name}" ${!i?"disabled":""}>↑</button>
      <button data-shift="1" data-index="${i}" aria-label="${l("Move down","Descendre")} · ${name}" ${i===n-1?"disabled":""}>↓</button>
      <button data-back="${i}" aria-label="${l("Remove","Retirer")} · ${name}">×</button></div>`;
    }).join("")||`<p>${l("Pick your favourite first, then continue in order.","Sélectionne ton favori en premier, puis continue dans l’ordre.")}</p>`;
  }
  function change(next){
    history.push(order);order=next;dirty=true;search.value="";
    if(order.length===limit)pane="order";
    draw();
  }
  function move(i,j){
    change(reorder26(order,i,j));find(`[data-move="${j}"]`).focus();
  }
  function discard(){return preview||!dirty||confirm(l("Discard unsaved changes?","Abandonner les modifications non enregistrées ?"))}
  search.oninput=fillPool;
  dialog.oncancel=e=>{if(dialog.hasAttribute("aria-busy")||!discard())e.preventDefault()};
  dialog.onclose=()=>dialog.remove();
  dialog.onchange=e=>{if(!dialog.hasAttribute("aria-busy")&&e.target.dataset.move!=null)move(+e.target.dataset.move,+e.target.value)};
  dialog.onclick=async e=>{
    const b=e.target.closest("button");if(!b||dialog.hasAttribute("aria-busy"))return;
    const d=b.dataset;
    if(d.close!=null){if(discard())dialog.close()}
    else if(d.pane){pane=d.pane;draw()}
    else if(d.pick26!=null){change([...order,+d.pick26]);ranked.scrollTop=pane==="order"?0:ranked.scrollHeight}
    else if(d.back!=null){pane="pool";change(order.filter((_,i)=>i!==+d.back))}
    else if(d.shift)move(+d.index,+d.index+Number(d.shift));
    else if(d.undo!=null){order=history.pop();dirty=!!history.length;pane=order.length===limit?"order":"pool";draw()}
    else if(d.send!=null&&order.length===limit){
      if(preview){dialog.close();return}
      dialog.setAttribute("aria-busy","true");
      try{if(await submit(order))dialog.close()}finally{dialog.removeAttribute("aria-busy")}
    }
  };
  draw();document.body.append(dialog);dialog.showModal();
}
