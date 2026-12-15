/** Canvas effects shared by preview and offline MP4 export.
 * These are original procedural graphics, independent of the GPU shader bank. */
export const EXTRA_VIDEO_PRESETS = ['Neon Tunnel','Musical Rain','Aurora Ribbons','Galaxy Spiral','Pulse Rings','Laser Grid','Kaleidoscope','Electric Storm','Retro Sun','Orbit Trails','Equalizer Skyline','Liquid Bloom','Star Warp','Prism','Vinyl Pulse','Fireflies'] as const;
export type ExtraVideoPreset = typeof EXTRA_VIDEO_PRESETS[number];
export function isExtraVideoPreset(value: string): value is ExtraVideoPreset { return (EXTRA_VIDEO_PRESETS as readonly string[]).includes(value); }
const TAU = Math.PI*2;
const hash = (x:number) => { const n=Math.sin(x*127.1+311.7)*43758.5453; return n-Math.floor(n); };
export function drawExtraVideoPreset(ctx:CanvasRenderingContext2D, preset:ExtraVideoPreset, width:number,height:number,cx:number,cy:number,bins:Uint8Array,time:number,c1:string,c2:string) {
  const unit=Math.min(width,height)/1080, r=Math.min(width,height)*.34;
  const energy=(i:number)=> (bins[Math.abs(i)%Math.max(1,bins.length)]??0)/255;
  const bass=Array.from({length:16},(_,i)=>energy(i)).reduce((a,b)=>a+b,0)/16;
  const line=(x:number,y:number,x2:number,y2:number)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};
  const ring=(radius:number)=>{ctx.beginPath();ctx.arc(0,0,Math.max(0,radius),0,TAU);ctx.stroke();};
  const dot=(x:number,y:number,rad:number)=>{ctx.beginPath();ctx.arc(x,y,Math.max(.5,rad),0,TAU);ctx.fill();};
  ctx.save();ctx.translate(cx,cy);ctx.globalCompositeOperation='screen';ctx.lineWidth=2.5*unit;ctx.strokeStyle=c1;ctx.fillStyle=c2;
  switch(preset){
    case 'Neon Tunnel':
    case 'Prism':
      for(let i=0;i<20;i++){const z=(i/20+time*.22)%1;const rad=r*(.04+z*z*1.6)*(1+bass*.16);const sides=preset==='Prism'?3:8;
        ctx.strokeStyle=i%2?c1:c2;ctx.globalAlpha=z*.8;ctx.beginPath();for(let j=0;j<=sides;j++){const a=j/sides*TAU+time*.2+z;const x=Math.cos(a)*rad,y=Math.sin(a)*rad;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
      break;
    case 'Musical Rain': {
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(31*unit)+'px sans-serif';
      const glyphs=['♪','♫','♬','♩','♯','♭'];const gap=32*unit;
      for(let col=0;col<Math.ceil(width/gap);col++){const x=col*gap-width/2;const speed=1.6+hash(col)*3;const head=((time*speed*(40+bass*25)+hash(col+5)*height)% (height+gap*12))-height/2;
        for(let j=0;j<12;j++){let y=head-j*gap;y=((y+height/2+height)%(height+gap*12))-height/2;ctx.globalAlpha=Math.pow(1-j/12,2)*.95;ctx.fillStyle=j===0?'#d9ffe5':'#23e968';ctx.fillText(glyphs[Math.floor(hash(col*53+j+Math.floor(time*2))*glyphs.length)],x,y);}}
      break;
    }
    case 'Aurora Ribbons':
    case 'Electric Storm':
      for(let k=0;k<7;k++){ctx.strokeStyle=k%2?c1:c2;ctx.globalAlpha=.35+energy(k*5)*.5;ctx.lineWidth=(preset==='Aurora Ribbons'?8:2)*unit;ctx.beginPath();for(let j=0;j<=100;j++){const x=(j/100-.5)*width,y=Math.sin(j*.08+time+k)*r*.22+Math.sin(j*.23-time*1.4+k)*r*(preset==='Electric Storm'?.2:.08)+energy(j+k*3)*r*.16+(k-3)*r*.12;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}break;
    case 'Galaxy Spiral':
    case 'Orbit Trails':
      for(let i=0;i<300;i++){const arm=i%5;const f=hash(i+3);const a=arm*TAU/5+f*5+time*.25;const radius=f*r*(1+bass*.32);ctx.globalAlpha=.3+energy(i%80)*.7;ctx.fillStyle=arm%2?c1:c2;dot(Math.cos(a)*radius,Math.sin(a)*radius*(preset==='Orbit Trails'?.55:1),unit*(1+hash(i)*4));}break;
    case 'Pulse Rings':
    case 'Vinyl Pulse':
      for(let i=0;i<16;i++){const phase=(i/16+time*.15)%1;ctx.globalAlpha=(1-phase)*.8;ctx.strokeStyle=i%2?c1:c2;ctx.lineWidth=(2+energy(i*4)*6)*unit;ring(r*(preset==='Vinyl Pulse'?(.22+phase*.78):phase*1.45)*(1+bass*.25));}
      if(preset==='Vinyl Pulse'){ctx.globalAlpha=.85;ctx.fillStyle=c1;dot(0,0,r*.16);ctx.globalAlpha=1;ctx.fillStyle='#080808';dot(0,0,r*.028);}break;
    case 'Laser Grid':
    case 'Retro Sun': {
      const horizon=r*.12;for(let i=-13;i<=13;i++){ctx.globalAlpha=.55;line(i*r*.055,horizon,i*r*.22,r*1.5);}
      for(let i=0;i<14;i++){const z=(i/14+time*.3)%1,y=horizon+z*z*r*1.4;ctx.globalAlpha=.3+z*.6;line(-width/2,y,width/2,y);}
      if(preset==='Retro Sun'){ctx.globalAlpha=.8;const grad=ctx.createLinearGradient(0,-r*.9,0,horizon);grad.addColorStop(0,c2);grad.addColorStop(1,c1);ctx.fillStyle=grad;for(let i=0;i<13;i++){const y=-r*.8+i*r*.065;const span=Math.sqrt(Math.max(0,(r*.48)**2-(y+r*.35)**2));ctx.fillRect(-span,y,span*2,r*.048);}}break;
    }
    case 'Kaleidoscope':
    case 'Liquid Bloom':
      for(let j=0;j<9;j++){ctx.rotate(TAU/9);ctx.strokeStyle=j%2?c1:c2;ctx.globalAlpha=.55;ctx.beginPath();for(let i=0;i<=90;i++){const a=i/90*TAU;const rr=r*(.24+Math.sin(a*(preset==='Liquid Bloom'?3:5)+time+j)*.1+energy(i)*.12);const x=Math.cos(a)*rr+r*.38,y=Math.sin(a)*rr;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}break;
    case 'Equalizer Skyline':
      for(let i=0;i<60;i++){const w=width/60,h=(.04+energy(i*2)*.67)*r*2;const x=i*w-width/2;ctx.fillStyle=i%2?c1:c2;ctx.globalAlpha=.65;ctx.fillRect(x,r*.8-h,w*.7,h);ctx.globalAlpha=.17;ctx.fillRect(x,r*.85,w*.7,h*.35);}break;
    case 'Star Warp':
    case 'Fireflies':
      for(let i=0;i<180;i++){const a=hash(i)*TAU,z=(hash(i+2)+time*(preset==='Star Warp'?.23:.035))%1;const rad=preset==='Star Warp'?z*z*r*1.8:hash(i+1)*r*1.5;const x=Math.cos(a+time*.04)*rad,y=Math.sin(a+time*.04)*rad;ctx.globalAlpha=.2+z*.75;ctx.strokeStyle=i%2?c1:c2;ctx.fillStyle=ctx.strokeStyle;if(preset==='Star Warp')line(x*.83,y*.83,x,y);else dot(x,y,(1+z*4+energy(i%70)*3)*unit);}break;
  }
  ctx.restore();
}
