import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/share.js";

const id="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
async function request(query,method="GET"){
  const response={headers:{},
    setHeader(k,v){this.headers[k]=v},
    status(code){this.code=code;return this},
    end(body){this.body=body}
  };
  await handler({query,method},response);
  return response;
}
test("Match report, metadata and share image use the same match",async t=>{
  const fixture={id,type:"vs",date:"2026-12-11",teams:[
    {name:"A",label:"A & B",players:[{g:2}]},
    {name:"B",label:"Visitors",players:[{g:1,o:1}]}
  ]};
  t.mock.method(globalThis,"fetch",async url=>Response.json(url.pathname.endsWith("/games")?[fixture]:[]));
  const query={kind:"match",id};
  const html=await request(query);
  assert.equal(html.code,200);
  assert.ok(html.body.includes('property="og:title" content="A &amp; B 3–1 Visitors"'));
  assert.ok(html.body.includes('property="og:image" content="https://new-korp-league.vercel.app/share/match/'+id+'?image=1"'));
  assert.ok(html.body.includes('id="view"'));
  const png=await request({...query,image:"1"});
  assert.equal(png.headers["Content-Type"],"image/png");
  assert.equal(png.body.readUInt32BE(16),1200);
  assert.equal(png.body.readUInt32BE(20),630);
  assert.equal((await request(query,"HEAD")).body,undefined);
  assert.equal((await request({...query,id:"bad/path"})).code,404);
});
