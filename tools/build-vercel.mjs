import { cp, mkdir, writeFile } from "node:fs/promises";

await mkdir("public/matches", { recursive: true });
await cp("index.html", "public/index.html");
await cp("assets", "public/assets", {recursive:true});
await cp("matches/jfl-preview.png", "public/matches/jfl-preview.png");
await writeFile("public/matches/published.js", "window.jflDynamicShares = true;\n");
for(const [family,face] of [["barlow-condensed","800-normal"],["barlow-condensed","800-italic"],["inter","wght-normal"]]){
  const dir="node_modules/@fontsource"+(family==="inter"?"-variable":"")+"/"+family;
  await cp(dir+"/files/"+family+"-latin-"+face+".woff2","public/assets/"+face+".woff2");
  await cp(dir+"/LICENSE","public/assets/"+family+"-LICENSE.txt");
}
