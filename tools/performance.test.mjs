import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const app=vm.createContext({
  isNA:n=>n==="N/A", nk:n=>n, primaryOf:n=>n.startsWith("keeper")?"GK":"ST",
  POS:{LB:"def",CB:"def",RB:"def",GK:"gk",LW:"att",RW:"att",ST:"att",CM:"mid"}
});
for(const file of ["performance","manager","motion"]){
  vm.runInContext(readFileSync(new URL("../assets/"+file+".js",import.meta.url),"utf8"),app);
}

test("Untimed goals preserve entry order and comebacks require a complete win",()=>{
  const g={events:[{t:0,og:1},{t:1},{t:0},{t:0},{t:0}]};
  const row=app.winningComeback(g,[3,2]);
  assert.equal(row.value,3);
  assert.equal(row.low,"0–2");
  assert.equal(row.final,"3–2");
  assert.equal(app.winningComeback(g,[4,2]),null);
  assert.equal(app.winningComeback(g,[2,2]),null);
  assert.equal(app.winningComeback({events:[{t:0},{t:1},{t:0}]},[2,1]),null);
});
test("Sort fully timed goals only, without mutating the report",()=>{
  const g={events:[{t:1,m:5},{t:0,m:1},{t:1,m:10}]};
  assert.equal(app.winningComeback(g,[1,2]).winner,1);
  assert.equal(g.events[0].t,1);
  g.events[0].m=null;
  assert.equal(app.winningComeback(g,[1,2]),null);
});
test("Nov 30 counts four straight goals, and opposition goals break a run",()=>{
  const run=(seq,score)=>app.winningComeback({events:[...seq].map(t=>({t:+t}))},score);
  const r=run("110000",[4,2]);
  assert.deepEqual([r.value,r.low,r.end],[4,"0–2","4–2"]);
  assert.equal(run("11010000",[5,3]).value,4);
  assert.equal(run("10010000",[6,2]).value,2);
});
test("Award lines distinguish absent players from recorded zero contributions",()=>{
  const game={teams:[{players:[]},{players:[{n:"forward",g:0,a:0}]}]};
  Object.assign(app,{score:()=>0,phrase:en=>en});
  assert.equal(app.awardPerformance(game,"other"),"");
  assert.equal(app.awardPerformance(game,"forward"),"0 G · 0 A · 6.0/10");
});
test("Scoring gives credit for goals, assists and clean sheets within the 1–10 range",()=>{
  const score=app.performanceScore;
  assert.equal(score(0,0,false),6);
  assert.equal(score(1,1,false),8.4);
  assert.equal(score(3,2,false),10);
  assert.equal(score(0,0,true,true),9.5);
  assert.equal(score(0,0,true,false,0),9.5);
  assert.equal(score(0,0,true,false,2),7.2);
  assert.equal(score(0,0,true,false,10),1);
  assert.equal(score(0,0,true,false,null),null);
});
test("Missing records and shared goalkeeper duties do not invent individual stats",()=>{
  const p={n:"keeper1"}, tm={players:[p,{n:"forward"}]};
  assert.equal(app.lineRating({p,b:1,tm}),8.1);
  tm.players.push({n:"keeper2"});
  assert.equal(app.lineRating({p,b:1,tm}),null);
  assert.equal(app.lineRating({p:{...p,c:1},b:1,tm}),9.5);
  assert.equal(app.lineRating({p:{n:"N/A"},b:1,tm}),null);
  assert.equal(app.formSample([]).mean,null);
  const result=app.formSample([8,7,null,9,10,8,1].map(value=>({value})));
  assert.equal(result.mean,8.4);
  assert.equal(result.rated.length,5);
});
test("Only goals during a simulated keeper's time on the pitch count",()=>{
  const r={ids:["a","b"],events:[{minute:5,kind:"chance",club:"b"},{minute:30,kind:"goal",club:"a"},{minute:74,kind:"goal",club:"b"}]};
  const keeper={pos:"GK",club:"a",starts:1,min:60};
  assert.equal(app.simulatedLineRating(r,keeper),9.5);
  assert.equal(app.simulatedLineRating(r,{...keeper,min:45}),null);
  assert.equal(app.simulatedLineRating(r,{...keeper,min:30,starts:0}),8.1);
  assert.equal(app.simulatedLineRating(r,{...keeper,min:0}),null);
});
test("Fullbacks stay at the ends of the same defensive row",()=>{
  const lineup=["GK","RB","CB","CM","ST","LB","CB","LW","RW"].map((pos,slot)=>({pos,slot}));
  const rows=app.tacticalRows(lineup);
  assert.equal(rows.map(row=>row.map(p=>p.pos).join(" ")).join("/"),"LW ST RW/CM/LB CB CB RB/GK");
  assert.equal(lineup[1].pos,"RB");
});
test("Overlapping markers separate while the active player stays on the ball",()=>{
  const players=[{x:350,y:350,active:true},{x:350,y:350}];
  vm.runInContext("MatchAnimator.prototype",app).separate(players);
  assert.equal(players[0].x,350);
  assert.equal(players[0].y,350);
  assert.ok(Math.abs(players[0].y-players[1].y)>=44);
});
