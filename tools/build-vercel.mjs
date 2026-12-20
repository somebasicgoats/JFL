import { cp, mkdir, writeFile, readFile } from "node:fs/promises";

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

const site = await readFile("index.html","utf8");
const pages = {"matchs":"Matchs","equipes":"Équipes","stats":"Statistiques","records":"Livre des records","awards":"Awards","actualites":"Actualités","jfl-fc":"JFL FC","manager":"Manager","jeux":"Jeux","joueurs":"Joueurs"};
for(const [slug,name] of Object.entries(pages)){
 const title = name + " · JFL";
 await writeFile("public/"+slug+".html",site
  .replace(/<title>[^<]*<\/title>/,"<title>"+title+"</title>")
  .replace(/<meta property="og:title" content="[^"]*">/,'<meta property="og:title" content="'+title+'">')
  .replace(/<meta property="og:url" content="[^"]*">/,'<meta property="og:url" content="https://new-korp-league.vercel.app/'+slug+'">'));
}
