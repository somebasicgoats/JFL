import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const app=vm.createContext({
  names:()=>["Other","Centre","Backup","Left","Wide"],
  nk:n=>n.toLowerCase(),fullName:n=>n,isNA:()=>false,
  S:{pos:{backup:{positions:["LB","CB"]}}},
  primaryOf:k=>({left:"LB",centre:"CB",backup:"CB",wide:"LB",other:"ST"})[k],
  POS:{CB:"def",LB:"def",ST:"att",GK:"gk"},
  cardRatings:(n,mode)=>({ov:mode==="keeper"?62:n==="Wide"?91:85})
});
vm.runInContext(readFileSync(new URL("../assets/club.js",import.meta.url),"utf8"),app);
test("Fit outranks overall and players already on the pitch retain their slot",()=>{
  const rows=app.slotCandidates({s:{0:"Backup"}},"LB");
  assert.deepEqual(Array.from(rows,r=>r.name),["Wide","Left","Backup","Centre","Other"]);
  assert.equal(rows[2].slot,0);
  assert.equal(rows[3].fit,2);
  assert.equal(app.slotCandidates({s:{}},"GK")[0].rating,62);
});
test("Player lookup tolerates accents, spacing and punctuation",()=>{
  assert.equal(app.clubSearchKey("J.-R. Rémi"),"jrremi");
});
