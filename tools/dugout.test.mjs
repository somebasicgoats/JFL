import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const code=readFileSync(new URL("../assets/dugout.js",import.meta.url),"utf8");
const index=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const logic=index.slice(index.indexOf("function careerAvailable("),index.indexOf("function careerWeek("));
const ctx=vm.createContext({careerSave(){},render(){},toast(){},phrase:x=>x,careerRating:p=>p.rating,
  POS:{GK:"gk",CB:"def",ST:"att"},careerShape:{sample:["GK","CB","ST"]}});
vm.runInContext(logic+"\n"+code,ctx);
function team(){
  return {formation:"sample",selection:["","",""],players:["GK","CB","ST","ST","CB"].map((pos,i)=>({
    id:"p"+i,pos,positions:[pos],injury:i===4?5:0,suspension:0,fitness:i===2?55:100,sharpness:60,rating:i===2?90:65
  }))};
}
const lineup=c=>Array.from(ctx.careerBuildXI(c,c.players,c.formation,c.selection),r=>r.p.id);
test("Swap automatic starters and undo back to automatic selection",()=>{
  const c=team();
  assert.deepEqual(lineup(c),["p0","p1","p2"]);
  assert.ok(ctx.managerMove(c,2,"p1"));
  assert.deepEqual(lineup(c),["p0","p2","p1"]);
  ctx.useManagerTool(c,"undo");
  assert.deepEqual(Array.from(c.selection),["","",""]);
});
test("Bench moves reject unavailable players, invalid slots and ended careers",()=>{
  const c=team();
  assert.equal(ctx.managerMove(c,1,"p4"),false);
  assert.equal(ctx.managerMove(c,-1,"p2"),false);
  assert.ok(ctx.managerMove(c,2,"p3"));
  assert.deepEqual(lineup(c),["p0","p1","p3"]);
  c.ended=true;
  assert.equal(ctx.managerMove(c,1,"p0"),false);
});
test("Fresh XI rests tired starters and saved selections survive JSON storage",()=>{
  const c=team();
  ctx.managerMove(c,2,"p2");
  ctx.useManagerTool(c,"store");
  ctx.useManagerTool(c,"rotate");
  assert.deepEqual(lineup(c),["p0","p1","p3"]);
  const restored=JSON.parse(JSON.stringify(c));
  ctx.useManagerTool(restored,"restore");
  assert.deepEqual(lineup(restored),["p0","p1","p2"]);
});
test("Season challenges ignore other clubs and friendly matches",()=>{
  const win={ids:["other","jfl"],goals:[0,3]};
  const html=ctx.managerGoals({matches:[win,win,win,{...win,friendly:true},{...win,ids:["other","another"]}]});
  assert.match(html,/9 \/ 20/);
  assert.equal(html.match(/class="done"/g).length,2);
});
