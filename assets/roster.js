function moderationButton(id){
  const label=phrase("Delete comment","Supprimer le commentaire");
  return isAdmin?`<button class="del" type="button" data-moderate="${esc(id)}" title="${label}" aria-label="${label}">${ic("trash",17)}</button>`:"";
}
function bindModeration(container,table,column,target,refresh){
  if(!isAdmin)return;
  container.onclick=async e=>{
    const b=e.target.closest("[data-moderate]");
    if(!isAdmin||!b||b.disabled)return;
    const excerpt=b.closest("li").querySelector(".plain-text").textContent;
    if(!confirm(phrase("Permanently delete this comment?","Supprimer définitivement ce commentaire ?")+"\n\n"+excerpt.slice(0,160)))return;
    b.disabled=true;
    try{
      const r=chk(await sb.from(table).delete().eq("id",b.dataset.moderate).eq(column,target).select("id"));
      if(!r.data.length)throw Error(phrase("Comment unavailable.","Commentaire indisponible."));
      toast(phrase("Comment deleted","Commentaire supprimé"));
      await refresh();
    }catch(err){b.disabled=false;toast(dataError(err))}
  };
}

function membershipPanel(body){
  const panel=document.createElement("section"),l=phrase;
  panel.className="card membership";panel.dataset.panel="teams";
  body.prepend(panel);
  const list=groups();
  panel.innerHTML=`<h2>${l("Group members","Membres des groupes")}</h2>`;
  if(!list.length){panel.innerHTML+=`<p>${l("Create a group below first.","Crée d’abord un groupe ci-dessous.")}</p>`;return}
  panel.innerHTML+=`<div class="member-controls"><label>${l("Group","Groupe")}<select>${list.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select></label>
    <label>${t("searchp")}<input type="search" autocomplete="off"></label></div>
    <div class="member-list"></div>`;
  const group=panel.querySelector("select"),input=panel.querySelector("input"),rows=panel.querySelector(".member-list");
  let actions=[],busy=false;
  function draw(){
    const names=new Map([...Object.values(S.pinfo),...S.accts,...groupMembership.map(m=>({name:m.player}))].map(({name})=>[nk(name),name]));
    const query=clubSearchKey(input.value);
    actions=[...names.values()].filter(n=>n&&!isNA(n)&&clubSearchKey(fullName(n)+" "+n).includes(query)).map(name=>{
      const previous=groupMembership.find(m=>nk(m.player)===nk(name))?.group_id||null;
      return {name,previous,remove:previous===group.value};
    }).sort((a,b)=>Number(b.remove)-Number(a.remove)||fullName(a.name).localeCompare(fullName(b.name)));
    rows.innerHTML=actions.map(({name,previous,remove},i)=>`<div>${leaguePortrait(name)}<span>${esc(fullName(name))}<small>${esc(list.find(g=>g.id===previous)?.name||l("No group","Sans groupe"))}</small></span>
      <button type="button" class="btn ghost" data-member="${i}">${remove?l("Remove","Retirer"):previous?l("Move","Déplacer"):l("Add","Ajouter")}</button></div>`).join("")||`<p>${l("No results","Aucun résultat")}</p>`;
  }
  rows.onclick=async e=>{
    const b=e.target.closest("[data-member]");
    if(!b||!isAdmin||busy)return;
    const {name,previous,remove}=actions[Number(b.dataset.member)];
    const destination=remove?null:group.value;
    if(!confirm(fullName(name)+"\n"+(list.find(g=>g.id===previous)?.name||"—")+" → "+(remove?l("No group","Sans groupe"):group.selectedOptions[0].textContent)+" ?"))return;
    busy=b.disabled=true;
    try{
      chk(await sb.rpc("jfl_manage_member",{person:name,destination,previous}));
      await loadGroups();draw();toast(l("Roster updated","Groupe mis à jour"));
    }catch(err){
      if(err.message==="stale"){await loadGroups();draw();toast(l("Roster changed. Check the list again.","Le groupe a changé. Vérifie la liste."))}
      else toast(dataError(err));
    }finally{busy=b.disabled=false}
  };
  input.oninput=draw;group.onchange=()=>{draw();rows.scrollTop=0};draw();
  return panel;
}
