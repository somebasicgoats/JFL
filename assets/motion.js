// Tactical playback follows a saved event list and never consumes the simulation RNG.
class MatchAnimator{
  constructor(dialog,names){
    this.dialog=dialog;
    this.names=names;
    this.canvas=dialog.querySelector(".match-stage canvas");
    this.ctx=this.canvas.getContext("2d");
    this.caption=dialog.querySelector(".action-strip");
    this.speed=1;
    this.reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.pitch=this.paintGrass();
    this.pauseButton=dialog.querySelector("[data-pause]");
    this.pauseButton.onclick=()=>this.setPause(!this.paused);
    dialog.querySelector("[data-speed]").onclick=e=>{
      this.speed=this.speed===1?2:this.speed===2?4:1;
      e.currentTarget.textContent=this.speed+"×";
    };
    this.setPause(false);
  }
  paintGrass(){
    const surface=document.createElement("canvas");
    surface.width=1000;surface.height=650;
    const ctx=surface.getContext("2d");
    ctx.fillStyle="#0b322d";ctx.fillRect(0,0,1000,650);
    ctx.save();ctx.translate(40,35);
    for(let i=0;i<16;i++){
      ctx.fillStyle=i%2?"#19654e":"#1c7055";
      ctx.fillRect(i*57.5,0,58,580);
    }
    const shade=ctx.createRadialGradient(460,270,65,460,270,590);
    shade.addColorStop(0,"#b7ffcb0b");shade.addColorStop(1,"#0018296e");
    ctx.fillStyle=shade;ctx.fillRect(0,0,920,580);
    ctx.lineWidth=2.6;ctx.strokeStyle="#dffff7b3";ctx.fillStyle="#fff";
    ctx.strokeRect(0,0,920,580);
    ctx.beginPath();ctx.moveTo(460,0);ctx.lineTo(460,580);ctx.stroke();
    ctx.beginPath();ctx.arc(460,290,80,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.arc(460,290,4,0,Math.PI*2);ctx.fill();
    for(let i=0;i<2;i++){
      ctx.save();if(i){ctx.translate(920,0);ctx.scale(-1,1)}
      ctx.strokeRect(0,111,145,358);ctx.strokeRect(0,208,49,164);
      ctx.beginPath();ctx.arc(98,290,80,-.94,.94);ctx.stroke();
      ctx.beginPath();ctx.arc(98,290,3.7,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#ffffff22";ctx.fillRect(-24,254,24,72);
      ctx.strokeStyle="#efffff";ctx.strokeRect(-24,254,24,72);ctx.lineWidth=1;
      for(let y=260;y<326;y+=6){ctx.beginPath();ctx.moveTo(-24,y);ctx.lineTo(0,y);ctx.stroke()}
      for(let x=-18;x<0;x+=6){ctx.beginPath();ctx.moveTo(x,254);ctx.lineTo(x,326);ctx.stroke()}
      ctx.restore();
    }
    ctx.restore();return surface;
  }
  setPause(value){
    this.paused=value;
    this.pauseButton.textContent=value?phrase("Resume","Reprendre"):"Pause";
    this.pauseButton.setAttribute("aria-pressed",String(value));
  }
  stop(){
    cancelAnimationFrame(this.frame);this.running=false;this.setPause(false);
  }
  arrange(lines,second=false){
    this.players=lines.flatMap((line,team)=>tacticalRows(line).flatMap((group,i)=>group.map((row,j)=>{
      const right=(team===0)!==second;
      const x=[422,300,152,34][i],y=(j+1)*580/(group.length+1);
      return {...row,team,x:right?x:920-x,y:right?y:580-y};
    })));
  }
  reset(lines,minute=0){
    this.arrange(lines,minute>45);
    this.paint(this.players,{x:460,y:290,z:0});
    this.caption.textContent=minute?minute+"′ · "+(minute===45?phrase("Half-time","Mi-temps"):minute===90?phrase("Full time","Terminé"):phrase("Ready","Prêt")):phrase("Kickoff","Coup d’envoi");
  }
  play(lines,ids,events,onEvent,onEnd){
    this.stop();
    this.reset(lines,events[0]?.minute||0);
    if(this.reduced||!events.length){
      events.forEach(onEvent);onEnd();return;
    }
    this.running=true;
    let cursor=0,elapsed=0,previous=performance.now(),published=false;
    const advance=now=>{
      if(!this.running||!this.dialog.open)return;
      const e=events[cursor],side=ids.indexOf(e.club);
      const action=["goal","chance",undefined].includes(e.kind);
      const duration=action?2850:950;
      if(!this.paused)elapsed+=Math.min(65,now-previous)*this.speed;
      previous=now;
      const progress=Math.min(1,elapsed/duration);
      if(!published&&progress>=(action?.79:.12)){
        published=true;onEvent(e);
        this.caption.textContent=e.minute+"′ · "+careerEventText(e);
      }
      if(!this.paused&&side>=0){
        this.arrange(lines,e.minute>45);
        if(action){
          if(!published)this.caption.textContent=e.minute+"′ · "+this.names[side]+"  "+((side===0)!==(e.minute>45)?"→":"←");
          this.attack(e,side,progress);
        }else this.paint(this.players,{x:460,y:290,z:0});
      }
      if(progress>=1){
        if(e.kind==="sub"&&side>=0){
          const off=lines[side].find(p=>(e.outId&&p.id===e.outId)||p.name===e.outcome);
          if(off)Object.assign(off,{name:e.scorer,id:e.scorerId});
        }
        if(e.kind==="red"&&side>=0)lines[side]=lines[side].filter(p=>p.name!==e.scorer);
        if(++cursor===events.length){this.stop();onEnd();return}
        elapsed=0;published=false;
      }
      this.frame=requestAnimationFrame(advance);
    };
    this.frame=requestAnimationFrame(advance);
  }
  attack(event,side,t){
    const own=this.players.filter(p=>p.team===side);
    const striker=own.find(p=>p.id===event.scorerId)||own.find(p=>p.name===event.scorer)||own.find(p=>POS[p.pos]==="att")||own[0];
    if(!striker)return this.paint(this.players,{x:460,y:290,z:0});
    const passer=own.find(p=>event.assistId&&p.id===event.assistId)||own.find(p=>p!==striker&&POS[p.pos]==="mid")||own.find(p=>p!==striker)||striker;
    const right=(side===0)!==(event.minute>45);
    const direction=right?1:-1;
    const percent=event.x??(side===0?82:18);
    const shot={x:9.2*(event.minute>45?100-percent:percent),y:5.8*(event.y??50)};
    const pass={x:460+direction*115,y:shot.y<290?365:215};
    const saved=event.kind==="chance"&&event.outcome==="Shot saved";
    const goal=event.kind!=="chance";
    const offset=event.minute%2?1:-1;
    const target={x:right?saved?888:936:saved?32:-16,y:290+offset*(goal?24:saved?12:68)};
    const mix=(a,b,f)=>a+(b-a)*Math.min(1,Math.max(0,f));
    const path=(a,b,f,lift)=>({x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:Math.sin(Math.PI*Math.min(1,Math.max(0,f)))*lift});
    const ball=t<.24?path({x:460,y:290},pass,t/.24,8):t<.58?path(pass,shot,(t-.24)/.34,21):path(shot,target,(t-.58)/.21,12);
    const moved=this.players.map((p,i)=>{
      const actor=p===striker,helper=p===passer;
      const step=Math.sin(Math.min(1,t/.76)*Math.PI/2);
      let x=p.x+direction*step*(p.team===side?188:103);
      let y=p.y+(shot.y-p.y)*step*.13+Math.sin(i+t*5)*step*14;
      if(p.pos==="GK"){
        x=p.x;y=p.team===side?290:mix(290,290+offset*(saved?12:goal?-16:20),(t-.57)/.18);
      }
      if(helper||actor){
        const end=actor?shot:pass;
        const arrival=actor?.56:.23;
        x=mix(p.x,end.x-direction*14,t/arrival);y=mix(p.y,end.y,t/arrival);
      }
      return {...p,x:Math.max(12,Math.min(908,x)),y,active:t<.26?helper:actor};
    });
    this.separate(moved);
    this.paint(moved,ball,t>.79&&goal);
    // A short transition between highlights signals a cut in match time.
    const fade=Math.max(0,1-t/.07,(t-.93)/.07);
    if(fade>0){
      this.ctx.save();
      this.ctx.globalAlpha=Math.min(1,fade);
      this.ctx.drawImage(this.pitch,0,0);
      this.ctx.restore();
    }
  }
  separate(players){
    // Keep the ball carrier fixed and move nearby markers apart.
    for(let step=0;step<4;step++){
      let changed=false;
      for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
        const a=players[i],b=players[j];
        const dx=a.x-b.x,dy=a.y-b.y,gap=a.active||b.active?44:38;
        if(dx*dx+dy*dy>=gap*gap)continue;
        const dist=Math.hypot(dx,dy),push=gap-dist;
        const x=dist?dx/dist:0,y=dist?dy/dist:1;
        const part=a.active?0:b.active?1:.5;
        a.x+=x*push*part;a.y+=y*push*part;
        b.x-=x*push*(1-part);b.y-=y*push*(1-part);
        changed=true;
      }
      if(!changed)break;
      for(const p of players){
        p.x=Math.max(12,Math.min(908,p.x));p.y=Math.max(16,Math.min(564,p.y));
      }
    }
  }
  paint(players,ball,goal=false){
    const c=this.ctx;
    c.drawImage(this.pitch,0,0);c.save();c.translate(40,35);
    c.textAlign="center";c.textBaseline="middle";
    function disk(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
    for(const p of players){
      const color=p.team===0?"#ffcf53":"#adceff";
      disk(p.x+1,p.y+4,17,"#06161166");
      if(p.active)disk(p.x,p.y,24,"#ffffff65");
      disk(p.x,p.y,17,"#0a2023");
      disk(p.x,p.y,14,p.pos==="GK"?(p.team===0?"#ff965e":"#a3ffdc"):color);
      c.font="800 14px Inter, sans-serif";c.fillStyle="#0c1d29";
      c.fillText(p.pos,p.x,p.y+1,25);
    }
    for(const p of players.filter(p=>p.active)){
      const x=Math.max(75,Math.min(p.x,845));
      c.fillStyle="#061019ec";c.fillRect(x-78,p.y+24,156,27);
      c.fillStyle="#fff";c.font="700 17px Inter, sans-serif";c.fillText(p.name,x,p.y+38,146);
    }
    disk(ball.x+2,ball.y+5,9,"#00160b77");
    disk(ball.x,ball.y-ball.z,10+ball.z/7,"#0c1016");disk(ball.x,ball.y-ball.z,8+ball.z/7,"white");disk(ball.x,ball.y-ball.z,3,"#0c1016");
    if(goal){
      c.fillStyle="#101317ef";c.fillRect(353,244,214,92);
      c.font="italic 800 65px Barlow,sans-serif";c.fillStyle="#ffcb4c";c.fillText(phrase("GOAL!","BUT !"),460,285);
    }
    c.restore();
  }
}
