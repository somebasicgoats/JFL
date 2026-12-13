import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const app=vm.createContext({
  document:{addEventListener(){}},matchMedia:()=>({matches:false}),
  seasonOf:date=>({id:date.slice(0,4),start:date.slice(0,4)+"-01-01"}),
  inSeason:(date,id)=>!id||date.startsWith(id),
  t:key=>key,fd:d=>d,fm:d=>d,nk:name=>name.toLowerCase(),
  monday:date=>date,
  shiftDay:(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10),
  leagueSettings:{}
});
for(const file of ["league","player"]){
  vm.runInContext(readFileSync(new URL("../assets/"+file+".js",import.meta.url),"utf8"),app);
}

test("Month arrows use calendar months across year ends and leap years",()=>{
  assert.equal(app.shiftedMonth("2026-12",1),"2027-01");
  assert.equal(app.shiftedMonth("2027-01-31",-1),"2026-12");
  assert.equal(app.shiftedMonth("2024-03-31",-1),"2024-02");
});
test("Season totals and game log links isolate friendlies from competitive games",()=>{
  const rows=["2026","2027"].flatMap(year=>["vs","scrimmage"].flatMap(type=>
    [false,true].map(friendly=>({g:{type,friendly,date:year+"-09-10"}}))));
  const groups=app.splitSeasonRows(rows);
  assert.equal(groups.length,2);
  assert.equal(groups[0].id,"2027");
  for(const group of groups){
    for(const scope of ["competitive","friendly"]){
      assert.equal(group[scope].length,2);
      assert.deepEqual([...group[scope]],app.logRows(rows,group.id,scope,"all"));
      for(const type of ["vs","scrimmage"]){
        const list=app.logRows(rows,group.id,scope,type);
        assert.equal(list.length,1);
        assert.equal(list[0].g.friendly,scope==="friendly");
        assert.equal(list[0].g.type,type);
        assert(group[scope].includes(list[0]));
      }
    }
  }
});
test("Weekly and monthly awards use a common descending period end date",()=>{
  app.S={awards:[
    {player:"A",kind:"week",period:"2026-11-23"},
    {player:"B",kind:"week",period:"2026-12-07"},
    {player:"A",kind:"month",period:"2026-11-01"},
    {player:"A",kind:"week",period:"2026-12-07"}
  ]};
  assert.deepEqual(Array.from(app.playerHonours("a"),a=>a.date),["2026-12-11","2026-11-30","2026-11-27"]);
});
