/* smooth graphics: on High, draw every game at a higher resolution than the screen (supersampling) so edges are smooth instead of jagged.
   Low keeps it at 1×. If a computer can't keep up, it steps back down on its own. */
(function(){ if(window.__rrDPR) return; window.__rrDPR=1; window.__rrRealDPR=window.devicePixelRatio||1; try{ if(/^\/hq/.test(location.pathname)) return; const real=window.devicePixelRatio||1; let g='high'; try{ g=localStorage.getItem('rrGfx')||'high'; }catch(e){}
  let want=real; if(g==='low') want=1; else if(real<1.75){ const strong=(navigator.hardwareConcurrency||4)>=4&&(navigator.deviceMemory||4)>=4; want=g==='ultra'?2:(strong?1.75:1.4); }
  if(Math.abs(want-real)<.01) return; let cur=want; const floor=g==='low'?1:Math.max(1,real);
  Object.defineProperty(window,'devicePixelRatio',{get:()=>cur,configurable:true});
  let n=0,t0=0,acc=0; const tick=t=>{ if(t0&&!document.hidden){ acc+=Math.min(100,t-t0); n++; } t0=t; if(n>=90){ const avg=acc/n; acc=0; n=0; if(avg>30&&cur>floor) cur=Math.max(floor,cur-.2); } if(cur>floor) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}catch(e){} })();
function makeR3(glc,stage){
  let gl=null;
  try{ gl=glc.getContext('webgl',{antialias:true,alpha:false})||glc.getContext('experimental-webgl'); }catch(e){}
  if(!gl) return {ok:false};
  const hx=h=>{ const n=parseInt(h.slice(1),16); return [(n>>16)&255,(n>>8)&255,n&255]; };
  let time=0;
  /* graphics level: low / high / ultra (ultra renders up to 4K and adds the most detail) */
  const GQ=(()=>{ try{ return localStorage.getItem('rrGfx')||'high'; }catch(e){ return 'high'; } })(), GHI=GQ!=='low', GULTRA=GQ==='ultra';
  /* ---- math ---- */
  const I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function mul(a,b){ const o=new Float32Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+j]*b[i*4+k]; o[i*4+j]=s; } return o; }
  const mm=(...ms)=>ms.reduce((a,b)=>mul(a,b));
  const T=(x,y,z)=>{ const m=I(); m[12]=x; m[13]=y; m[14]=z; return m; };
  const S=(x,y,z)=>{ const m=I(); m[0]=x; m[5]=y; m[10]=z; return m; };
  const RY=a=>{ const c=Math.cos(a), s=Math.sin(a), m=I(); m[0]=c; m[2]=-s; m[8]=s; m[10]=c; return m; };
  const RX=a=>{ const c=Math.cos(a), s=Math.sin(a), m=I(); m[5]=c; m[6]=s; m[9]=-s; m[10]=c; return m; };
  const RZ=a=>{ const c=Math.cos(a), s=Math.sin(a), m=I(); m[0]=c; m[1]=s; m[4]=-s; m[5]=c; return m; };
  function persp(fy,as,n,f){ const t=1/Math.tan(fy/2), m=new Float32Array(16); m[0]=t/as; m[5]=t; m[10]=(f+n)/(n-f); m[11]=-1; m[14]=2*f*n/(n-f); return m; }
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const nrm=a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function lookAt(e,c,u){
    const z=nrm(sub(e,c)), x=nrm(cross(u,z)), y=cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,e),-dot(y,e),-dot(z,e),1]);
  }
  /* unit box stretched between points a and b */
  function beam(a,b,th,tw){
    const d=sub(b,a), L=Math.hypot(d[0],d[1],d[2])||1, xa=[d[0]/L,d[1]/L,d[2]/L];
    let up=Math.abs(xa[1])>.95?[1,0,0]:[0,1,0];
    const za=nrm(cross(xa,up)), ya=cross(za,xa);
    return new Float32Array([xa[0]*L,xa[1]*L,xa[2]*L,0, ya[0]*th,ya[1]*th,ya[2]*th,0, za[0]*tw,za[1]*tw,za[2]*tw,0, (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1]);
  }
  const tp=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
  const COLC={};
  const rgb=h=>COLC[h]||(COLC[h]=hx(h).map(v=>v/255));

  /* ---- shaders ---- */
  function prog(vs,fs){
    const mk=(t,s)=>{ const sh=gl.createShader(t); gl.shaderSource(sh,s); gl.compileShader(sh); if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p=gl.createProgram(); gl.attachShader(p,mk(gl.VERTEX_SHADER,vs)); gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const o={p,a:{},u:{}};
    const na=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES); for(let i=0;i<na;i++){ const n=gl.getActiveAttrib(p,i).name; o.a[n]=gl.getAttribLocation(p,n); }
    const nu=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<nu;i++){ const n=gl.getActiveUniform(p,i).name; o.u[n]=gl.getUniformLocation(p,n); }
    return o;
  }
  let PC, PT;
  try{
    PC=prog(`attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aCol;attribute float aPh;
uniform mat4 uVP,uM;uniform vec3 uTint;uniform float uTime,uCheer;
varying vec3 vCol;varying vec3 vN;varying vec3 vW;varying float vMat;
void main(){vec3 p=aPos;vMat=0.0;if(aPh>0.0){p.y+=abs(sin(uTime*9.0+aPh))*uCheer*6.0+sin(uTime*1.7+aPh)*0.5;}else if(aPh<0.0){vMat=-aPh;if(vMat>6.5&&vMat<7.5){p.y+=sin(uTime*1.5+p.x*0.05+p.z*0.04)*1.3+sin(uTime*2.3+p.x*0.08)*0.6;}}
vec4 w=uM*vec4(p,1.0);vW=w.xyz;vN=mat3(uM)*aNor;vCol=aCol*2.0*uTint;gl_Position=uVP*w;}`,
`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vCol;varying vec3 vN;varying vec3 vW;varying float vMat;
uniform vec3 uLight,uEye,uFog;uniform float uAlpha,uBright,uFogN,uFogF,uFogMax,uQ,uShOn,uShTx,uShB,uUnit,uPix,uTex,uTime,uStat,uLava;uniform mat4 uLVP;uniform sampler2D uSh;uniform sampler2D uAtl;uniform float uAS;
float unp(vec4 r){return dot(r,vec4(1.0,1.0/255.0,1.0/65025.0,1.0/16581375.0));}
float shadowF(vec3 w,vec3 n){if(uShOn<0.5)return 1.0;vec4 p=uLVP*vec4(w+n*uShB,1.0);vec3 q=p.xyz/p.w*0.5+0.5;float e=min(min(q.x,1.0-q.x),min(q.y,1.0-q.y));if(e<0.0||q.z>1.0)return 1.0;float t=uShTx,z=q.z-0.0006,s=0.0;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 o=vec2(float(i),float(j))*t*1.25;s+=step(z,unp(texture2D(uSh,q.xy+o)));}return mix(1.0,s/9.0,smoothstep(0.0,0.08,e));}
float h3(vec3 p){p=fract(p*0.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
void main(){vec3 n=normalize(vN);float d=max(dot(n,uLight),0.0);float h=0.5+0.5*n.y;vec3 vc=vCol;if(vMat>999.5){float ti=floor(vMat-1000.0+0.5);vec3 an0=abs(n);vec2 q=an0.y>0.5?vW.xz:(an0.x>0.5?vW.zy:vW.xy);q/=uUnit;vec2 f0=fract(q);if(an0.y<0.5)f0.y=1.0-f0.y;vec2 tx0=min(floor(f0*16.0),15.0);vec2 org=vec2(mod(ti,16.0),floor(ti/16.0))*16.0;vec4 t4;if(uAS>0.5){vec2 tp=f0*16.0-0.5;vec2 b0=floor(tp),w=fract(tp);vec4 A=texture2D(uAtl,(org+mod(b0,16.0)+0.5)/256.0),B=texture2D(uAtl,(org+mod(b0+vec2(1,0),16.0)+0.5)/256.0),C=texture2D(uAtl,(org+mod(b0+vec2(0,1),16.0)+0.5)/256.0),D=texture2D(uAtl,(org+mod(b0+vec2(1,1),16.0)+0.5)/256.0);t4=mix(mix(A,B,w.x),mix(C,D,w.x),w.y);}else t4=texture2D(uAtl,(org+tx0+0.5)/256.0);if(t4.a<0.5)discard;vec3 tc=t4.rgb;vec3 av=texture2D(uAtl,vec2(ti+0.5,255.5)/256.0).rgb;float nf=1.0-smoothstep(1500.0,5200.0,length(vW-uEye));vc=vCol*mix(av,tc,nf);}
vec3 V=normalize(uEye-vW);float sh=shadowF(vW,n);float w2=clamp((dot(n,uLight)+0.22)/1.22,0.0,1.0)*sh;vec3 amb=mix(vec3(0.30,0.28,0.27),vec3(0.57,0.585,0.62),h)*(uShOn>0.5?0.92:1.0);vec3 c=vc*(amb+vec3(1.0,0.95,0.86)*(uShOn>0.5?0.64:0.56)*w2);float fr=pow(1.0-max(dot(n,V),0.0),5.0);float sp=(pow(max(dot(n,normalize(uLight+V)),0.0),64.0)*(0.34+0.6*fr)+pow(max(dot(n,normalize(uLight+V)),0.0),12.0)*0.06)*d*sh*((vc.g>vc.r*1.12&&vc.g>vc.b*1.12)?0.22:1.0);float rim=pow(1.0-max(dot(n,V),0.0),3.0)*0.2*(1.0-0.9*abs(n.y));c+=vec3(1.0,0.97,0.9)*sp+vec3(0.6,0.75,1.0)*rim*(0.5+0.5*dot(vc,vec3(0.33)))*mix(0.25,1.0,smoothstep(0.015,0.07,dot(vc,vec3(0.33))));float aoK=1.0-0.26*(1.0-smoothstep(0.0,55.00,vW.y))*(1.0-smoothstep(0.35,0.75,abs(n.y)));c*=aoK;float dist=length(vW-uEye);
if(uQ>0.5&&(uTex<0.5||uTex>1.5)&&vMat>0.5&&abs(n.y)<0.3){vec2 tg=normalize(vec2(-n.z,n.x));vec2 t=vec2(dot(vW.xz,tg),vW.y)/uUnit;if(t.y>3.4){bool cw=vMat>1.5;vec2 cs=cw?vec2(1.6,3.2):vec2(2.6,3.2);vec2 g=t/cs;vec2 id=floor(g);vec2 f=fract(g);float wx=cw?0.05:0.2,wy=cw?0.07:0.24;float fp=dist*uPix/uUnit;float ax=clamp(fp/cs.x,0.002,0.5),ay=clamp(fp/cs.y,0.002,0.5);float win=smoothstep(wx-ax,wx+ax,f.x)*(1.0-smoothstep(1.0-wx-ax,1.0-wx+ax,f.x))*smoothstep(wy-ay,wy+ay,f.y)*(1.0-smoothstep(0.86-ay,0.86+ay,f.y));win=mix(win,(1.0-2.0*wx)*(0.86-wy),smoothstep(0.12,0.35,max(ax,ay)));float r=h3(vec3(id,floor(dot(n.xz,vec2(3.0,7.0))+0.5)+17.0));float fr=pow(1.0-max(dot(n,V),0.0),2.5);vec3 gls=mix(vec3(0.08,0.11,0.16)+vec3(0.03,0.04,0.05)*r,uFog*1.05+0.04,0.18+0.62*fr);gls+=vec3(1.0,0.95,0.85)*pow(max(dot(reflect(-V,n),uLight),0.0),40.0)*0.7*sh;float nt=clamp((0.8-uBright)/0.4,0.0,1.0);vec3 lit=vec3(1.0,0.8,0.5)*(0.75+0.45*r)/max(uBright,0.25);gls=mix(gls,lit,nt*step(0.5,r)*(0.6+0.4*f.y));if(r<0.15&&nt<0.5)gls*=0.75;c=mix(c*(1.0-0.14*(1.0-smoothstep(0.05-ay,0.05+ay,f.y))*(1.0-smoothstep(0.12,0.35,ay))),gls,win);}}
if(uQ>0.5&&vMat<999.5){float fade=1.0-smoothstep(1500.0,9000.0,dist);float fpx=dist*uPix;float nz=vn(vW*0.012)*0.6+mix(vn(vW*0.05),0.5,smoothstep(4.0,14.0,fpx))*0.3+mix(vn(vW*0.21),0.5,smoothstep(1.0,4.0,fpx))*0.1;float lum=dot(vc,vec3(0.33));c*=1.0+(nz-0.5)*0.13*fade*(lum<1.05?1.0:0.0);float sky=max(n.y,0.0);c+=vc*vec3(0.05,0.07,0.1)*sky*0.6;c+=vec3(1.0,0.96,0.88)*pow(max(dot(n,normalize(uLight+V)),0.0),120.0)*0.25*d*((vc.g>vc.r*1.12&&vc.g>vc.b*1.12)?0.1:1.0);}
if(uTex>0.5&&uTex<1.5&&vMat<999.5){vec3 an=abs(n);vec2 uv=an.y>0.5?vW.xz:(an.x>0.5?vW.zy:vW.xy);uv/=uUnit;vec2 fb=fract(uv);float tf=1.0-smoothstep(1000.0,3800.0,dist);float m=vMat;float fid=floor(dot(n,vec3(1.0,5.0,9.0))+0.5);
vec2 cl=floor(fb*4.0);float gr=h3(vec3(floor(uv)+(cl+0.5)*0.25,fid));float tex=0.87+0.22*gr;
if(m>1.5&&m<2.5){float st=h3(vec3(floor(uv.x*4.0),fid,1.0));tex=0.78+0.36*st;float gv=abs(fract(uv.x*4.0)-0.5);tex*=0.85+0.15*smoothstep(0.08,0.24,gv);}
else if(m>2.5&&m<3.5){vec2 g=uv*2.0;vec2 id=floor(g);vec2 f=fract(g);float jg=h3(vec3(id,1.0));vec2 ct=vec2(0.5)+(vec2(h3(vec3(id,2.0)),h3(vec3(id,3.0)))-0.5)*0.42;float d2=length(f-ct);tex=(0.76+0.32*jg)*(0.66+0.34*smoothstep(0.54,0.28,d2));}
else if(m>3.5&&m<4.5){float co=floor(uv.y*3.0);float bx=fract(uv.x*2.0+co*0.5);float by=fract(uv.y*3.0);float mo=step(0.07,bx)*step(0.12,by)*(1.0-step(0.93,bx));float rh=h3(vec3(floor(uv.x*2.0+co*0.5),co,5.0));tex=mix(0.52,0.82+0.3*rh,mo);}
else if(m>4.5&&m<5.5){float lf=h3(vec3(floor(uv*6.0),fid));tex=0.55+0.62*lf;if(lf<0.13)tex*=0.42;}
else if(m>5.5&&m<6.5){float bl=h3(vec3(floor(uv*5.0),11.0));tex=0.8+0.32*bl;tex+=0.1*step(0.72,h3(vec3(floor(uv*5.0+2.3),12.0)));}
c*=mix(1.0,tex,tf);
float edge=min(min(fb.x,1.0-fb.x),min(fb.y,1.0-fb.y));float bev=smoothstep(0.0,0.05,edge);c*=mix(1.0,0.55+0.45*bev,tf);
if(m>6.5&&m<7.5){float wv=vn(vec3(uv*3.0,uTime*0.4));c=mix(c,c*vec3(0.82,0.96,1.26),0.45);c*=0.82+0.46*wv;c+=vec3(0.35,0.55,0.82)*pow(max(dot(n,normalize(uLight+V)),0.0),30.0)*0.6;}}
if(uTex>1.5&&uStat>0.5){float cd=length(vW-uEye);float ct=1.0-smoothstep(2600.0,9500.0,cd);if(ct>0.01){vec3 k=vCol;float mx=max(k.r,max(k.g,k.b)),mn=min(k.r,min(k.g,k.b)),sa=mx-mn;float md=1.0;vec3 ad=vec3(0.0);if(n.y>0.7){vec2 g=vW.xz/uUnit;if(k.g>k.r*1.12&&k.g>k.b*1.12){md=0.9+0.13*vn(vec3(g*1.3,2.0))+0.08*vn(vec3(g*5.0,7.0));}else if(mx<0.34&&sa<0.1){md=0.93+0.07*vn(vec3(g*9.0,5.0))+0.05*vn(vec3(g*31.0,9.0));md*=0.93+0.12*vn(vec3(g*0.6,3.0));vec3 Vr=normalize(uEye-vW);float frr=pow(1.0-max(Vr.y,0.0),6.0);ad=(uFog*0.7+vec3(0.02)-c)*frr*0.14+vec3(1.0,0.9,0.75)*pow(max(dot(reflect(-Vr,vec3(0.0,1.0,0.0)),uLight),0.0),80.0)*0.18*(0.6+0.4*vn(vec3(g*4.0,1.0)));}else if(sa<0.16){vec2 t=fract(g/1.6);float ln=min(min(t.x,1.0-t.x),min(t.y,1.0-t.y));md=(0.8+0.2*smoothstep(0.0,0.018,ln))*(0.93+0.13*h3(vec3(floor(g/1.6),7.0)));}}else if(abs(n.y)<0.3&&vMat<0.5){vec2 tg=normalize(vec2(-n.z,n.x));vec2 uv=vec2(dot(vW.xz,tg),vW.y)/uUnit;if(k.b>k.r*1.18&&k.b>0.3){float fr=pow(1.0-max(dot(n,normalize(uEye-vW)),0.0),2.0);ad=(uFog*1.05+0.05-c)*(0.22+0.4*fr);float sh2=sin((uv.x+uv.y*1.7)*1.3);ad+=vec3(0.08)*smoothstep(0.92,1.0,sh2);}else if(sa>0.12&&k.r>k.b*1.15&&k.r>k.g*1.2){float row=floor(uv.y/0.32);float bx=fract(uv.x/0.75+row*0.5),by=fract(uv.y/0.32);float mo=step(0.05,bx)*step(0.13,by);md=mix(0.7,0.88+0.24*h3(vec3(floor(uv.x/0.75+row*0.5),row,3.0)),mo);}else{vec2 t=fract(uv/vec2(2.6,3.2));float ln=min(min(t.x,1.0-t.x),min(t.y,1.0-t.y));md=(0.86+0.14*smoothstep(0.0,0.012,ln))*(0.9+0.14*vn(vec3(uv.x*0.7,uv.y*0.25,1.0)));}}c=mix(c,c*md+ad,ct);}}
c*=uBright;if(uLava>0.5&&n.y>0.8&&vCol.r>0.6&&vCol.g<0.6&&vCol.b<0.2){vec2 lq=vW.xz/uUnit;float lv=vn(vec3(lq*0.28,uTime*0.22))*0.6+vn(vec3(lq*1.1+vec2(uTime*0.15,0.0),uTime*0.5))*0.4;float cr=smoothstep(0.42,0.78,lv);c=mix(vec3(0.42,0.05,0.02),mix(vec3(1.0,0.38,0.05),vec3(1.0,0.86,0.35),smoothstep(0.7,0.95,lv)),cr)*1.15;}float f=clamp((dist-uFogN)/uFogF,0.0,uFogMax);vec3 fc=uFog+vec3(0.06,0.04,0.0)*pow(max(dot(normalize(vW-uEye),uLight),0.0),6.0);c=mix(c,fc,f);
if(uQ>0.5){c=mix(c,aces(c*1.05),0.55);}
gl_FragColor=vec4(c,uAlpha);}`);
    PT=prog(`attribute vec3 aPos;attribute vec2 aUV;uniform mat4 uVP,uM;varying vec2 vUV;
void main(){vUV=aUV;gl_Position=uVP*uM*vec4(aPos,1.0);}`,
`precision mediump float;varying vec2 vUV;uniform sampler2D uTex;uniform vec4 uUVR;uniform vec3 uTint;uniform float uAlpha;
void main(){vec4 t=texture2D(uTex,vUV*uUVR.zw+uUVR.xy);if(t.a<0.04)discard;gl_FragColor=vec4(t.rgb*uTint,t.a*uAlpha);}`);
  }catch(e){ console.warn('3D disabled',e); return {ok:false}; }

  /* ---- geometry ---- */
  function primBox(){
    const p=[],n=[];
    for(const f of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
      const u=Math.abs(f[1])>0?[1,0,0]:[0,1,0], v=cross(f,u);
      const c=(a,b)=>[f[0]*.5+u[0]*a*.5+v[0]*b*.5,f[1]*.5+u[1]*a*.5+v[1]*b*.5,f[2]*.5+u[2]*a*.5+v[2]*b*.5];
      for(const q of [c(-1,-1),c(1,-1),c(1,1),c(-1,-1),c(1,1),c(-1,1)]){ p.push(...q); n.push(...f); }
    }
    return {p,n};
  }
  function primCyl(seg,rt){
    rt=rt===undefined?1:rt;
    const p=[],n=[];
    for(let i=0;i<seg;i++){
      const a0=i/seg*Math.PI*2, a1=(i+1)/seg*Math.PI*2, c0=Math.cos(a0), s0=Math.sin(a0), c1=Math.cos(a1), s1=Math.sin(a1);
      const A=[c0,-.5,s0],B=[c1,-.5,s1],C=[c1*rt,.5,s1*rt],D=[c0*rt,.5,s0*rt];
      for(const q of [A,B,C,A,C,D]){ p.push(...q); const r=Math.hypot(q[0],q[2])||1; n.push(q[0]/r,0,q[2]/r); }
      for(const q of [[0,.5,0],D,C]){ p.push(...q); n.push(0,1,0); }
      for(const q of [[0,-.5,0],B,A]){ p.push(...q); n.push(0,-1,0); }
    }
    return {p,n};
  }
  function primSphere(la,lo){
    const p=[],n=[], P=(i,j)=>{ const t=i/la*Math.PI, f=j/lo*Math.PI*2; return [Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f)]; };
    for(let i=0;i<la;i++) for(let j=0;j<lo;j++){ const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),d=P(i,j+1); for(const q of [a,b,c,a,c,d]){ p.push(...q); n.push(...q); } }
    return {p,n};
  }
  class Geo{
    constructor(){ this.p=[]; this.n=[]; this.c=[]; this.ph=[]; }
    add(pr,m,col,ph=0){
      /* hot path when building a world: same maths as before, without making little arrays for every vertex */
      const c=typeof col==='string'?rgb(col):col, P=pr.p, Q=pr.n, op=this.p, on=this.n, oc=this.c, oh=this.ph, c0=c[0], c1=c[1], c2=c[2];
      const m0=m[0],m1=m[1],m2=m[2],m4=m[4],m5=m[5],m6=m[6],m8=m[8],m9=m[9],m10=m[10],m12=m[12],m13=m[13],m14=m[14];
      for(let i=0;i<P.length;i+=3){
        const x=P[i], y=P[i+1], z=P[i+2], a=Q[i], b=Q[i+1], d=Q[i+2];
        op.push(m0*x+m4*y+m8*z+m12, m1*x+m5*y+m9*z+m13, m2*x+m6*y+m10*z+m14);
        const nx=m0*a+m4*b+m8*d, ny=m1*a+m5*b+m9*d, nz=m2*a+m6*b+m10*d, l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
        on.push(nx/l,ny/l,nz/l); oc.push(c0,c1,c2); oh.push(ph);
      }
    }
    /* a quad with its own colour at each corner (smooth shading); flip picks the other diagonal */
    quadc(a,b,c,d,ca,cb,cc,cd,ph=0,flip){ const nn=nrm(cross(sub(b,a),sub(c,a))), V=flip?[b,cb,c,cc,d,cd,b,cb,d,cd,a,ca]:[a,ca,b,cb,c,cc,a,ca,c,cc,d,cd]; for(let i=0;i<12;i+=2){ const q=V[i], k=V[i+1]; this.p.push(q[0],q[1],q[2]); this.n.push(nn[0],nn[1],nn[2]); this.c.push(k[0],k[1],k[2]); this.ph.push(ph); } }
    quad(a,b,c,d,col,ph=0){
      const k=typeof col==='string'?rgb(col):col, nn=nrm(cross(sub(b,a),sub(c,a)));
      for(const q of [a,b,c,a,c,d]){ this.p.push(...q); this.n.push(...nn); this.c.push(...k); this.ph.push(ph); }
    }
  }
  function upload(g){
    /* positions and phases stay as floats; normals and colours are packed into bytes (about 45% less GPU memory, same look).
       Colours are stored halved so values up to 2 (bright glows) still fit; the shader doubles them back. */
    const mk=(a)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW); return b; };
    const N=new Int8Array(g.n.length), C=new Uint8Array(g.c.length);
    for(let i=0;i<g.n.length;i++){ const v=g.n[i]; N[i]=v>=1?127:v<=-1?-127:Math.round(v*127); }
    for(let i=0;i<g.c.length;i++){ const v=g.c[i]*127.5; C[i]=v>=255?255:v<=0?0:Math.round(v); }
    return {pos:mk(new Float32Array(g.p)),nor:mk(N),col:mk(C),ph:mk(new Float32Array(g.ph)),n:g.p.length/3};
  }
  function freeMesh(m){ if(!m) return; for(const k of ['pos','nor','col','ph']) gl.deleteBuffer(m[k]); }
  const unit=pr=>{ const g=new Geo(); g.add(pr,I(),[1,1,1]); return upload(g); };
  const UB=unit(primBox()), UC=unit(primCyl(28)), US=unit(primSphere(16,24)), UCT=unit(primCyl(24,.6));
  /* textured quad meshes */
  function texMesh(pos,uv){
    const b1=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b1); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pos),gl.STATIC_DRAW);
    const b2=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b2); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);
    return {pos:b1,uv:b2,n:pos.length/3};
  }
  const QYZ=texMesh([0,-.5,-.5, 0,-.5,.5, 0,.5,.5, 0,-.5,-.5, 0,.5,.5, 0,.5,-.5],[1,1, 0,1, 0,0, 1,1, 0,0, 1,0]);
  const QXZ=texMesh([-.5,0,-.5, .5,0,-.5, .5,0,.5, -.5,0,-.5, .5,0,.5, -.5,0,.5],[0,0, 1,0, 1,1, 0,0, 1,1, 0,1]);
  function mkTex(canvas,mip){
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    if(mip){ gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  }
  /* number atlas */
  const nc=document.createElement('canvas'); nc.width=nc.height=1024;
  { const c=nc.getContext('2d'); c.textAlign='center'; c.textBaseline='middle'; c.font='900 74px "Arial Black",Impact,sans-serif'; c.lineJoin='round';
    for(let i=0;i<100;i++){ const x=(i%10)*102.4+51.2, y=Math.floor(i/10)*102.4+54; c.lineWidth=10; c.strokeStyle='rgba(0,0,0,.55)'; c.strokeText(String(i),x,y); c.fillStyle='#fff'; c.fillText(String(i),x,y); } }
  const numTex=mkTex(nc,true);
  const ccv=document.createElement('canvas'); ccv.width=256; ccv.height=128;
  { const c=ccv.getContext('2d'); c.textAlign='center'; c.textBaseline='middle'; c.font='900 104px "Arial Black",Impact,sans-serif'; c.lineJoin='round';
    [['C',64],['A',192]].forEach(([l,x])=>{ c.lineWidth=12; c.strokeStyle='rgba(0,0,0,.55)'; c.strokeText(l,x,68); c.fillStyle='#fff'; c.fillText(l,x,68); }); }
  const capTex=mkTex(ccv,true);
  const sc=document.createElement('canvas'); sc.width=sc.height=64;
  { const c=sc.getContext('2d'), g=c.createRadialGradient(32,32,2,32,32,32); g.addColorStop(0,'rgba(10,20,40,.55)'); g.addColorStop(1,'rgba(10,20,40,0)'); c.fillStyle=g; c.fillRect(0,0,64,64); }
  const shTex=mkTex(sc,false);

  /* ---- draw helpers ---- */
  let VFX=0, VFZ=1, LAVA=0, VP=I(), eye=[0,400,800], sky=[.04,.06,.12], bright=1, fogN=1500, fogF=2600;
  function bindC(m){
    gl.bindBuffer(gl.ARRAY_BUFFER,m.pos); gl.vertexAttribPointer(PC.a.aPos,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.nor); gl.vertexAttribPointer(PC.a.aNor,3,gl.BYTE,true,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.col); gl.vertexAttribPointer(PC.a.aCol,3,gl.UNSIGNED_BYTE,true,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,m.ph); gl.vertexAttribPointer(PC.a.aPh,1,gl.FLOAT,false,0,0);
  }
  let curMesh=null;
  let DYN=[], DYN2=[]; function part(mesh,m,col,ns){ if(!ns&&SHON&&DYN.length<2500&&m[13]<6000&&m[13]>-500) DYN.push(mesh,m); if(curMesh!==mesh){ bindC(mesh); curMesh=mesh; } gl.uniformMatrix4fv(PC.u.uM,false,m); gl.uniform3fv(PC.u.uTint,typeof col==='string'?rgb(col):col); gl.drawArrays(gl.TRIANGLES,0,mesh.n); }
  let cheer=0;
  function useC(){
    gl.useProgram(PC.p); curMesh=null;
    for(const k of ['aPos','aNor','aCol','aPh']) gl.enableVertexAttribArray(PC.a[k]);
    gl.uniformMatrix4fv(PC.u.uVP,false,VP); gl.uniform3fv(PC.u.uLight,LIGHT); shUniforms(); gl.uniform3fv(PC.u.uEye,eye);
    gl.uniform3fv(PC.u.uFog,sky); gl.uniform1f(PC.u.uBright,bright); if(PC.u.uLava) gl.uniform1f(PC.u.uLava,LAVA); if(PC.u.uQ) gl.uniform1f(PC.u.uQ,GHI&&AQ<3?1:0); gl.uniform1f(PC.u.uFogN,fogN); gl.uniform1f(PC.u.uFogF,fogF); gl.uniform1f(PC.u.uFogMax,fogMax); gl.uniform1f(PC.u.uAlpha,1); gl.uniform1f(PC.u.uTime,time); gl.uniform1f(PC.u.uCheer,cheer); if(PC.u.uTex) gl.uniform1f(PC.u.uTex,TEX); if(PC.u.uAtl){ gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,ATLAS||whiteTex()); gl.uniform1i(PC.u.uAtl,2); gl.activeTexture(gl.TEXTURE0); } if(PC.u.uAS) gl.uniform1f(PC.u.uAS,ATLS?1:0);
  }
  function useT(){
    for(const k of ['aPos','aNor','aCol','aPh']) if(PC.a[k]!==undefined) gl.disableVertexAttribArray(PC.a[k]);
    gl.useProgram(PT.p); curMesh=null;
    gl.enableVertexAttribArray(PT.a.aPos); gl.enableVertexAttribArray(PT.a.aUV);
    gl.uniformMatrix4fv(PT.u.uVP,false,VP); gl.uniform1i(PT.u.uTex,0); gl.activeTexture(gl.TEXTURE0);
  }
  function tquad(mesh,tex,m,uvr,tint,alpha){
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.pos); gl.vertexAttribPointer(PT.a.aPos,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.uv); gl.vertexAttribPointer(PT.a.aUV,2,gl.FLOAT,false,0,0);
    gl.uniformMatrix4fv(PT.u.uM,false,m); gl.uniform4fv(PT.u.uUVR,uvr); gl.uniform3fv(PT.u.uTint,tint); gl.uniform1f(PT.u.uAlpha,alpha);
    gl.drawArrays(gl.TRIANGLES,0,mesh.n);
  }
  const decals=[], shadows=[];
  const numUV=n=>{ n=Math.max(0,Math.min(99,Math.round(n))); return [(n%10)/10,Math.floor(n/10)/10,.1,.1]; };

  /* ---- ground and static scenery ---- */
  let ground=null, groundTex=null, world=null, crowdM=null, chunks=[], fogMax=.55, cullD=0;
  function setGround(canvas,x0,z0,x1,z1,mip){ LASTG=[canvas,x0,z0,x1,z1,mip]; if(window.R3X_WANT&&!window.R3X_FAIL) return;
    if(groundTex) gl.deleteTexture(groundTex);
    groundTex=mkTex(canvas,!!mip);
    ground=texMesh([x0,0,z0, x1,0,z0, x1,0,z1, x0,0,z0, x1,0,z1, x0,0,z1],[0,0, 1,0, 1,1, 0,0, 1,1, 0,1]);
  }
  /* opt.chunk: split the scenery into square tiles of that size so tiles far beyond the fog can be skipped (big pieces stay in one always-drawn mesh) */
  let LASTS=null, LASTG=null; function setStatic(build,opt){ LASTS=[build,opt]; if(window.R3X_WANT&&!window.R3X_FAIL) return; const c=new Geo(); let g=new Geo(); const CH=opt&&opt.chunk, tiles=new Map();
    if(CH){ const glob=g; g={ add(pr,m,col,ph){ const sx=Math.hypot(m[0],m[1],m[2]), sz=Math.hypot(m[8],m[9],m[10]); if(Math.max(sx,sz)>CH*.5){ glob.add(pr,m,col,ph); return; } const k=Math.floor(m[12]/CH)+','+Math.floor(m[14]/CH); let t=tiles.get(k); if(!t){ t=new Geo(); t.cx=(Math.floor(m[12]/CH)+.5)*CH; t.cz=(Math.floor(m[14]/CH)+.5)*CH; tiles.set(k,t); } t.add(pr,m,col,ph); },
      quad(a,b,c2,d,col,ph){ glob.quad(a,b,c2,d,col,ph); }, glob }; }
    build(g,c,{primBox,primCyl,primSphere,T,S,RX,RY,RZ,mm,I}); freeMesh(world); freeMesh(crowdM); for(const t of chunks) freeMesh(t.mesh); chunks=[];
    const G=CH?g.glob:g; world=G.p.length?upload(G):null; crowdM=c.p.length?upload(c):null;
    for(const t of tiles.values()) if(t.p.length) chunks.push({mesh:upload(t),cx:t.cx,cz:t.cz,r:CH*.75}); }
  /* keyed scenery tiles a game can rebuild one at a time (voxel worlds): drawn, culled and shadowed like setStatic chunks */
  function dropChunk(key){ const i=chunks.findIndex(t=>t.key===key); if(i>=0){ freeMesh(chunks[i].mesh); chunks.splice(i,1); } }
  function setChunk(key,build,cx,cz,r){ const g=new Geo(); build(g); dropChunk(key); if(g.p.length) chunks.push({key,mesh:upload(g),cx,cz,r}); curMesh=null; }
  /* a 256×256 pixel-art atlas (16×15 tiles of 16 px, average colours on the last row), sampled without blurring */
  let ATLS=false; function smoothAtlas(on){ ATLS=!!on; }
  function setAtlas(cv){ if(ATLAS) gl.deleteTexture(ATLAS); ATLAS=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,ATLAS); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv); for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v); curMesh=null; }
  function clearChunks(){ for(const t of chunks) freeMesh(t.mesh); chunks=[]; curMesh=null; }
  /* crowd: seats in tiers with fans that bob when the crowd cheers */
  const FANS=['#e2e8f0','#f87171','#60a5fa','#fbbf24','#34d399','#f472b6','#a78bfa','#94a3b8','#1f2937','#f97316'];
  function crowdRow(g,c,a,b,y,depth,rows,seat){
    const d=sub(b,a), L=Math.hypot(d[0],d[2]), n=Math.max(1,Math.floor(L/seat)), ux=d[0]/L, uz=d[2]/L, px=uz, pz=-ux;
    const FT=primCyl(9,.7), FH=primSphere(6,9), FSK=['#e0b48f','#c68e63','#8d5a3b','#f1c7a1','#a9724d','#6b4226'];
    for(let r=0;r<rows;r++){
      const yy=y+r*seat*.75, off=r*seat*.9;
      g.add(primBox(),mm(T((a[0]+b[0])/2+px*(off+depth/2),yy-seat*.4,(a[2]+b[2])/2+pz*(off+depth/2)),RY(-Math.atan2(uz,ux)),S(L,seat*.8,seat*.9)),r%2?'#1e293b':'#273449');
      for(let i=0;i<n;i++){ if(Math.random()<.12) continue; const t=(i+.5)/n, x=a[0]+d[0]*t+px*(off+seat*.3), z=a[2]+d[2]*t+pz*(off+seat*.3);
        const ph=1+Math.random()*30; c.add(FT,mm(T(x,yy+seat*.13,z),S(seat*.24,seat*.52,seat*.2)),FANS[Math.floor(Math.random()*FANS.length)],ph); c.add(FH,mm(T(x,yy+seat*.53,z),S(seat*.15,seat*.17,seat*.15)),FSK[Math.floor(Math.random()*FSK.length)],ph); }
    }
  }

  /* ---- athlete model (built like the hockey players) ---- */
  const SKIN=['#e0b48f','#c68e63','#8d5a3b','#f1c7a1','#a9724d'];
  function athlete(o){
    const t=o.team, base=mm(T(o.x,0,o.z),RY(-o.ang)), k=Math.min(1,o.run||0);
    o.ph=(o.ph||0)+(o.dt||1/60)*(3+9*k);
    const crouch=o.crouch||0, hip=(o.fb?24:25)-crouch*8-(o.down?18:0), skin=SKIN[(o.num||0)%SKIN.length];
    const mz=Math.min(1.7,o.buff||1), bch=1+(mz-1)*0.2, bsh=1+(mz-1)*0.6, barm=1+(mz-1)*0.8, bleg=1+(mz-1)*0.35; /* muscular: big shoulders & arms, moderate chest, lean waist */
    const pants=t.pants||'#e5e7eb', socks=t.dark||t.jersey;
    if(o.down){ /* player on the ground after a dive or tackle */
      const b2=mm(base,T(0,4,0),RZ(-Math.PI/2.2));
      part(UB,mm(b2,T(0,8,0),S(7,15,12)),t.jersey); part(UB,mm(b2,T(0,-6,0),S(6,14,9)),pants);
      part(US,mm(b2,T(0,19,0),S(4,4,4)),o.fb?t.helmet:skin); return;
    }
    for(const s of [-1,1]){
      const sw=Math.sin(o.ph+(s>0?0:Math.PI))*.75*k, spread=crouch*.35;
      const leg=mm(base,T(0,hip,s*3.3),RX(-s*spread),RZ(sw));
      part(UB,mm(leg,T(0,-6,0),S(4.8*bleg,12,4.8*bleg)),pants);
      part(UB,mm(leg,T(0,-16.5,0),S(4.1*bleg,10,4.1*bleg)),socks);
      part(UB,mm(leg,T(1.6,-hip+1.6+(o.down?0:0),0),RZ(-sw*.3),S(7.5,3,4.6)),'#111827');
    }
    const lean=(o.fb?.12:.06)+.28*k+crouch*.45;
    const tor=mm(base,T(0,hip,0),RZ(-lean));
    part(UB,mm(tor,T(0,8,0),S(7*bch,15,12*bch)),t.jersey);
    part(UB,mm(tor,T(0,1.5,0),S(7.4*bch,2,12.4*bch)),t.trim);
    part(UB,mm(tor,T(0,15.5,0),S((o.fb?9:7.6)*bsh,o.fb?5:3.6,(o.fb?18:14)*bsh)),t.jersey);
    part(US,mm(tor,T(.6,20,0),S(2.2,2.2,2.2)),skin);
    part(US,mm(tor,T(.8,23,0),S(3.4,3.9,3.3)),skin);
    if(o.fb){ part(US,mm(tor,T(.4,23.6,0),S(4.4,4.5,4.3)),t.helmet); part(UB,mm(tor,T(4.3,22,0),S(.9,3.4,4.8)),'#d1d5db'); part(UB,mm(tor,T(.4,24.2,0),S(8.6,.8,1)),t.trim); }
    else if(o.helm){ part(US,mm(tor,T(.4,24,0),S(3.9,3.6,3.8)),t.dark); part(UB,mm(tor,T(3.6,23,0),S(3,.6,4.6)),t.dark); }
    else { part(US,mm(tor,T(.4,24.6,0),S(3.6,2.4,3.5)),t.dark); part(UB,mm(tor,T(3.5,24,0),S(3.2,.5,4)),t.dark); }
    decals.push({m:mm(tor,T(-3.55,9.5,0),RY(Math.PI),S(1,7.5,7.5)),n:o.num,c:t.trim});
    decals.push({m:mm(tor,T(3.55,10.5,0),S(1,4.5,4.5)),n:o.num,c:t.trim});
    /* arms */
    const sh=15, L=p=>tp(mm(tor),p);
    let ha, hb; const pose=o.pose||'run', ph=o.ph;
    if(pose==='bat'){ const s=o.swing||0, a=-2.2+s*3.6; ha=[2+s*5,12-s*2,-4+s*5]; hb=[2.5+s*5,12.5-s*2,-2+s*5]; o._bat=a; }
    else if(pose==='pitch'){ const p=o.arm||0; ha=[7,12,-6]; hb=[lerp(-9,12,p),lerp(24,9,p),7]; }
    else if(pose==='ready'){ ha=[8,5,-4]; hb=[8,5,4]; }
    else if(pose==='carry'){ ha=[4,10,-6]; hb=[5,9,5]; }
    else if(pose==='throw'){ const p=o.arm||0; ha=[8,13,-6]; hb=[lerp(-8,10,p),lerp(22,10,p),7]; }
    else if(pose==='block'){ ha=[11,13,-5]; hb=[11,13,5]; }
    else if(pose==='cheer'){ const j=Math.abs(Math.sin(ph*1.5))*3; ha=[2,30+j,-7]; hb=[2,30+j,7]; }
    else { const a=Math.sin(ph)*6*k; ha=[a+1.5,7,-8.5]; hb=[-a+1.5,7,8.5]; }
    const sl=L([0,sh,-6.5]), sr=L([0,sh,6.5]), A=L(ha), B=L(hb);
    part(UB,beam(sl,A,2.8*barm,2.8*barm),t.jersey); part(UB,beam(sr,B,2.8*barm,2.8*barm),t.jersey);
    part(US,mm(T(...A),S(1.6,1.6,1.6)),skin); part(US,mm(T(...B),S(1.6,1.6,1.6)),skin);
    if(o.glove) part(UB,mm(T(...A),S(3.2,3.6,2.4)),'#8b5a2b');
    if(pose==='bat'){ const a=o._bat, dir=[Math.cos(a)*.35,Math.sin(a)+.25,Math.sin(a)*-.9+.2], d=nrm(dir), top=[B[0]+d[0]*26,B[1]+d[1]*26,B[2]+d[2]*26];
      const m=mm(base,RZ(0)); const bb=tp(m,[0,0,0]); void bb;
      part(UB,beam(B,top,1.5,1.5),'#c8955a'); }
    if(pose==='carry'&&o.fb){ part(US,mm(T(...B),S(3.4,2.1,2.1)),'#7b3f13'); }
    shadows.push([o.x,o.z,o.fb?30:26]);
  }



  /* ---- sun shadows and a sky dome (graphics High / Ultra, for games that ask for them) ---- */
  let PIX=.002, LIGHT=nrm([.35,.85,.4]), SHON=false, SHM=null, SHTX=2048, SHB=0, UNIT=100, TEX=0, ATLAS=null, PS=null, SKYP=null, SKYQ=null, WHITE=null;
  function ortho(l,r,b,t,n,f){ const m=new Float32Array(16); m[0]=2/(r-l); m[5]=2/(t-b); m[10]=-2/(f-n); m[12]=-(r+l)/(r-l); m[13]=-(t+b)/(t-b); m[14]=-(f+n)/(f-n); m[15]=1; return m; }
  function shMake(){ if(PS!==null) return PS; PS=false; if(!GHI) return PS;
    try{ const pr=prog('attribute vec3 aPos;attribute float aPh;uniform mat4 uLVP,uM;varying vec3 vW;varying float vM;void main(){vec4 w=uM*vec4(aPos,1.0);vW=w.xyz;vM=-aPh;gl_Position=uLVP*w;}',
      '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec3 vW;varying float vM;uniform sampler2D uAtl;uniform float uUnit;void main(){if(vM>999.5){float ti=floor(vM-1000.0+0.5);vec2 f0=fract(vW.zy/uUnit);f0.y=1.0-f0.y;vec2 tx0=min(floor(f0*16.0),15.0);vec2 org=vec2(mod(ti,16.0),floor(ti/16.0))*16.0;if(texture2D(uAtl,(org+tx0+0.5)/256.0).a<0.5)discard;}vec4 e=fract(gl_FragCoord.z*vec4(1.0,255.0,65025.0,16581375.0));e-=e.yzww*vec4(1.0/255.0,1.0/255.0,1.0/255.0,0.0);gl_FragColor=e;}');
      const mx=gl.getParameter(gl.MAX_TEXTURE_SIZE); SHTX=Math.min(GULTRA?4096:2048,mx);
      const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SHTX,SHTX,0,gl.RGBA,gl.UNSIGNED_BYTE,null); for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
      const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); const rb=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rb); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_STENCIL,SHTX,SHTX); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,rb);
      const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER,null); if(!ok) return PS; PS={pr,tex,fb}; }catch(e){ console.warn('shadows off',e); PS=false; }
    return PS; }
  function whiteTex(){ if(WHITE) return WHITE; WHITE=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,WHITE); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])); return WHITE; }
  function shUniforms(){ const u=PC.u; if(!u.uSh) return; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,SHON&&PS?PS.tex:whiteTex()); gl.uniform1i(u.uSh,1); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.uShOn,SHON?1:0); gl.uniform1f(u.uShTx,1/SHTX); gl.uniform1f(u.uShB,SHB); gl.uniform1f(u.uUnit,UNIT); if(u.uPix) gl.uniform1f(u.uPix,PIX); if(SHM) gl.uniformMatrix4fv(u.uLVP,false,SHM); }
  function shadowPass(cam){ SHON=false; const o=cam.shadow; if(!o||!GHI||AQ>=3) return; const P=shMake(); if(!P) return; const R=o.r||20000, L=LIGHT; if(L[1]<.12) return;
    const f=nrm([cam.center[0]-cam.eye[0],0,cam.center[2]-cam.eye[2]]), ts=2*R/SHTX; const C=[cam.center[0]+f[0]*R*.45,0,cam.center[2]+f[2]*R*.45];
    const LQ=[Math.round(L[0]*400)/400,Math.round(L[1]*400)/400,Math.round(L[2]*400)/400], V0=lookAt([LQ[0]*200000,LQ[1]*200000,LQ[2]*200000],[0,0,0],Math.abs(L[1])>.98?[0,0,1]:[0,1,0]);
    const cx=V0[0]*C[0]+V0[4]*C[1]+V0[8]*C[2]+V0[12], cy=V0[1]*C[0]+V0[5]*C[1]+V0[9]*C[2]+V0[13], cz=V0[2]*C[0]+V0[6]*C[1]+V0[10]*C[2]+V0[14], sx=Math.round(cx/ts)*ts, sy=Math.round(cy/ts)*ts, DZ=Math.max(R*3,60000);
    SHM=mul(ortho(sx-R,sx+R,sy-R,sy+R,-cz-DZ,-cz+DZ),V0); SHB=ts*1.5;
    gl.bindFramebuffer(gl.FRAMEBUFFER,P.fb); gl.viewport(0,0,SHTX,SHTX); gl.clearColor(1,1,1,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P.pr.p); gl.uniformMatrix4fv(P.pr.u.uLVP,false,SHM); gl.uniformMatrix4fv(P.pr.u.uM,false,I()); const a=P.pr.a.aPos; gl.enableVertexAttribArray(a); const ap=P.pr.a.aPh; if(ap!==undefined&&ap>=0) gl.enableVertexAttribArray(ap); if(P.pr.u.uAtl){ gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,ATLAS||whiteTex()); gl.uniform1i(P.pr.u.uAtl,2); gl.activeTexture(gl.TEXTURE0); } if(P.pr.u.uUnit) gl.uniform1f(P.pr.u.uUnit,UNIT);
    const dm=m=>{ gl.bindBuffer(gl.ARRAY_BUFFER,m.pos); gl.vertexAttribPointer(a,3,gl.FLOAT,false,0,0); if(ap!==undefined&&ap>=0&&m.ph){ gl.bindBuffer(gl.ARRAY_BUFFER,m.ph); gl.vertexAttribPointer(ap,1,gl.FLOAT,false,0,0); } gl.drawArrays(gl.TRIANGLES,0,m.n); };
    if(world) dm(world); for(const t of chunks){ if(Math.hypot(t.cx-C[0],t.cz-C[2])>R*1.5+t.r) continue; dm(t.mesh); }
    /* cars, people and anything else drawn last frame cast shadows too */ for(let i=0;i<DYN2.length;i+=2){ const m=DYN2[i+1]; if(Math.abs(m[12]-C[0])>R||Math.abs(m[14]-C[2])>R) continue; gl.uniformMatrix4fv(P.pr.u.uM,false,m); dm(DYN2[i]); } gl.uniformMatrix4fv(P.pr.u.uM,false,I());
    gl.disableVertexAttribArray(a); if(ap!==undefined&&ap>=0) gl.disableVertexAttribArray(ap); gl.bindFramebuffer(gl.FRAMEBUFFER,null); curMesh=null; SHON=true; }
  function skyDraw(){ try{ if(!SKYP){ SKYP=prog('attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,0.0,1.0);}',
      'precision mediump float;varying vec2 vP;uniform mat4 uIVP;uniform vec3 uSky,uL;uniform float uT;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float v=0.0,a=0.5;for(int k=0;k<5;k++){v+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return v;}void main(){vec4 a=uIVP*vec4(vP,-1.0,1.0),b=uIVP*vec4(vP,1.0,1.0);vec3 dir=normalize(b.xyz/b.w-a.xyz/a.w);float up=clamp(dir.y,0.0,1.0);'+
      'vec3 zen=uSky*vec3(0.52,0.66,1.0)*0.92;vec3 col=mix(uSky*1.03+vec3(0.025),zen,pow(up,0.5));float sg=max(dot(dir,uL),0.0);col+=vec3(1.0,0.86,0.62)*(pow(sg,6.0)*0.22+pow(sg,90.0)*0.35)*clamp(uL.y*3.0,0.0,1.0)*smoothstep(0.25,0.6,dot(uSky,vec3(0.33)));float day=smoothstep(0.25,0.6,dot(uSky,vec3(0.33)));if(dir.y>0.01){vec2 cp=dir.xz/(dir.y+0.12)*1.6+vec2(uT*0.012,uT*0.004);float cl=smoothstep(0.48,0.78,fb(cp));float lit=0.82+0.18*max(dot(normalize(vec3(dir.x,0.4,dir.z)),uL),0.0);vec3 cc=mix(uSky*0.75,vec3(1.0),0.55+0.45*day)*lit;col=mix(col,cc,cl*smoothstep(0.01,0.18,dir.y)*(0.35+0.5*day));}col=mix(col,uSky*1.08+vec3(0.03),(1.0-smoothstep(0.0,0.12,dir.y))*0.5);float ss=clamp(1.0-uL.y*2.2,0.0,1.0)*smoothstep(0.02,0.12,uL.y)*day;float tw=max(dot(normalize(dir.xz+vec2(1e-4)),normalize(uL.xz+vec2(1e-4))),0.0);col+=(vec3(1.0,0.5,0.22)*(1.0-smoothstep(0.0,0.3,up))*(0.25+0.75*tw)+vec3(0.9,0.35,0.6)*exp(-pow((up-0.22)*5.0,2.0))*0.35)*ss*0.55;if(dir.y<0.0)col=uSky;gl_FragColor=vec4(col,1.0);}');
      SKYQ=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,SKYQ); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW); }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.useProgram(SKYP.p); gl.uniformMatrix4fv(SKYP.u.uIVP,false,inv(VP)); gl.uniform3fv(SKYP.u.uSky,sky); gl.uniform3fv(SKYP.u.uL,LIGHT); if(SKYP.u.uT) gl.uniform1f(SKYP.u.uT,time);
    gl.bindBuffer(gl.ARRAY_BUFFER,SKYQ); const a=SKYP.a.aP; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0); gl.drawArrays(gl.TRIANGLES,0,6); gl.disableVertexAttribArray(a); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); curMesh=null; }catch(e){ SKYP=null; } }
  /* ---- post-processing (graphics High / Ultra): glow on bright lights, smoothed edges, a film-like grade ---- */
  let PP=null;
  function ppMake(){ if(PP!==null) return PP; PP=false; if(!GHI) return PP;
    try{
      const VS='attribute vec2 aP;varying vec2 vU;void main(){vU=aP*0.5+0.5;gl_Position=vec4(aP,0.0,1.0);}';
      const H='precision mediump float;varying vec2 vU;uniform sampler2D t;uniform vec2 px;';
      const bright=prog(VS,H+'void main(){vec3 c=(texture2D(t,vU+px*vec2(-1,-1)).rgb+texture2D(t,vU+px*vec2(1,-1)).rgb+texture2D(t,vU+px*vec2(-1,1)).rgb+texture2D(t,vU+px*vec2(1,1)).rgb)*0.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(0.9,1.0,l),1.0);}');
      const blur=prog(VS,H+'uniform vec2 dir;void main(){vec3 c=texture2D(t,vU).rgb*0.227;c+=(texture2D(t,vU+dir*px*1.38).rgb+texture2D(t,vU-dir*px*1.38).rgb)*0.316;c+=(texture2D(t,vU+dir*px*3.23).rgb+texture2D(t,vU-dir*px*3.23).rgb)*0.07;gl_FragColor=vec4(c,1.0);}');
      const comp=prog(VS,H+'uniform sampler2D b;uniform float bs;float L(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}void main(){'+
        'vec3 cM=texture2D(t,vU).rgb,cN=texture2D(t,vU+vec2(0,-px.y)).rgb,cS=texture2D(t,vU+vec2(0,px.y)).rgb,cW=texture2D(t,vU+vec2(-px.x,0)).rgb,cE=texture2D(t,vU+vec2(px.x,0)).rgb;'+
        'float lM=L(cM),lN=L(cN),lS=L(cS),lW=L(cW),lE=L(cE);float mn=min(lM,min(min(lN,lS),min(lW,lE))),mx=max(lM,max(max(lN,lS),max(lW,lE)));vec3 c=cM;'+
        'if(mx-mn>max(0.04,mx*0.12)){vec2 d=vec2(-((lN+lS)-(lW+lE)),((lN+lS)-(lW+lE))*0.0+((lW+lE)-(lN+lS))*0.0);d=vec2(-(lN-lS),(lW-lE));float dl=max(abs(d.x),abs(d.y));d=clamp(d/(dl+1e-4),-1.0,1.0)*px;'+
        'vec3 a=0.5*(texture2D(t,vU+d*(-0.17)).rgb+texture2D(t,vU+d*0.17).rgb);vec3 bb=a*0.5+0.25*(texture2D(t,vU+d*-0.5).rgb+texture2D(t,vU+d*0.5).rgb);float lb=L(bb);c=(lb<mn||lb>mx)?a:bb;}'+
        'vec3 bl=texture2D(b,vU).rgb;c+=bl*bs;vec3 lc=pow(max(c,0.0),vec3(2.2))*1.2;lc=clamp((lc*(2.51*lc+0.03))/(lc*(2.43*lc+0.59)+0.14),0.0,1.0);c=pow(lc,vec3(1.0/2.2));c=mix(vec3(L(c)),c,1.1);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;vec2 q=vU-0.5;c*=1.0-dot(q,q)*0.38;gl_FragColor=vec4(c,1.0);}');
      const quad=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,quad); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
      const mkT=(w,h)=>{ const tx=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tx); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null); for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v); return tx; };
      const mkF=(w,h,depth)=>{ const tex=mkT(w,h), fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); let rb=null;
        if(depth){ rb=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rb); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_STENCIL,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,rb); }
        const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER,null); return ok?{fb,tex,rb,w,h}:null; };
      const free=f=>{ if(!f) return; gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); if(f.rb) gl.deleteRenderbuffer(f.rb); };
      PP={bright,blur,comp,quad,mkF,free,w:0,h:0,main:null,b1:null,b2:null};
    }catch(e){ console.warn('post-processing off',e); PP=false; }
    return PP; }
  function ppBegin(){ if(AQ>=2) return false; const P=ppMake(); if(!P) return false; if(P.w!==cw||P.h!==ch){ P.free(P.main); P.free(P.b1); P.free(P.b2); P.main=P.mkF(cw,ch,true); const bw=Math.max(2,cw>>2), bh=Math.max(2,ch>>2); P.b1=P.mkF(bw,bh); P.b2=P.mkF(bw,bh); P.w=cw; P.h=ch; if(!P.main||!P.b1||!P.b2){ PP=false; return false; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER,P.main.fb); return true; }
  function ppRun(P,pr,src,dst,setU){ gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.fb:null); gl.viewport(0,0,dst?dst.w:cw,dst?dst.h:ch); gl.useProgram(pr.p); gl.bindBuffer(gl.ARRAY_BUFFER,P.quad); const a=pr.a.aP; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,src.tex); gl.uniform1i(pr.u.t,0); setU&&setU(); gl.drawArrays(gl.TRIANGLES,0,6); gl.disableVertexAttribArray(a); }
  function ppEnd(){ const P=PP; if(!P) return; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    ppRun(P,P.bright,P.main,P.b1,()=>gl.uniform2f(P.bright.u.px,1/cw,1/ch));
    for(let k=0;k<2;k++){ ppRun(P,P.blur,P.b1,P.b2,()=>{ gl.uniform2f(P.blur.u.px,1/P.b1.w,1/P.b1.h); gl.uniform2f(P.blur.u.dir,1,0); }); ppRun(P,P.blur,P.b2,P.b1,()=>{ gl.uniform2f(P.blur.u.px,1/P.b1.w,1/P.b1.h); gl.uniform2f(P.blur.u.dir,0,1); }); }
    ppRun(P,P.comp,P.main,null,()=>{ gl.uniform2f(P.comp.u.px,1/cw,1/ch); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,P.b1.tex); gl.uniform1i(P.comp.u.b,1); gl.uniform1f(P.comp.u.bs,GULTRA?.9:.7); gl.activeTexture(gl.TEXTURE0); });
    gl.enable(gl.DEPTH_TEST); curMesh=null; }
  /* ---- camera and frame ---- */
  let cw=0, ch=0;
  let USC=1, ftA=16, lastT=0, adjT=0;
  /* ---- automatic quality: every second, if frames are slow, step down one notch (sharpness, then glow, then shadows, then draw distance);
          if they are fast for a while, step back up. The level is remembered per device so the next visit starts right. ---- */
  const AQ_RS=[1,.8,.66,.55,.5], AQ_CULL=[1,.8,.62,.5,.4];
  let AQ=(()=>{ try{ const v=+localStorage.getItem('rrAQ'); return v>=0&&v<=4?v:0; }catch(e){ return 0; } })(), aqAcc=0, aqN=0, aqT=0, aqGood=0;
  function aqTick(ft,now){ if(document.hidden) return; aqAcc+=ft; aqN++; if(!aqT) aqT=now; if(now-aqT<1000) return; const avg=aqAcc/aqN; aqAcc=0; aqN=0; aqT=now; const o=AQ;
    if(avg>26&&AQ<4){ AQ++; aqGood=0; } else if(avg<15){ if(++aqGood>=5&&AQ>0){ AQ--; aqGood=0; } } else aqGood=0;
    if(o!==AQ){ try{ localStorage.setItem('rrAQ',String(AQ)); }catch(e){} } }
  function resize(){ const r=stage.getBoundingClientRect(); let d=Math.min(2,AQ>=1?(window.__rrRealDPR||1):(window.devicePixelRatio||1))*AQ_RS[AQ];   /* from level 1 the boosted sharpness is dropped back to the screen's real one */ if(GULTRA){ d=Math.max(1.5,Math.min(3.5,3840/Math.max(1,r.width))*USC); const px=r.width*r.height*d*d; if(px>3840*2160) d*=Math.sqrt(3840*2160/px); } d=Math.max(.5,d); const w=Math.max(2,Math.round(r.width*d)), h=Math.max(2,Math.round(r.height*d)); if(w!==cw||h!==ch){ cw=w; ch=h; glc.width=w; glc.height=h; } }
  function frame(cam,draw,dt){
    time+=dt||1/60; { const now=performance.now(); if(lastT){ const ft=Math.min(250,now-lastT); ftA+=(Math.min(100,ft)-ftA)*.05; aqTick(ft,now); } lastT=now; if(GULTRA&&now-adjT>2500){ const o=USC; if(ftA>24&&USC>.5) USC=Math.max(.5,USC-.15); else if(ftA<15&&USC<1) USC=Math.min(1,USC+.1); if(o!==USC) adjT=now; else adjT=now-1500; } }
    resize();
    /* optional per-frame look: cam.sky (clear + fog colour), cam.bright (overall light), cam.fog [start,len] in world units */
    sky=cam.sky||[.04,.06,.12]; bright=cam.bright==null?1:cam.bright; fogN=cam.fog?cam.fog[0]:1500; fogF=cam.fog?cam.fog[1]:2600; fogMax=cam.fogMax==null?.55:cam.fogMax; cullD=cam.cull?cam.cull*AQ_CULL[AQ]:0; if(cullD){ const end=fogN+fogF; if(end>cullD*.92){ const k=cullD*.92/end; fogN*=k; fogF*=k; } fogMax=Math.max(fogMax,.9); } LAVA=cam.lava?1:0; { const fx=cam.center[0]-cam.eye[0], fz=cam.center[2]-cam.eye[2], fl=Math.hypot(fx,fz)||1; VFX=fx/fl; VFZ=fz/fl; }
    LIGHT=nrm(cam.light||[.35,.85,.4]); UNIT=cam.unit||100; TEX=cam.tex===2?2:cam.tex?1:0; PIX=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,ch); DYN2=DYN; DYN=[];
    eye=cam.eye; VP=mul(persp(cam.fov*Math.PI/180,cw/ch,cam.near||6,cam.far||14000),lookAt(cam.eye,cam.center,[0,1,0]));
    try{ shadowPass(cam); }catch(e){ SHON=false; PS=false; gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
    const pp=ppBegin();
    gl.viewport(0,0,cw,ch); gl.clearColor(sky[0],sky[1],sky[2],1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    if(cam.dome) skyDraw();
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    eye=cam.eye; VP=mul(persp(cam.fov*Math.PI/180,cw/ch,cam.near||6,cam.far||14000),lookAt(cam.eye,cam.center,[0,1,0]));
    cheer=cam.cheer||0;
    useC(); if(PC.u.uStat) gl.uniform1f(PC.u.uStat,1); if(world) part(world,I(),[1,1,1]); if(crowdM) part(crowdM,I(),[1,1,1]); for(const t of chunks){ const dx=t.cx-eye[0], dz=t.cz-eye[2]; if(cullD&&Math.hypot(dx,dz)>cullD+t.r) continue; if(dx*VFX+dz*VFZ<-t.r*1.15) continue; part(t.mesh,I(),[1,1,1]); } if(PC.u.uStat) gl.uniform1f(PC.u.uStat,0);
    decals.length=0; shadows.length=0;
    draw&&draw();
    if(cam.overlay){ gl.clear(gl.DEPTH_BUFFER_BIT); try{ cam.overlay(); }catch(e){} }
    useT();
    if(ground) tquad(ground,groundTex,I(),[0,0,1,1],[1,1,1],1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for(const [x,z,s] of shadows) tquad(QXZ,shTex,mm(T(x+3,.4,z+3),S(s,1,s*.85)),[0,0,1,1],[1,1,1],1);
    gl.depthMask(true);
    for(const d of decals) tquad(QYZ,numTex,d.m,numUV(d.n),rgb(d.c),1);
    gl.disable(gl.BLEND);
    for(const k of ['aPos','aUV']) gl.disableVertexAttribArray(PT.a[k]);
    if(pp) ppEnd();
    if(window.RRSNAPREQ){ const cb=window.RRSNAPREQ; window.RRSNAPREQ=null; try{ cb(glc); }catch(e){} }   /* photo mode grabs the picture right after it's drawn */
  }
  function proj(x,y,z){ const m=VP, X=m[0]*x+m[4]*y+m[8]*z+m[12], Y=m[1]*x+m[5]*y+m[9]*z+m[13], Wc=m[3]*x+m[7]*y+m[11]*z+m[15]; if(Wc<=1) return null; return [(X/Wc*.5+.5),(1-(Y/Wc*.5+.5)),Wc]; }
  function inv(m){ const a=m, o=new Float32Array(16);
    const b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];
    const det=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
    o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*det;o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*det;o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*det;o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*det;
    o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*det;o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*det;o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*det;o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*det;
    o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*det;o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*det;o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*det;o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*det;
    o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*det;o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*det;o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*det;o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*det; return o; }
  /* screen point (0..1, 0..1) to a point on the ground */
  function unproject(u,v){ const M=inv(VP), x=u*2-1, y=1-v*2, P=(z)=>{ const r=[M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14],M[3]*x+M[7]*y+M[11]*z+M[15]]; return [r[0]/r[3],r[1]/r[3],r[2]/r[3]]; }; const a=P(-1), b=P(1); const t=a[1]/(a[1]-b[1]); return [a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t]; }
  const ball=(x,y,z,r,col)=>part(US,mm(T(x,y,z),S(r,r,r)),col);
  const shadow=(x,z,s)=>shadows.push([x,z,s]);
  /* a mesh you rebuild every frame (water, cloth…): pass the old one back in and its buffers are reused */
  function mkMesh(fn,old){ const g=new Geo(); fn(g,{primBox,primCyl,primSphere}); if(!old) return upload(g);
    for(const [k,arr] of [['pos',g.p],['nor',g.n],['col',g.c],['ph',g.ph]]){ gl.bindBuffer(gl.ARRAY_BUFFER,old[k]); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW); }
    old.n=g.p.length/3; curMesh=null; return old; }
  return {ok:true,glc,lastStatic:()=>LASTS,lastGround:()=>LASTG,hq:GHI,aq:()=>AQ,setAtlas,smoothAtlas,setChunk,dropChunk,clearChunks,shInfo:()=>{ let st=null; if(PS){ gl.bindFramebuffer(gl.FRAMEBUFFER,PS.fb); const px=new Uint8Array(64*64*4); gl.readPixels(SHTX/2-32,SHTX/2-32,64,64,gl.RGBA,gl.UNSIGNED_BYTE,px); gl.bindFramebuffer(gl.FRAMEBUFFER,null); let mn=9,mx=0; for(let i=0;i<px.length;i+=4){ const d=px[i]/255+px[i+1]/65025; mn=Math.min(mn,d); mx=Math.max(mx,d); } st=[mn,mx]; } return {on:SHON,ps:PS===null?"null":!!PS,L:LIGHT,tx:SHTX,st,M:SHM&&Array.from(SHM).map(v=>+v.toFixed(5))}; },setGround,setStatic,crowdRow,frame,part,athlete,ball,shadow,proj,unproject,mkMesh,freeMesh,UB,UC,US,T,S,RX,RY,RZ,mm,beam,I};
}

