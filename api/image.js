import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const site=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const [,databaseUrl,publicKey]=site.match(/SUPABASE_URL="([^"]+)",SUPABASE_KEY="([^"]+)"/);
const decode=v=>typeof v==="string"&&/^(?:[0-9a-f]{2}){1,200}$/.test(v)?Buffer.from(v,"hex").toString("utf8"):"";
export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(!["GET","HEAD"].includes(req.method)){res.setHeader("Allow","GET, HEAD");return res.status(405).end()}
  const key=decode(req.query.k),group=decode(req.query.g),version=req.query.v;
  if(!(key.startsWith("photo:")||key.startsWith("team-logo:")||key==="groups"&&group)||typeof version!=="string"||!/^[0-9a-f]{32}$/.test(version))return res.status(400).end();
  try{
    const url=new URL("/rest/v1/settings",databaseUrl);
    url.search=new URLSearchParams({select:"value",key:"eq."+key,limit:"1"});
    const response=await fetch(url,{headers:{apikey:publicKey},signal:AbortSignal.timeout(8000)});
    if(!response.ok)return res.status(503).end();
    const row=(await response.json())[0];
    const value=key==="groups"?(Array.isArray(row?.value)?row.value.find(g=>g.id===group)?.logo:null):row?.value;
    if(typeof value!=="string"||!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(value)||createHash("md5").update(value).digest("hex")!==version)return res.status(404).end();
    const bytes=Buffer.from(value.slice("data:image/webp;base64,".length),"base64");
    if(bytes.length>1048576||bytes.toString("ascii",0,4)!=="RIFF"||bytes.toString("ascii",8,12)!=="WEBP")return res.status(404).end();
    res.setHeader("Content-Type","image/webp");
    res.setHeader("Content-Length",bytes.length);
    res.setHeader("Cache-Control","public, max-age=3600, s-maxage=3600, immutable");
    return res.status(200).end(req.method==="HEAD"?undefined:bytes);
  }catch{return res.status(503).end()}
}
