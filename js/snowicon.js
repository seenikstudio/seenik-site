// Live "Click here for sound" snowflake (Sandy, Dec 19 Plan B): the Song 4 Melting Snowflake (O03) as a shader,
// floating at moon size. Click: it melts fast into a drop, the drop bursts and splashes away. No turning, ever.
// Source shader: seenik-library song04-frost/4-C-objects-01-14/O03_melting_snowflake/ ; this file: c?/website copy in seenik-library website/worlds-page/snow/
const FRAG = `
precision highp float;
uniform vec2  uRes;
uniform float uC;   // melt clock (counts of the original O03)
uniform float uL;   // light sweep clock
uniform float uB;   // seconds since the drop burst (<0 = not yet)
uniform float uK;   // canvas half-width in flake units
uniform float uD;   // drop radius (only ever grows, then pops)
uniform float uF;   // float offset (smooth drift, in flake units)
#define PI 3.14159265359
#define TAU 6.28318530718

float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2  hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3  hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),u.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),u.x), u.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); vec3 u=f*f*(3.-2.*f);
  float a=hash21(i.xy+i.z*17.13), b=hash21(i.xy+vec2(1,0)+i.z*17.13), c=hash21(i.xy+vec2(0,1)+i.z*17.13), d=hash21(i.xy+vec2(1,1)+i.z*17.13);
  float e=hash21(i.xy+(i.z+1.)*17.13), f2=hash21(i.xy+vec2(1,0)+(i.z+1.)*17.13), g=hash21(i.xy+vec2(0,1)+(i.z+1.)*17.13), h=hash21(i.xy+vec2(1,1)+(i.z+1.)*17.13);
  return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y), mix(mix(e,f2,u.x),mix(g,h,u.x),u.y), u.z); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float fbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
float ease5(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
// window in counts: 0 before a, ramps up over [a,b], 1 until c, ramps down over [c,d]
float win(float t,float a,float b,float c,float d){ return ease(( t-a)/max(b-a,1e-4))*(1.-ease((t-c)/max(d-c,1e-4))); }
// gentle beat pulse: peaks softly on each count, never a jolt
float pulse(float c, float sharp){ float f=fract(c); return exp(-f*sharp)*(1.-exp(-f*60.)) ; }
// soft filmic curve that never reaches white (caps around 0.93)
vec3 tonemap(vec3 c){ c=max(c,0.); vec3 x=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return clamp(x,0.,1.)*0.93; }
vec3 toSRGB(vec3 c){ return pow(clamp(c,0.,1.), vec3(1./2.2)); }


float segD(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa=p-a, ba=b-a; h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float sdHex(vec2 p, float r){ const vec3 k=vec3(-0.866025404,0.5,0.577350269); p=abs(p); p-=2.*min(dot(k.xy,p),0.)*k.xy; p-=vec2(clamp(p.x,-k.z*r,k.z*r),r); return length(p)*sign(p.y); }
// fold into the 0..30deg wedge (arm along +x), 12-fold mirror symmetry
vec2 hexFold(vec2 p){ float a=atan(p.y,p.x), r=length(p); a=mod(a+PI/6.,PI/3.)-PI/6.; a=abs(a); return r*vec2(cos(a),sin(a)); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }

// grow: 0..1 crystallisation (arms extend from centre); melt: 0..1 tips retreat + edges round
// seed varies branch lengths; detail 0..1 adds the sub-branches
vec4 flake(vec2 q, float grow, float melt, float seed, float detail){
  vec2 p=hexFold(q);
  float R=grow*(1.-0.55*melt);               // arm reach
  float wArm=0.026+0.02*melt;
  float h; float skel=1e3, sdf=1e3, along=0.;
  // main arm
  float d=segD(p,vec2(0),vec2(R,0),h);
  float w=wArm*(1.-0.55*h)+0.004;
  sdf=d-w; skel=d; along=h;
  // central hex plate with a ring ridge
  float plateR=0.15*min(grow*2.,1.)*(1.-0.3*melt);
  float hp=sdHex(vec2(q.y,q.x),plateR);
  sdf=smin(sdf,hp,0.02+0.05*melt);
  float plate=step(hp,0.);
  skel=min(skel,abs(sdHex(vec2(q.y,q.x),plateR*0.62)));
  // side branches at 60deg
  for(int k=0;k<7;k++){
    float fk=float(k);
    float x0=0.2+0.112*fk+0.03*(hash11(fk*1.9+seed)-.5);                    // position along the arm (fraction of full length)
    if(x0*1.0>R-0.02) break;
    float rnd=hash11(fk*7.13+seed*3.1);
    float L=(0.36*(1.-x0)+0.05)*(0.75+0.5*rnd);
    L*=clamp((R-x0)/0.25,0.,1.);              // branches grow as the arm passes them
    L*=1.-0.8*melt;
    vec2 a=vec2(x0,0.), dir=vec2(0.5,0.8660254);
    float hb; float db=segD(p,a,a+dir*L,hb);
    float wb=(0.015+0.012*melt)*(1.-0.6*hb)+0.003;
    sdf=smin(sdf,db-wb,0.01+0.04*melt); skel=min(skel,db);
    // sub-branches off the side branch, parallel to the main arm
    if(detail>0.){
      for(int s=0;s<3;s++){
        float fs=float(s);
        float t0=0.3+0.24*fs; if(t0*L<0.03) continue;
        vec2 b0=a+dir*L*t0;
        float Ls=L*(0.34-0.09*fs)*detail*(0.7+0.6*hash11(fk*3.7+fs*1.3+seed));
        float hs; float ds=segD(p,b0,b0+vec2(1,0)*Ls,hs);
        float ws=(0.007+0.008*melt)*(1.-0.5*hs)+0.002;
        sdf=smin(sdf,ds-ws,0.006+0.03*melt); skel=min(skel,ds);
      }
    }
  }
  // tip plate (small hexagon at the arm end)
  float tip=sdHex((p-vec2(R*0.97,0)).yx, 0.045*smoothstep(0.55,0.9,R)*(1.-melt));
  sdf=smin(sdf,tip,0.01);
  return vec4(sdf,skel,plate,along);
}
// Adapted from seenik-library song04-frost/4-C-objects-01-14/O03_melting_snowflake/scene.js (r2):
// no turning (Sandy: no spinning, ever), no push-in, no bokeh; transparent over the page (screen blend).
const float C_HOLD_END=8.0, C_MELT_END=24.0, C_DRAIN_END=30.0;
float meltAmt(float c){ return ease5((c-C_HOLD_END)/(C_MELT_END-C_HOLD_END)); }
float iceH(vec2 q, float melt, out vec4 f){
  float retreat=ease((uC-C_MELT_END+3.0)/(C_DRAIN_END-C_MELT_END+3.0));
  f=flake(q,1.0-0.8*retreat,melt*0.92,2.0,1.0);
  float edge=0.018+0.05*melt;
  float body=smoothstep(0.,edge,-f.x);
  float ridge=exp(-f.y*f.y/(0.00002+0.00012*melt))*(1.-melt);
  float facets=0.12*(1.-melt)*smoothstep(0.,0.01,-f.x)*(0.5+0.5*cos(f.y*260.));
  return body*(0.7+0.3*(1.-melt))+0.35*ridge+facets;
}
vec3 background(vec2 p){ return vec3(0.010,0.010,0.030)*smoothstep(1.0,0.0,length(p)); }
vec3 scene(vec2 p){
  float c=uC, melt=meltAmt(c);
  float drain=ease((c-C_MELT_END)/(C_DRAIN_END-C_MELT_END));
  vec2 q=p; vec3 bg=background(p)*(uB>=0.0?1.0-ease(uB/0.3):1.0);
  vec4 f, fx, fy; float e=0.0018;
  float h=iceH(q,melt,f), hx=iceH(q+vec2(e,0),melt,fx), hy=iceH(q+vec2(0,e),melt,fy);
  vec3 n=normalize(vec3(-(hx-h)/e*0.012, -(hy-h)/e*0.012, 1.0));
  float la=uL*TAU/32.0*0.75+0.6;            // slow light sweep: glints travel, the flake itself never turns
  vec3 L=normalize(vec3(cos(la),sin(la),0.9)), V=vec3(0,0,1);
  float spec=pow(max(dot(reflect(-L,n),V),0.),60.), fres=pow(1.-n.z,1.5);
  vec3 refr=background(p+n.xy*0.06);
  float inside=smoothstep(0.004,-0.004,f.x)*(1.0-ease((c-C_MELT_END-1.0)/(C_DRAIN_END-C_MELT_END)));
  if(uB>=0.0) inside*=1.0-ease(uB/0.2);   // the drop burst takes the last of the ice with it
  vec3 iceTint=mix(vec3(0.62,0.62,0.95), vec3(0.45,0.55,0.85), melt);
  vec3 ice=refr*0.8+iceTint*(0.015+0.05*h)+iceTint*fres*1.1+vec3(1.0,0.97,1.0)*spec*1.5;
  ice+=iceTint*0.5*exp(-f.y*f.y/0.000015)*(1.-melt);
  ice+=vec3(0.6,0.7,1.0)*0.25*smoothstep(-0.008,0.0,f.x)*inside;
  float wet=melt*smoothstep(-0.05,-0.008,f.x)*smoothstep(0.004,-0.004,f.x);
  ice=mix(ice, ice*0.35, wet*0.8);
  float meniscus=melt*exp(-pow(f.x/0.004,2.))*(0.4+0.6*max(dot(normalize(vec2(fx.x-f.x,fy.x-f.x)+1e-6),L.xy),0.));
  ice+=vec3(0.8,0.85,1.0)*meniscus*0.5;
  vec2 g=q*22.0; vec2 id=floor(g); vec2 fr=fract(g)-.5;
  vec2 o=(hash22(id)-.5)*0.6; float br=0.07+0.12*hash21(id+5.);
  float bd=length(fr-o);
  float hasB=step(0.82,hash21(id+1.7))*inside*(1.-melt*0.6);
  float ring=smoothstep(br,br-0.02,bd)-smoothstep(br-0.03,br-0.06,bd);
  float cap=smoothstep(0.035,0.0,length(fr-o-vec2(-br,br)*0.35));
  ice=mix(ice, ice*0.4, ring*hasB*0.7); ice+=vec3(0.9,0.9,1.)*cap*hasB*0.5;
  vec3 col=mix(bg, ice, inside);
  // a soft glow that hugs the crystal's arms, plus a gentle halo (fades as it melts and bursts)
  float pf=(uB>=0.0?1.0-ease(uB/0.3):1.0);   // glow fades out smoothly through the pop
  float gk=(1.0-0.6*melt)*(1.0-ease((c-24.0)/5.0))*pf;
  col+=vec3(0.32,0.42,1.0)*0.10*exp(-max(f.x,0.0)*60.0)*gk;                       // just a whisper on each arm
  col+=vec3(0.30,0.40,0.95)*0.17*exp(-dot(q,q)/0.30)*(1.0-0.5*melt)*pf;   // one soft aura around the whole flake, like the moon's
  // water beads on the melting arms
  vec2 g2=q*9.0; vec2 id2=floor(g2); vec2 fr2=fract(g2)-.5;
  vec2 o2=(hash22(id2+3.3)-.5)*0.55; vec2 cq=(id2+.5+o2)/9.0;
  if(length(cq)<1.1 && c>C_HOLD_END){
    vec4 fc=flake(cq,1.0,melt*0.92,2.0,1.0);
    float born=C_HOLD_END+2.0+floor(hash21(id2)*4.0)*4.0;
    float grow=ease((c-born)/4.0)*(1.-drain);
    float br2=(0.10+0.16*hash21(id2+8.))*grow*smoothstep(0.03,-0.01,fc.x+0.02*melt);
    float bd2=length(fr2-o2*0.55);
    float m=smoothstep(br2,br2-0.025,bd2)*step(0.01,br2);
    vec2 lp=(fr2-o2*0.55)/max(br2,1e-3);
    vec3 bn=normalize(vec3(lp*0.9, sqrt(max(1.-dot(lp,lp),0.))));
    vec3 lens=background(p-lp*0.08)*0.9+vec3(0.55,0.6,0.9)*0.06;
    float bs=pow(max(dot(reflect(-L,bn),V),0.),90.);
    lens=mix(lens, lens*0.25, smoothstep(0.7,1.0,length(lp))*0.8)+vec3(1.)*bs*1.6;
    col=mix(col, lens, m);
  }
  // the drop: fed by the melting points, it only ever grows; a plain clear circle, no light in its centre
  float dropR=uD; float dq=length(q);
  vec3 dropTint=vec3(0.35,0.4,0.8);
  float dk=(uB>=0.0?1.0-ease(uB/0.05):1.0);   // at the pop the circle breaks up at once
  if(dropR>0.001 && dk>0.0){
    float m=smoothstep(dropR,dropR-0.008,dq)*dk;
    float lr=dq/dropR;
    vec3 lens=dropTint*0.06+vec3(0.55,0.65,1.0)*0.38*smoothstep(0.82,1.0,lr);
    col=mix(col, lens, m);
  }
  // the splash (Sandy Dec 19: quick, drops flying out everywhere): the drop breaks into many droplets of every size,
  // thrown out fast in all directions to different distances, slowing and fading; all perfect circles, all inside the moon circle
  if(uB>=0.0){
    float b=uB, R0=uD;
    float fly=1.0-exp(-b*11.0);                       // very fast out, then slowing
    for(int k=0;k<60;k++){
      float fk=float(k);
      float a=fk*2.39996+0.5*(hash11(fk*3.1)-.5);    // golden-angle spread: drops everywhere, not a ring
      float big=step(fk,21.5);                       // 22 big drops, 38 small ones
      float st=R0*sqrt(hash11(fk*5.3))*0.9;          // they come from all through the drop
      float en=min(st+0.22+0.55*hash11(fk*7.7), 1.04);
      vec2 cen=vec2(cos(a),sin(a))*mix(st,en,fly);
      float r0=mix(0.018+0.016*hash11(fk*1.9), 0.05+0.045*hash11(fk*1.3), big);
      float lifeT=mix(0.45,0.7,hash11(fk*2.7));
      float life=1.0-ease(b/lifeT);
      float r=r0*(1.0-0.45*ease(b/lifeT));
      float d=length(q-cen);
      float m=smoothstep(r,r-0.01,d)*life*ease(b/0.03);
      vec2 lp=(q-cen)/r; vec3 bn=normalize(vec3(lp, sqrt(max(1.-dot(lp,lp),0.))));
      vec3 dl=dropTint*0.22+vec3(0.65,0.75,1.0)*0.55*smoothstep(0.45,1.0,length(lp))+vec3(1.)*pow(max(dot(reflect(-L,bn),V),0.),30.)*1.6;
      col=mix(col, dl, m);
    }
  }
  return col*1.6;
}

void main(){
  vec2 p=(gl_FragCoord.xy/uRes*2.0-1.0)*uK; p.y-=uF;
  vec3 col=scene(p);
  col=toSRGB(tonemap(col));
  col*=smoothstep(1.0,0.94,length(gl_FragCoord.xy/uRes*2.0-1.0));   // nothing ever reaches past the moon-size circle
  float a=clamp(max(col.r,max(col.g,col.b))*1.25,0.0,1.0);
  gl_FragColor=vec4(col,a);   // premultiplied: black = see-through
}`;
const VERT = `attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function mountSnow(host, o = {}) {
  const K = 1, KF = o.kf || 1.22;               // canvas = exactly the icon box (moon size); flake tips at 1/KF of it, glow and splash stay inside
  const cv = document.createElement('canvas'); cv.className = 'wsnow-cv';
  Object.assign(cv.style, { position: 'absolute', left: '50%', top: '50%', width: (K * 100) + '%', height: (K * 100) + '%', transform: 'translate(-50%,-50%)', pointerEvents: 'none' });
  host.appendChild(cv);
  const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n); const uRes = U('uRes'), uC = U('uC'), uL = U('uL'), uB = U('uB'), uK = U('uK'), uD = U('uD'), uF = U('uF');
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); const w = Math.max(2, Math.round(r.width * d)); if (cv.width !== w) { cv.width = cv.height = w; gl.viewport(0, 0, w, w); } };
  let clock = null, lastS = 0, lastM = -1; let t0 = performance.now(), clickT = -1, alive = true, vis = true;
  const io = new IntersectionObserver((es) => { vis = es[0].isIntersecting; }, { rootMargin: '100px' }); io.observe(host);
  const BPS = 100 / 60; /* Almost Human */
  function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); if (!vis) return; size();
    const sec = globalThis.__snowT != null ? globalThis.__snowT : (now - t0) / 1000; let c = 4, b = -1, D = 0;
    if (clickT >= 0 || globalThis.__snowS != null) { let s = globalThis.__snowS != null ? globalThis.__snowS : sec - clickT; if (globalThis.__snowS == null && clock) { const m = clock(); if (m > 0 && m < 4 && m !== lastM) { lastM = m; const est = sec - clickT; if (Math.abs(est - m) > 0.12) clickT = sec - m; else clickT += ((sec - m) - clickT) * 0.15; s = sec - clickT; } s += 0.04; } lastS = s;   /* Sandy Dec 20: a steady clock locked to the music (Firefox gives the music's time in steps, which made the pop trail the beat) + a hair of lead for the speakers */
      /* one smooth curve each, no steps (Sandy Dec 19: "the transition is jerking"):
         the points melt in on one eased curve; the drop grows on one accelerating curve and pops at its own speed */
      const u = Math.min(1, s / 1.69);   /* Sandy Dec 19: music starts on count 1 at the click; the drop pops ON count 4 (100 BPM: 1.8 s) */ c = 8 + 22 * u * u * u * (u * (u * 6 - 15) + 10);
      const q = Math.min(1, Math.max(0, (s - 0.16) / 1.60)); D = 0.52 * q * q * (2.2 - 1.2 * q);   /* grows as the points melt into it */
      if (s > 1.76) { b = s - 1.76; D = 0.52; }   /* the swell peaks just before count 4 and the droplets are flying ON count 4 (kick at 1.84 s in the clip) */
      if (s > 2.62 && globalThis.__snowS == null) { stop(); return; } }
    const F = 0.035 * Math.sin(2 * Math.PI * sec / 7.4);                                  // floats: one slow, smooth rise and fall
    gl.uniform2f(uRes, cv.width, cv.height); gl.uniform1f(uC, c); gl.uniform1f(uL, sec * BPS); gl.uniform1f(uB, b); gl.uniform1f(uK, KF); gl.uniform1f(uD, D); gl.uniform1f(uF, F);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  requestAnimationFrame(frame);
  function stop() { alive = false; io.disconnect(); cv.style.transition = 'opacity .5s'; cv.style.opacity = 0; setTimeout(() => cv.remove(), 600); }
  return { fly(clk) { if (clickT < 0) { clickT = (performance.now() - t0) / 1000; clock = clk || null; } }, remove() { alive = false; io.disconnect(); cv.remove(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },  /* clk = the music's own clock, so the pop lands on the count */ dbg: () => ({ vis, alive, clickT }) };
}
