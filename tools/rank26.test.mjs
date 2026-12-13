import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../assets/rank26.js", import.meta.url), "utf8");
function loadBallot(globals = {}) {
  const context = vm.createContext(globals);
  vm.runInContext(source, context);
  return context;
}

test("moving a nominee preserves all twenty distinct players and undo history", () => {
  const { reorder26 } = loadBallot();
  const original = Object.freeze(Array.from({length:20}, (_,i) => i));
  const next = reorder26(original, 19, 0);
  assert.deepEqual(next, [19, ...original.slice(0,19)]);
  assert.deepEqual(reorder26(next, 0, 19), original);
  assert.deepEqual(reorder26(next, 1, 2).slice(0,4), [19,1,0,2]);
});

test("automatic nominations use the full awards window and the league points ranking", () => {
  const { pointsNominees26 } = loadBallot({
    apps: () => ["2026-08-27","2026-08-28","2026-12-11","2026-12-12"].map(d => ({d})),
    topN(rows, key, limit, descending, filters) {
      assert.deepEqual(rows.map(row => row.d), ["2026-08-28", "2026-12-11"]);
      assert.deepEqual([key,limit,descending,filters.mode,filters.season],
        ["pts",20,true,"all","60ba3869-6e74-4005-8567-e0871d4759b3"]);
      return [{n:"abc", pts:78}];
    },
    S:{pinfo:{abc:{name:"ABC"}}}, nk:n=>n
  });
  const [nominee] = pointsNominees26();
  assert.deepEqual({...nominee}, {player:"ABC",points:78});
});
