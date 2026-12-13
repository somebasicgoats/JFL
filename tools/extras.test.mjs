import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const app=vm.createContext({
  document:{addEventListener(){}},nk:x=>x.trim().toLowerCase(),teamLabel:t=>t.label,
  isNA:n=>n==="n/a",score:(g,i)=>g.teams[i].players.reduce((n,p)=>n+p.g,0),
  apps:()=>[],agg:()=>Array.from({length:10},(_,i)=>({n:"P"+i,g:i,a:1,ga:i+1,c:0}))
});
vm.runInContext(readFileSync(new URL("../assets/extras.js",import.meta.url),"utf8"),app);
const team=(label,n,g)=>({label,players:[{n,g,a:0,c:0}]});
const games=[
 {id:1,teams:[team("FC","P1",2),team("Other","N/A",1)]},
 {id:2,teams:[team("Second","P2",0),team("fc","P1",3)],friendly:true}
];
app.S={games};

test("One-game teams appear, capitalization and home/away changes do not split records",()=>{
 const clubs=app.clubIndex(games);
 assert.equal(clubs.size,3);
 assert.equal(clubs.get("second").fixtures.length,1);
 assert.equal(app.clubTotals(clubs.get("other").fixtures).players.size,0);
 const s=app.clubTotals(clubs.get("fc").fixtures);
 assert.deepEqual([s.w,s.d,s.l,s.gf,s.ga,s.cs],[2,0,0,5,1,1]);
 assert.equal(s.players.get("p1").g,5);
});
test("Every challenge offers one correct choice and duels avoid ties",()=>{
 for(const mode of ["score","identity","duel"]){
   for(let i=0;i<40;i++){
     const q=app.newRound(mode);
     assert.equal(q.options.filter(v=>v===q.answer).length,1);
     if(q.values)assert.equal(q.values.get(q.answer),Math.max(...q.values.values()));
   }
 }
});
test("Custom colors validate hex and calculate contrast",()=>{
 const validColor=vm.runInContext("validColor",app);
 assert(validColor("#0af4C1"));
 assert(!validColor("red"));
 assert.equal(app.contrast("#000000","#FFFFFF"),21);
});
