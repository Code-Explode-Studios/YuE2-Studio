/** Full-frame procedural WebGL2 scenes; no external image, video or model assets.
 * The same renderer and output-frame clock are used for preview and MP4 export. */
export const VIDEO_SHADER_SCENES = ['Neon Cyberpunk City','Synthwave Highway','Dancing Silhouettes','Neon Club','Hyperspace','Liquid Nebula'] as const;
export type VideoShaderScene = typeof VIDEO_SHADER_SCENES[number];
export const isVideoShaderScene = (value: unknown): value is VideoShaderScene => (VIDEO_SHADER_SCENES as readonly unknown[]).includes(value);

const vertex = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
const fragment = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float clock;
uniform vec3 energy;
uniform vec3 primary;
uniform vec3 secondary;
uniform int scene;
out vec4 color;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float building(vec3 p){
 vec2 cell=floor(p.xz/5.+.5);
 if(abs(cell.x)<2.)return 2.5;
 vec2 local=p.xz-cell*5.;
 float h=3.+hash(cell)*12.;
 return box(vec3(local.x,p.y-h*.5,local.y),vec3(1.95,h*.5,1.98));
}
float world(vec3 p){return min(p.y,building(p));}
vec3 sky(vec3 d){
 float horizon=exp(-abs(d.y+.035)*8.);
 return vec3(.009,.012,.035)+secondary*.19*horizon+primary*.045*max(0.,d.y);
}
vec3 city(vec2 p){
 float t=clock;vec3 ro=vec3(sin(t*.25)*1.6,2.2+sin(t*.48)*.38,t*5.);
 vec3 rd=normalize(vec3(p.x,p.y-.035,1.05));
 float dist=0.;bool hit=false;vec3 pos=ro;
 for(int i=0;i<96;i++){
  pos=ro+rd*dist;float d=world(pos);
  if(d<.022){hit=true;break;}
  dist+=clamp(d*.8,.025,1.25);
  if(dist>105.)break;
 }
 vec3 col=sky(rd);
 if(hit){
  float fog=exp(-dist*.025);vec3 material;
  if(pos.y<.035){
   float lane=1.-smoothstep(.025,.075,abs(abs(pos.x)-2.8));
   float middle=(1.-smoothstep(.04,.09,abs(pos.x)))*step(.38,fract(pos.z*.25));
   float curb=1.-smoothstep(.04,.12,abs(abs(pos.x)-7.));
   float wet=pow(hash(vec2(floor(pos.x*9.),floor(pos.z*2.))),4.);
   material=vec3(.012,.018,.04)+primary*lane*.95+secondary*middle*.65+secondary*curb*1.2;
   material+=mix(primary,secondary,.5+.5*sin(pos.z*.5))*wet*.36*(.7+energy.x);
  }else{
   // Local building coordinates are packed from world XZ into vec2 XY.
   vec2 cell=floor(pos.xz/5.+.5);vec2 local=pos.xz-cell*5.;
   float side=step(abs(local.y),abs(local.x));
   vec2 uv=vec2(mix(local.x,local.y,side),pos.y);
   vec2 w=fract(uv*vec2(1.65,1.35));
   vec2 wi=floor(uv*vec2(1.65,1.35));
   float lit=step(.37,hash(wi+cell*17.));
   float pane=step(.17,w.x)*step(w.x,.76)*step(.17,w.y)*step(w.y,.72);
   vec3 neon=mix(primary,secondary,hash(cell+3.));
   float rim=1.-smoothstep(.025,.105,abs(abs(mix(local.y,local.x,side))-1.95));
   float signBand=step(.35,fract(pos.y*.25))*step(fract(pos.y*.25),.43)*step(.6,hash(cell));
   material=vec3(.012,.015,.035)+neon*(pane*lit*.65+rim*.9+signBand*(.7+energy.x));
   material+=vec3(.9,.6,.23)*pane*lit*.12;
  }
  col=mix(col,material,fog);
 }
 // Rain streaks and distant neon haze.
 vec2 rain=p*vec2(110.,20.);rain.y+=t*19.;
 float streak=step(.985,hash(floor(rain)))*smoothstep(.91,.99,fract(rain.x));
 col+=secondary*streak*.22+primary*exp(-abs(p.y+.08)*17.)*.08;
 return col;
}
vec3 highway(vec2 p){
 vec3 rd=normalize(vec3(p.x,p.y-.06,1.));vec3 col=sky(rd);
 float sun=length(p-vec2(0.,.17));
 float disc=1.-smoothstep(.29,.30,sun);
 col+=mix(primary,vec3(1.,.58,.18),clamp(p.y+.3,0.,1.))*disc*step(.15,fract(p.y*45.))*1.1;
 if(rd.y<-.025){
  float z=-1.5/rd.y;vec2 q=vec2(rd.x*z,rd.z*z+clock*9.);
  float road=1.-smoothstep(3.4,3.6,abs(q.x));
  float edge=1.-smoothstep(.04,.13,abs(abs(q.x)-3.5));
  float grid=1.-smoothstep(.035,.10,min(abs(fract(q.x*.5)-.5),abs(fract(q.y*.35)-.5)));
  float stripe=(1.-smoothstep(.035,.085,abs(q.x)))*step(.4,fract(q.y*.18));
  vec3 ground=mix(primary*grid*.55,vec3(.009,.01,.025),road)+secondary*edge*1.4+vec3(.9)*stripe*.65;
  col=mix(col,ground,exp(-z*.012));
 }
 return col;
}
float segment(vec2 p,vec2 a,vec2 b,float radius){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/max(dot(v,v),.0001),0.,1.))-radius;}
float dancer(vec2 p,float phase,float style){
 float sway=sin(phase)*.075;
 vec2 hip=vec2(sway,.48+sin(phase*2.)*.035);
 vec2 shoulder=hip+vec2(sin(phase+.6)*.045,.27);
 vec2 head=shoulder+vec2(0.,.125);
 float d=length((p-head)*vec2(1.,.86))-.075;
 d=min(d,segment(p,hip,shoulder,.075));
 for(int i=0;i<2;i++){
  float s=i==0?-1.:1.;
  vec2 root=shoulder+vec2(s*.075,-.015);
  vec2 elbow=root+vec2(s*(.12+.045*sin(phase+s)),.09*sin(phase+s*1.7)-.065);
  vec2 hand=elbow+vec2(s*.10*cos(phase*.7+s),.14*sin(phase+style+s));
  d=min(d,segment(p,root,elbow,.034));d=min(d,segment(p,elbow,hand,.027));
  vec2 knee=hip+vec2(s*(.075+.08*sin(phase+s)), -.235);
  vec2 foot=vec2(s*(.13+.055*cos(phase+s)),.04+.045*max(0.,sin(phase+s*3.)));
  d=min(d,segment(p,hip+vec2(s*.04,0.),knee,.049));d=min(d,segment(p,knee,foot,.037));
  d=min(d,segment(p,foot,foot+vec2(s*.08,-.005),.031));
 }
 return d;
}
vec3 club(vec2 p,bool crowd){
 vec3 col=vec3(.012,.008,.035)+primary*.09*exp(-length(p)*2.);
 float floorY=-.48;
 for(int i=0;i<5;i++){
  float k=float(i);float x=(k-2.)*.39;
  float ray=abs(p.x-x-(p.y-.65)*sin(clock*.8+k)*.4);
  col+=mix(primary,secondary,mod(k,2.))*exp(-ray*15.)*max(0.,.65-p.y)*(.16+energy.x*.28);
 }
 if(p.y<floorY){
  vec2 q=vec2(p.x/(.08+floorY-p.y),1./(.08+floorY-p.y)+clock*.5);
  float grid=1.-smoothstep(.02,.055,min(abs(fract(q.x)-.5),abs(fract(q.y)-.5)));
  col+=secondary*grid*.38;
 }
 for(int i=0;i<5;i++){
  if(!crowd && i>2)break;
  float k=float(i);float x=(k-(crowd?2.:1.))*(crowd?.34:.48);
  float scale=(crowd?.78:1.02)*(1.-.12*abs(k-(crowd?2.:1.)));
  vec2 q=vec2((p.x-x)/scale,(p.y-floorY)/scale);
  float d=dancer(q,clock*4.3+k*1.9+energy.x*.15,k);
  vec3 neon=mix(primary,secondary,mod(k,2.));
  float glow=exp(-max(0.,d)*38.)*.42;
  float body=1.-smoothstep(-.008,.008,d);
  col+=neon*glow*(.7+energy.x);
  col=mix(col,vec3(.025,.014,.055)+neon*.11,body);
  col+=neon*exp(-abs(d)*125.)*.85;
 }
 return col;
}
vec3 abstractScene(vec2 p,bool nebula){
 float r=length(p),a=atan(p.y,p.x),z=1./max(.04,r);
 if(nebula){
  float v=sin(p.x*9.+clock*.6+sin(p.y*8.-clock*.4)*2.)+sin(p.y*11.+clock*.4+sin(p.x*7.)*2.);
  return mix(primary,secondary,.5+.5*sin(v*2.+clock*.3))*pow(abs(sin(v+r*3.)),3.)*(.35+energy.x*.7)*exp(-r*.8);
 }
 float tunnel=pow(abs(sin(a*7.+z*.6-clock*2.)),9.)*pow(abs(cos(z*2.-clock*5.)),3.);
 return mix(primary,secondary,.5+.5*sin(z*.5))*tunnel*(.5+energy.x)*min(1.,r*7.);
}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*resolution)/resolution.y;
 // Keep the scene composition wide enough for portrait exports.
 p.x*=max(1.,resolution.y/resolution.x*.85);
 vec3 c=scene==0?city(p):scene==1?highway(p):scene==2?club(p,false):scene==3?club(p,true):abstractScene(p,scene==5);
 float vignette=clamp(1.-dot(p,p)*.45,.45,1.);
 color=vec4(clamp(c*vignette*(.93+energy.z*.25),0.,1.),1.);
}`;

function rgb(hex: string): [number,number,number] {
 const value = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1),16) : 0xec4899;
 return [(value>>16)/255,((value>>8)&255)/255,(value&255)/255];
}

export function createVideoShaderRenderer() {
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
 if(!context) throw new Error('Shaders Only requires WebGL2 support.');
 const gl:WebGL2RenderingContext=context;
 const compile=(type:number,source:string)=>{
  const s=gl.createShader(type);if(!s)throw new Error('Shader allocation failed.');
  gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error(error||'Shader compilation failed.');}
  return s;
 };
 const vs=compile(gl.VERTEX_SHADER,vertex);
 let fs:WebGLShader;
 try{fs=compile(gl.FRAGMENT_SHADER,fragment);}catch(error){gl.deleteShader(vs);throw error;}
 const program=gl.createProgram();
 if(!program){gl.deleteShader(vs);gl.deleteShader(fs);throw new Error('Shader program allocation failed.');}
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){const error=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw new Error(error||'Shader linking failed.');}
 const vao=gl.createVertexArray();
 gl.bindVertexArray(vao);gl.useProgram(program);
 const uniforms=Object.fromEntries(['resolution','clock','energy','primary','secondary','scene'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {
  render(ctx:CanvasRenderingContext2D,width:number,height:number,scene:VideoShaderScene,time:number,bins:Uint8Array,c1:string,c2:string,motion:number) {
   if(gl.isContextLost())throw new Error('Video shader GPU context lost.');
   // Bound expensive ray marching to 1280 pixels on the long edge.
   const scale=Math.min(1,1280/Math.max(width,height));
   const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   gl.viewport(0,0,w,h);
   const band=(a:number,b:number)=>{let sum=0;const end=Math.min(b,bins.length);for(let i=a;i<end;i++)sum+=bins[i];return sum/Math.max(1,end-a)/255;};
   gl.uniform2f(uniforms.resolution,w,h);gl.uniform1f(uniforms.clock,time*motion);
   gl.uniform3f(uniforms.energy,band(0,16),band(16,110),band(110,400));
   gl.uniform3fv(uniforms.primary,rgb(c1));gl.uniform3fv(uniforms.secondary,rgb(c2));
   gl.uniform1i(uniforms.scene,Math.max(0,VIDEO_SHADER_SCENES.indexOf(scene)));
   gl.drawArrays(gl.TRIANGLES,0,3);
   ctx.drawImage(canvas,0,0,width,height);
  },
  destroy(){gl.deleteVertexArray(vao);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();}
 };
}
