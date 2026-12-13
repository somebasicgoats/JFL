import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";

const app=vm.createContext({
  phrase:en=>en,POS:{GK:"gk",CB:"def",ST:"att"},
  careerFocus:{fitness:"Fitness",balanced:"Balanced",recovery:"Recovery"},
  careerBound:(v,min,max)=>Math.max(min,Math.min(max,v)),
  careerDifficulty:()=>({funding:1}),careerDice:()=>.25,careerInt:()=>0,
  careerLog(){},careerLedger(c,v){c.balance+=v},careerMoney:String
});
for(const file of ["performance","season"])vm.runInContext(readFileSync(new URL("../assets/"+file+".js",import.meta.url),"utf8"),app);

const row={id:"a1",pos:"ST",club:"a",min:90,starts:1,pass:30,complete:24,shots:3,g:1,a:0};
const report={date:"2027-05-09",ids:["a","b"],events:[],box:[row]};
test("Manager ratings account for distribution, efficiency, discipline and position",()=>{
  const value=more=>app.simulatedLineRating(report,{...row,...more});
  assert.ok(value({complete:28})>value({complete:12}));
  assert.ok(value({shots:1})>value({shots:6}));
  assert.ok(value({yc:1})<value({}));
  assert.ok(value({rc:1})<value({yc:1}));
  assert.ok(value({pos:"CB"})>value({}));
  assert.ok(value({pos:"GK",saves:4})>value({pos:"GK"}));
  assert.equal(value({g:8}),10);
  assert.equal(value({}),Math.round(value({})*10)/10);
});
test("Existing scores, match logs, latest and form use the same league entry",()=>{
  const game=structuredClone(report);
  game.box[0].rating=4.1234;
  const friendly=structuredClone(game);
  friendly.friendly=true;friendly.box[0].g=7;
  const c={players:[{id:"a1",stats:{rating:3,gp:1}}],opponents:[],matches:[game],seasons:[],friendlies:[friendly],latest:structuredClone(game)};
  app.refreshCareerRatings(c);
  const mean=app.simulatedForms(c).get("a1").mean;
  assert.equal(game.box[0].rating,mean);
  assert.equal(c.latest.box[0].rating,mean);
  assert.equal(c.players[0].stats.rating,mean);
  assert.notEqual(friendly.box[0].rating,mean);
});
test("Calendar changes month safely over year and leap-day boundaries",()=>{
  assert.equal(app.monthJump("2027-12",1),"2028-01");
  assert.equal(app.monthJump("2028-03-31",-1),"2028-02");
  assert.equal(vm.runInContext('simDay("2028-02-29")',app),2);
});
test("Training targets only the chosen group, scales load and rejects overlaps",()=>{
  const c={training:[]},s={day:1,index:-1,time:"17:30",focus:"fitness",intensity:1.25,unit:"def",length:75};
  app.planSession(c,s);
  assert.equal(app.practiceTargets({pos:"CB"},s),true);
  assert.equal(app.practiceTargets({pos:"ST"},s),false);
  assert.equal(app.practiceLoad(s),10);
  assert.throws(()=>app.planSession(c,{...s,time:"18:00"}));
  app.planSession(c,{...s,time:"18:45"});
  assert.equal(c.training.length,2);
  assert.ok(app.practiceLoad({focus:"recovery",length:60})<0);
});
test("Decisions do not repeat in the season and cannot be redeemed twice",()=>{
  const c={start:"2027-04-01",round:2,fixtures:Array(14),balance:1000,players:[],rep:0};
  app.careerBoardEvent(c);
  const first=c.boardEvent.kind;
  app.careerBoardDecision(c,true);
  const balance=c.balance;
  app.careerBoardDecision(c,true);
  assert.equal(c.balance,balance);
  c.round=4;app.careerBoardEvent(c);
  assert.notEqual(c.boardEvent.kind,first);
  app.careerBoardDecision(c,false);
  assert.equal(c.balance,balance);
});
