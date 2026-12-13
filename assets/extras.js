// Shared filters for fixtures and the leaderboard.
let fixtureScope="all",positionOrder=false;
function positionRank(row){
  const index=Object.keys(POS).indexOf(primaryOf(nk(row.n)));
  return index<0?99:index;
}
function fixtureFilter(){
  return `<label>${phrase("Category","Catégorie")}<select id="fixture-scope">${["all","competitive","friendly"].map(k=>
    `<option value="${k}" ${fixtureScope===k?"selected":""}>${k==="all"?phrase("All matches","Tous les matchs"):scopeName(k)}</option>`).join("")}</select></label>`;
}
function positionBar(){
  const roles={gk:phrase("Keepers","Gardiens"),def:phrase("Defenders","Défense"),mid:phrase("Midfielders","Milieu"),att:phrase("Forwards","Attaque")};
  const chip=(id,title,active)=>`<button type="button" data-position="${id}" aria-pressed="${active}">${title}</button>`;
  return `<div class="role-bar" role="group" aria-label="Positions">${chip("all",phrase("All positions","Tous les postes"),!statPositions.size)}
    ${Object.entries(roles).map(([role,label])=>{
      const list=Object.keys(POS).filter(k=>POS[k]===role);
      return `<div style="--role:${PCOL[role]}">${chip(role,label,list.every(k=>statPositions.has(k)))}${list.map(k=>chip(k,k,statPositions.has(k))).join("")}</div>`;
    }).join("")}${chip("sort",phrase("Sort by position","Trier par poste"),positionOrder)}</div>`;
}
document.addEventListener("click",e=>{
  const b=e.target.closest(".role-bar button");if(!b)return;
  const key=b.dataset.position;
  if(key==="sort")positionOrder=!positionOrder;
  else if(key==="all")statPositions.clear();
  else{
    const batch=POS[key]?[key]:Object.keys(POS).filter(k=>POS[k]===key);
    const remove=batch.every(k=>statPositions.has(k));
    batch.forEach(k=>remove?statPositions.delete(k):statPositions.add(k));
  }
  b.closest(".role-bar").outerHTML=positionBar();
  $("tbl").innerHTML=tableHTML();
  document.querySelector(`.role-bar [data-position="${key}"]`)?.focus({preventScroll:true});
});

// Preserve the existing account theme fields and allow device-only palettes too.
const palettes=[
  ["JFL","#08090b","#15181e","#f8fafc","#ffca48"],
  ["Laval","#071426","#102b4d","#e7f5ff","#64c6ff"],
  ["Mint","#041a18","#0c302a","#eefffa","#65e7b0"],
  ["Violet","#100c1f","#251c3d","#fcf6ff","#d4a1ff"],
  ["Rosso","#18090f","#30151d","#fff7f7","#ff8993"],
  ["Glacier","#10191e","#1c2a32","#ebffff","#86edf4"]
];
const themeKeys=["primary","secondary","tertiary","accent"];
function themeFrom(colors){return Object.fromEntries(themeKeys.map((k,i)=>[k,colors[i]]))}
const validColor=x=>/^#[a-f0-9]{6}$/i.test(x);
function localPalette(){
  try{
    const x=JSON.parse(localStorage.getItem("jfl_palette"));
    if(x&&themeKeys.every(k=>validColor(x[k])))return x;
  }catch{}
  return themeFrom(palettes[0].slice(1));
}
let userTheme=localPalette();
function contrast(a,b){
  const lum=c=>c.slice(1).match(/../g).reduce((sum,part,i)=>{
    const v=parseInt(part,16)/255;
    return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },.05);
  const ratio=lum(a)/lum(b);return Math.max(ratio,1/ratio);
}
function paintTheme(name,colors=userTheme){
  const root=document.documentElement;
  root.dataset.theme=name;
  const {primary:bg,secondary:panel,tertiary:text,accent}=colors;
  const variables={bg,card:panel,card2:panel,tx:text,mut:`color-mix(in srgb, ${text} 76%, ${panel})`,
    bd:`color-mix(in srgb, ${text} 20%, ${panel})`,ac:accent,ac2:accent,ac3:accent,menu:panel,
    "accent-text":contrast(accent,"#000000")>4.5?"#080808":"#ffffff"};
  for(const [k,v] of Object.entries(variables)){
    if(name==="custom")root.style.setProperty("--"+k,v);
    else root.style.removeProperty("--"+k);
  }
}
function setTheme(name){
  paintTheme(name);$("theme").value=name;
  try{localStorage.setItem("jfl_theme",name)}catch{}
}
async function loadUserTheme(){
  if(!ME)return;
  const id=ME.id;
  const r=await sb.from("jfl_user_themes").select("primary_color,secondary_color,tertiary_color").eq("user_id",id).maybeSingle();
  if(id!==ME?.id||!r.data||$("palette-editor"))return;
  const colors=[r.data.primary_color,r.data.secondary_color,r.data.tertiary_color,userTheme.accent];
  if(colors.every(validColor))userTheme=themeFrom(colors);
  if(document.documentElement.dataset.theme==="custom")paintTheme("custom");
}
function editPalette(){
  if($("palette-editor"))return;
  const original=document.documentElement.dataset.theme;
  const dlg=document.createElement("dialog");dlg.id="palette-editor";
  let draft={...userTheme},saved=false;
  const labels=[phrase("Background","Fond"),phrase("Panels","Panneaux"),phrase("Text","Texte"),phrase("Accent","Accent")];
  dlg.innerHTML=`<h2>${phrase("My colors","Mes couleurs")}</h2>
    <div class="palettes">${palettes.map(([label,...colors],i)=>`<button data-palette="${i}"><span>${colors.map(c=>`<i style="background:${c}"></i>`).join("")}</span>${label}</button>`).join("")}</div>
    <div class="pick-colors">${themeKeys.map((k,i)=>`<label>${labels[i]}<input type="color" id="theme-${k}" aria-label="${labels[i]}"></label><input aria-label="${labels[i]} HEX" maxlength="7" data-hex="${k}" spellcheck="false">`).join("")}</div>
    <div class="sample"><b>JFL FC</b> <strong>3 – 1</strong> SEC 4</div>
    <p role="status"></p>
    <footer><button data-cancel>${t("cancel")}</button><button data-save>${phrase("Save colors","Enregistrer les couleurs")}</button></footer>`;
  document.body.append(dlg);
  const find=s=>dlg.querySelector(s),status=find("p"),save=find("[data-save]");
  function preview(){
    paintTheme("custom",draft);
    find(".sample").style.cssText=`background:${draft.secondary};color:${draft.tertiary};border-color:${draft.primary}`;
    find(".sample strong").style.color=draft.accent;
    const invalid=[...dlg.querySelectorAll("[data-hex]")].some(n=>!validColor(n.value));
    const low=[draft.primary,draft.secondary].some(bg=>contrast(bg,draft.tertiary)<4.5||contrast(bg,draft.accent)<3);
    status.textContent=invalid?phrase("Enter a color like #FFCA48.","Entre une couleur comme #FFCA48."):low?phrase("Low contrast. Try a lighter text or darker background.","Contraste faible. Essaie un texte plus clair ou un fond plus foncé."):ME?phrase("Accent saved on this device. Other colors sync to your account.","Accent enregistré sur cet appareil. Les autres couleurs suivent ton compte."):phrase("Saved on this device.","Enregistrement sur cet appareil.");
    save.disabled=invalid;
  }
  function sync(){
    for(const k of themeKeys){
      const color=$("theme-"+k),hex=find("[data-hex="+k+"]");
      color.value=hex.value=draft[k];
      color.oninput=()=>{draft[k]=hex.value=color.value.toUpperCase();preview()};
      hex.oninput=()=>{if(/^[a-f\d]{6}$/i.test(hex.value))hex.value="#"+hex.value;if(validColor(hex.value))draft[k]=color.value=hex.value;preview()};
    }
    preview();
  }
  dlg.querySelectorAll("[data-palette]").forEach(b=>b.onclick=()=>{draft=themeFrom(palettes[b.dataset.palette].slice(1));sync()});
  find("[data-cancel]").onclick=()=>dlg.close();
  dlg.onclose=()=>{if(!saved){paintTheme(original);$("theme").value=original}dlg.remove()};
  save.onclick=async()=>{
    const chosen={...draft};saved=true;userTheme=chosen;
    try{localStorage.setItem("jfl_palette",JSON.stringify(chosen))}catch{toast(phrase("Device storage unavailable.","Stockage local indisponible."))}
    setTheme("custom");dlg.close();
    if(ME)try{
      const res=await sb.from("jfl_user_themes").upsert({user_id:ME.id,primary_color:chosen.primary,secondary_color:chosen.secondary,tertiary_color:chosen.tertiary,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      if(res.error)throw res.error;
    }catch{toast(phrase("Account sync unavailable. Colors applied on this device.","Synchronisation indisponible. Couleurs appliquées sur cet appareil."))}
  };
  sync();dlg.showModal();
}


// Group by the displayed name. Team A/B and Sec 4/5 are slots shared by different clubs.
function clubURL(team){
  const url=new URL(previewURL("page","teams"));
  if(team)url.searchParams.set("club",nk(teamLabel(team)));
  return esc(url.href);
}
function clubIndex(games){
  const clubs=new Map();
  for(const g of games)g.teams.forEach((team,i)=>{
    const key=nk(teamLabel(team));
    if(!clubs.has(key))clubs.set(key,{team,i,fixtures:[]});
    const a=score(g,i),b=score(g,1-i);
    clubs.get(key).fixtures.push({g,team,other:g.teams[1-i],a,b,result:a>b?"w":a<b?"l":"d"});
  });
  return clubs;
}
function clubTotals(fixtures){
  const result={w:0,d:0,l:0,gf:0,ga:0,cs:0,players:new Map()};
  for(const {team,g,a,b,result:key} of fixtures){
    result[key]++;result.gf+=a;result.ga+=b;if(!b)result.cs++;
    const seen=new Set();
    for(const p of team.players){
      const id=nk(p.n||"");if(!id||isNA(id))continue;
      if(!result.players.has(id))result.players.set(id,{name:p.n,records:0,g:0,a:0,c:0,m:0,contributions:0});
      const r=result.players.get(id);
      if(!seen.has(id)){r.records++;if(nk(g.motm||"")===id)r.m++;seen.add(id)}
      for(const k of ["g","a","c"])r[k]+=Number(p[k])||0;
      r.contributions=r.g+r.a;
    }
  }
  return result;
}
function clubForm(fixtures){
  return `<span class="club-form">${fixtures.slice(0,5).reverse().map(({result,g})=>`<b class="res-${result}" title="${esc(matchLabel(g))}">${({w:phrase("W","V"),d:phrase("D","N"),l:phrase("L","D")})[result]}</b>`).join("")}</span>`;
}
function clubBadge(team,i){
  const key=nk(teamLabel(team));
  if(imageURL(config("team-logo:"+teamLabel(team)))||Object.hasOwn(bundledTeamLogos,key)||key===nk(tn(team.name))&&teamLogoURL(team))return crest(team,i);
  const initials=teamLabel(team).split(/\s+/).map(word=>word[0]).join("").slice(0,3).toUpperCase();
  return `<span class="crest club-initials" style="--kit:${teamColor(team,i)}">${esc(initials)}</span>`;
}
function clubDirectory(clubs){
  const entries=[...clubs.values()].sort((a,b)=>b.fixtures.length-a.fixtures.length||teamLabel(a.team).localeCompare(teamLabel(b.team)));
  return screenIntro(t("teams"),"shield")+`<div class="team-directory">${entries.map(({team,i,fixtures})=>{
    const s=clubTotals(fixtures);
    return `<a href="${clubURL(team)}" style="--club:${teamColor(team,i)}">
      ${clubBadge(team,i)}<div><strong>${esc(teamLabel(team))}</strong><small>${fixtures.length} ${fixtures.length===1?"match":phrase("matches","matchs")} · ${s.gf} ${s.gf===1?phrase("goal","but"):t("goals").toLowerCase()}</small>${clubForm(fixtures)}</div>${leagueArrow}</a>`;
  }).join("")}</div>`;
}
let clubSort="g",clubOrder=-1,clubScope="all";
function teamsPage(){
  if(!loaded)return t("loading");
  const clubs=clubIndex(S.games);
  const selected=clubs.get(new URL(location.href).searchParams.get("club"));
  if(!selected)return clubDirectory(clubs);
  const {team,i}=selected;
  const rows=selected.fixtures.filter(r=>clubScope==="all"||!!r.g.friendly===(clubScope==="friendly"));
  const s=clubTotals(rows);
  const stats=[[t("games"),rows.length],[phrase("W–D–L","V–N–D"),[s.w,s.d,s.l].join("–")],[t("goals"),s.gf],[phrase("Conceded","Buts encaissés"),s.ga],[phrase("Difference","Différence"),(s.gf>s.ga?"+":"")+(s.gf-s.ga)],[t("cleansheets"),s.cs],[phrase("Win rate","Victoires"),rows.length?Math.round(s.w*100/rows.length)+"%":"—"]];
  const cols=[["g",t("goals")],["a",t("assists")],["contributions",phrase("G+A","B+PD")],["c",t("csa")],["m",phrase("MOTM","JDM")],["records",phrase("Records","Fiches")]];
  const roster=[...s.players.values()].sort((a,b)=>clubOrder*(a[clubSort]-b[clubSort])||b.g-a.g||a.name.localeCompare(b.name,loc()));
  return `<div class="club-page"><div class="club-tools"><a href="${clubURL()}">‹ ${t("teams")}</a>
    ${segments("club-category",clubScope,["all","competitive","friendly"].map(k=>[k,k==="all"?phrase("All","Tous"):scopeName(k)]))}</div>
    <header style="--club:${teamColor(team,i)}">${clubBadge(team,i)}<div><h1>${esc(teamLabel(team))}</h1>${clubForm(rows)}</div></header>
    <dl>${stats.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
    <section class="card"><h2>${t("players")} · ${roster.length}</h2>
    <p class="hint">${phrase("Only players named in the reports appear here. Select a column to sort.","Seuls les joueurs nommés dans les rapports figurent ici. Clique sur une colonne pour trier.")}</p>
    <div class="table-scroll"><table class="sport-table"><thead><tr><th>${t("player")}</th>
    ${cols.map(([k,label])=>`<th aria-sort="${k!==clubSort?"none":clubOrder===-1?"descending":"ascending"}"><button data-club-sort="${k}">${label} ${k===clubSort?clubOrder===-1?"↓":"↑":""}</button></th>`).join("")}</tr></thead>
    <tbody>${roster.map((r,j)=>`<tr><td><div class="club-person">${j+1} ${leaguePortrait(r.name)} ${playerLink(r.name)} ${posTag(nk(r.name))}</div></td>${cols.map(([k])=>`<td class="${k===clubSort?"sorted":""}">${r[k]}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    ${!roster.length?t("nostat"):""}</section>
    <section class="card"><h2>${t("games")}</h2>${rows.map(({g,other,a,b,result})=>`<div class="club-match"><span>${matchLink(g,fd(g.date))}<small>${matchTypeLabel(g)}</small></span>
      <b class="res-${result}">${matchLink(g,a+" – "+b)}</b><a href="${clubURL(other)}">${esc(teamLabel(other))}</a></div>`).join("")||t("nostat")}</section></div>`;
}
document.addEventListener("click",e=>{
  const button=e.target.closest("[data-club-sort]");if(!button)return;
  const key=button.dataset.clubSort;
  clubOrder=key===clubSort?-clubOrder:-1;clubSort=key;
  render();document.querySelector("[data-club-sort="+key+"]")?.focus();
});


// Keep the same round through language changes, navigation and background updates.
let funMode="identity",question=null,choice=-1,streak=0,best=0,attempts=0,wins=0;
const recentQuestions=new Map();
try{best=Number(localStorage.getItem("jfl_best"))||0}catch{}
function shuffle(items){
  const out=items.slice();
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
// Draw a distinct pair before randomizing the side of the winning player.
function duelRound(players){
  const recent=recentQuestions.get("duel")||[];
  let pairs=[];
  for(const key of ["g","a","ga","c","m"]){
    const eligible=players.filter(p=>p[key]>0);
    for(let i=0;i<eligible.length;i++)for(let j=i+1;j<eligible.length;j++){
      const x=eligible[i],y=eligible[j],gap=Math.abs(x[key]-y[key]);
      if(!gap||gap>4)continue;
      pairs.push({key,x,y,gap,id:JSON.stringify([nk(x.n),nk(y.n)].sort())});
    }
  }
  if(!pairs.length)return;
  // Prefer a fresh opponent and a new category, without relaxing the gap.
  const prefer=predicate=>{
    const filtered=pairs.filter(predicate);
    if(filtered.length)pairs=filtered;
  };
  for(const prev of recent)prefer(p=>p.id!==prev.id);
  if(recent.length){
    const prev=recent[0];
    prefer(p=>p.key!==prev.key);
    prefer(p=>![p.x.n,p.y.n].some(n=>prev.names.includes(n)));
  }
  const draw=list=>list[Math.floor(Math.random()*list.length)];
  // Weight available gaps 4:3:2:1 independently of the number of eligible pairs.
  const gaps=new Set(pairs.map(p=>p.gap));
  const gap=draw([1,1,1,1,2,2,2,3,3,4].filter(n=>gaps.has(n)));
  pairs=pairs.filter(p=>p.gap===gap);
  // Sample levels evenly so large groups with one or two goals don't dominate.
  const key=draw([...new Set(pairs.map(p=>p.key))]);
  const byLevel=new Map();
  for(const pair of pairs.filter(p=>p.key===key)){
    const high=Math.max(pair.x[key],pair.y[key]);
    if(!byLevel.has(high))byLevel.set(high,[]);
    byLevel.get(high).push(pair);
  }
  const {x,y,id}=draw(draw([...byLevel.values()]));
  const options=shuffle([x.n,y.n]);
  recentQuestions.set("duel",[{key,id,names:options},...recent].slice(0,8));
  return {mode:"duel",key,answer:x[key]>y[key]?x.n:y.n,values:new Map([[x.n,x[key]],[y.n,y[key]]]),options};
}
function partnerRound(pick){
  const scorers=new Map(),passers=new Map();
  for(const g of S.games){
    if(g.friendly)continue;
    for(const e of g.events||[]){
      if(e.og||!e.a||!e.s||isNA(e.a)||isNA(e.s)||nk(e.a)===nk(e.s))continue;
      const scorer=nk(e.s),passer=nk(e.a);
      passers.set(passer,e.a);
      if(!scorers.has(scorer))scorers.set(scorer,{name:e.s,links:new Map()});
      const links=scorers.get(scorer).links;
      if(!links.has(passer))links.set(passer,[]);
      links.get(passer).push(g);
    }
  }
  const candidates=[];
  for(const {name,links} of scorers.values()){
    const wrong=[...passers].filter(([id])=>id!==nk(name)&&!links.has(id)).map(([,n])=>n);
    if(wrong.length>=2)candidates.push({name,links,wrong});
  }
  const target=pick(candidates,r=>nk(r.name));if(!target)return;
  const [id,games]=shuffle([...target.links])[0],answer=passers.get(id);
  const others=shuffle(target.wrong).slice(0,2);
  return {mode:"partner",scorer:target.name,answer,options:shuffle([answer,...others]),
    g:shuffle(games)[0],count:games.length,eliminate:others[0],hint:false};
}
function matchChallenge(mode,pick){
  const rounds=[];
  for(const g of S.games){
    if(g.friendly)continue;
    const players=g.teams.flatMap(t=>t.players).filter(p=>p.n&&!isNA(p.n));
    const names=new Map(players.map(p=>[nk(p.n),p.n]));
    if(names.size<3)continue;
    let key;
    if(mode==="opener"){
      const events=goalSequence(g);
      if(!events.length||events[0].og||events.length!==score(g,0)+score(g,1))continue;
      key=events[0].s;
    }else if(mode==="mvp")key=g.motm;
    else{
      const high=Math.max(...players.map(p=>+p.g||0));
      const leaders=players.filter(p=>+p.g===high);
      if(high<1||leaders.length!==1)continue;
      key=leaders[0].n;
    }
    const answer=key&&names.get(nk(key));
    if(!answer)continue;
    const others=shuffle([...names.values()].filter(n=>n!==answer)).slice(0,2);
    rounds.push({mode,g,answer,options:shuffle([answer,...others])});
  }
  return pick(rounds,r=>r.g.id);
}
function newRound(mode){
  const players=agg(apps(),false).filter(r=>r.n&&!isNA(r.n)&&(r.ga+r.c>0));
  const random=list=>shuffle(list)[0];
  const pick=(list,key)=>{
    const history=recentQuestions.get(mode)||[];
    const item=random(list.filter(r=>!history.includes(key(r))))||random(list);
    if(item)recentQuestions.set(mode,[key(item),...history].slice(0,Math.min(5,Math.max(1,list.length-1))));
    return item;
  };
  if(mode==="duel")return duelRound(players);
  if(mode==="partner")return partnerRound(pick);
  if(["opener","mvp","finisher"].includes(mode))return matchChallenge(mode,pick);
  const clue=r=>[r.g,r.a,r.c].join("/");
  const answer=pick(players.filter(r=>players.filter(x=>clue(x)===clue(r)).length===1),r=>r.n);
  if(!answer||players.length<2)return;
  return {mode,stats:answer,answer:answer.n,options:shuffle([answer.n,...shuffle(players.filter(r=>r!==answer)).slice(0,2).map(r=>r.n)])};
}
function funLabel(mode){
  return {identity:phrase("Who am I?","Qui suis-je ?"),duel:phrase("Player duel","Duel de joueurs"),partner:phrase("Find the assist","Le bon duo"),
    opener:phrase("First strike","Premier but"),mvp:phrase("Spot the MVP","Trouve le MVP"),finisher:phrase("Top scorer","Meilleur buteur")}[mode];
}
function roundHTML(mode){
  if(!loaded)return t("loading");
  if(question?.mode!==mode){question=newRound(mode);choice=-1}
  if(!question)return t("nostat");
  const {stats,g,key,values,options,answer,scorer,hint,eliminate,count}=question;
  const answered=choice>=0,correct=options[choice]===answer;
  const metric={g:t("goals"),a:t("assists"),ga:phrase("Goals + assists","Buts + passes"),c:t("cleansheets"),m:phrase("Player of the match awards","Titres de joueur du match")};
  const challenge={opener:phrase("Who opened the scoring?","Qui a ouvert la marque ?"),mvp:phrase("Who was player of the match?","Qui a été élu joueur du match ?"),finisher:phrase("Who scored the most goals in this match?","Qui a marqué le plus de buts dans ce match ?")}[mode];
  const prompt=challenge?`<p>${challenge}</p><div class="challenge-score"><small>${fd(g.date)}</small><strong>${esc(teamLabel(g.teams[0]))} <b>${score(g,0)}–${score(g,1)}</b> ${esc(teamLabel(g.teams[1]))}</strong></div>`:
    mode==="identity"?`<p>${phrase("Find the player from these competitive stats.","Retrouve le joueur grâce à ses stats en compétition.")}</p>
    <div class="clues">${["g","a","c"].map(k=>`<div><b>${stats[k]}</b>${t({g:"goals",a:"assists",c:"cleansheets"}[k])}</div>`).join("")}</div>`:
    mode==="duel"?`<p>${phrase("Who has more in competitive play?","Qui en a le plus en compétition ?")}</p><h3>${metric[key]}</h3>`:
    `<p>${phrase("Which of these players assisted a competitive goal by…","Qui a fait une passe décisive en compétition à…")}</p>
    <h3 class="duo-target">${leaguePortrait(scorer)} ${esc(scorer)} ?</h3>`;
  const buttons=options.map((value,i)=>{
    const removed=hint&&value===eliminate;
    return `<button data-guess="${i}" ${answered||removed?"disabled":""} class="${removed?"excluded":answered&&value===answer?"correct":choice===i?"wrong":""}">
      ${mode==="identity"?"":leaguePortrait(value)}<span>${esc(value)}</span>${values?`<strong>${answered?values.get(value):"?"}</strong>`:""}</button>`;
  }).join("");
  const help=mode==="partner"&&!answered&&!hint?`<button id="pair-hint">${ic("wand",16)} ${phrase("Hint · Remove a wrong answer","Indice · Éliminer une réponse")}</button>`:"";
  const proof=g?(challenge?"":` · ${count} ${count===1?phrase("assist","passe décisive"):t("assists").toLowerCase()}`)+" · "+matchLink(g,phrase("View match","Voir le match")):"";
  return `${prompt}<div class="guesses mode-${mode}${challenge?" mode-partner":""}">${buttons}</div>${help}
    <div class="quiz-feedback" role="status">${answered?`<span>${correct?phrase("Correct!","Bien joué !"):phrase("Answer","Réponse")+" · "+esc(answer)}${proof}</span>
    <button class="shortcut" id="quiz-next">${phrase("Next round","Manche suivante")} ${leagueArrow}</button>`:""}</div>`;
}
function playerQuiz(){
  return `<header><h2>${funLabel("identity")}</h2><button class="shortcut" data-go="fun">${t("fun")} ${leagueArrow}</button></header>${roundHTML("identity")}`;
}
function funPage(){
  return screenIntro(t("fun"),"wand")+`<div class="arcade"><div class="fun-modes">${["identity","duel","partner","opener","mvp","finisher"].map((m,i)=>`<button data-round="${m}" aria-pressed="${m===funMode}">${ic(["user","users","ball","boot","star","trophy"][i],20)} ${funLabel(m)}</button>`).join("")}</div>
    <section class="panel quiz"><header><h2>${funLabel(funMode)}</h2><small>JFL QUIZ</small></header>${roundHTML(funMode)}</section>
    <div class="fun-score">${[[phrase("Correct","Réussites"),wins+"/"+attempts],[phrase("Streak","Série"),streak],[phrase("Best streak","Record"),best]].map(([l,v])=>`<span>${l}<b>${v}</b></span>`).join("")}</div></div>`;
}
function playRound(b){
  const mode=tab==="home"?"identity":funMode;
  if(b.dataset.round){
    if(b.dataset.round===funMode)return;
    funMode=b.dataset.round;
  }else if(b.id==="pair-hint"&&question?.mode==="partner"&&choice===-1){
    question.hint=true;
  }else if(b.id==="quiz-next"){
    question=null;choice=-1;
  }else if(b.dataset.guess!==undefined&&choice===-1&&question?.mode===mode){
    choice=Number(b.dataset.guess);attempts++;
    if(question.options[choice]===question.answer){wins++;streak++}else streak=0;
    best=Math.max(streak,best);
    try{localStorage.setItem("jfl_best",String(best))}catch{}
  }else return;
  if(tab==="home")document.querySelector(".quiz").innerHTML=playerQuiz();
  else render();
  document.querySelector("#quiz-next,.guesses button:enabled")?.focus({preventScroll:true});
}
