import {createCanvas, loadImage, GlobalFonts} from "@napi-rs/canvas";
import {fileURLToPath} from "node:url";

const local=file=>fileURLToPath(new URL("../"+file,import.meta.url));
GlobalFonts.registerFromPath(local("node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff"),"Barlow");
const backdrop=loadImage(local("assets/stadium.webp"));
const crest=loadImage(local("assets/jfl.webp"));

export async function scoreImage({labels,score,date,kind,badges},trustedBadges=new Set()){
  const canvas=createCanvas(1200,630), ctx=canvas.getContext("2d");
  ctx.drawImage(await backdrop,-345,0,1890,630);
  ctx.fillStyle="rgba(6,9,13,.73)";
  ctx.fillRect(0,0,1200,630);
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  const gold="#ffcb4c";
  const text=(value,x,y,size,width,color="#fff")=>{
    ctx.fillStyle=color;
    ctx.font=`800 ${size}px Barlow`;
    ctx.fillText(value,x,y,width);
  };
  text("JFL   /   LIGUE NEW KORP",600,70,42,900,gold);
  ctx.fillRect(60,115,1080,2);
  for(let i=0;i<2;i++){
    const x=i?955:245;
    let img;
    if(trustedBadges.has(badges[i])){
      img=await loadImage(Buffer.from(badges[i].split(",")[1],"base64")).catch(()=>null);
    }else if(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(badges[i]||"")&&badges[i].length<1200000){
      img=await loadImage(Buffer.from(badges[i].split(",")[1],"base64")).catch(()=>null);
    }
    if(!img&&labels[i].toLowerCase()==="jfl fc")img=await crest;
    if(img){
      const scale=215/Math.max(img.width,img.height);
      ctx.drawImage(img,x-img.width*scale/2,263-img.height*scale/2,img.width*scale,img.height*scale);
    }else{
      ctx.fillStyle="#191b22";ctx.strokeStyle=gold;ctx.lineWidth=6;
      ctx.beginPath();ctx.arc(x,263,91,0,Math.PI*2);ctx.fill();ctx.stroke();
      text(labels[i].split(/\s+/).slice(0,3).map(s=>s[0]).join("").toUpperCase(),x,260,72,130,gold);
    }
    text(labels[i].toUpperCase(),x,426,55,410);
  }
  text("RÉSULTAT FINAL",600,211,33,260,gold);
  text(score,600,310,156,340);
  ctx.fillStyle=gold;ctx.fillRect(60,505,1080,2);
  text(date.toUpperCase()+"    ·    "+kind.toUpperCase(),600,561,38,1020);
  return canvas.toBuffer("image/png");
}
