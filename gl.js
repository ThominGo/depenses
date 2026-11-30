// Dégradé vivant : la lumière part des bords de l'écran et se fond dans le noir.
window.Glow = (() => {
  const cv = document.getElementById('glow');
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  const hex = h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255);
  const PAL = {
    blue:  ['1a2bd0', '3568ff', '8fb4ff', 'e8f0ff'],
    pink:  ['a8005c', 'ff078b', 'ff7cc2', 'ffe2f1'],
    green: ['046b44', '0fd076', '79ffb6', 'e6fff2'],
  };
  const flat = k => PAL[k].flatMap(hex);
  const cur = { c: flat('blue'), h: .62, k: 0 };
  let tgt = { c: flat('blue'), h: .62, k: 1 }, pulse = 0, last = 0, name = 'blue';
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function set(color, height = .6, strength = 1) {
    if (color) name = color;
    tgt = { c: flat(name), h: height, k: strength };
    if (!gl) cssFallback(height, strength);
  }
  function bump(v = 1) { pulse = Math.min(1.4, pulse + v * .35); }
  function cssFallback(h, k) {
    const [d, m] = PAL[name];
    cv.style.background = `radial-gradient(120% ${h * 100}% at 50% ${h * 35}%, #07070b 35%, #${d} 78%, #${m} 100%)`;
    cv.style.opacity = k;
    cv.style.maskImage = cv.style.webkitMaskImage = `linear-gradient(#000 ${h * 45}%, transparent ${h * 100}%)`;
  }
  if (!gl) return { set, bump };

  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 res;uniform float t,H,K,pulse,s,R;uniform vec3 c0,c1,c2,c3;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/s;
 vec2 size=res/s;
 float r=R;
 vec2 q=vec2(abs(p.x-size.x*.5)-(size.x*.5-r), r-p.y);
 float edge=max(r-(length(max(q,0.))+min(max(q.x,q.y),0.)),0.);
 float k=30.;
 float d=-k*log(exp(-p.x/k)+exp(-(size.x-p.x)/k)+exp(-p.y/k));
 d=max(d+7.,0.);
 float n1=noise(p*.0065+vec2(t*.1,-t*.065));
 float n2=noise(p*.012+vec2(-t*.14,t*.08)+7.3);
 float breathe=sin(t*.55)*.5+.5;
 float w=d+(n1-.5)*30.+(n2-.5)*10.-breathe*7.-pulse*14.;
 float top=H*size.y;
 float y=p.y+(n1-.5)*44.+sin(p.x*.011+t*.4)*9.;
 float fade=1.-smoothstep(top*.3,top,y);
 vec3 bg=vec3(7.,7.,11.)/255.;
 vec3 col=bg;
 col=mix(col,c0,clamp(exp(-pow(max(w,0.)/92.,1.7))*.98,0.,1.));
 col=mix(col,c1,exp(-pow(max(w,0.)/42.,1.45))*.9);
 col=mix(col,c2,exp(-max(w,0.)/(15.+n2*9.+pulse*8.))*.66);
 col=mix(col,c3,exp(-edge/(4.5+n1*4.))*.5);
 vec2 o=vec2(size.x*(.5+.55*sin(t*.23)),top*(.06+.1*sin(t*.31+2.)));
 col+=c1*exp(-length((p-o)*vec2(1.,1.5))/90.)*.14;
 col=mix(bg,col,fade*K);
 col+=(hash(gl_FragCoord.xy+fract(t)*61.)-.5)*.045*fade*K;
 gl_FragColor=vec4(col,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  let U = {};
  function init() {
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['res', 's', 'R', 't', 'H', 'K', 'pulse', 'c0', 'c1', 'c2', 'c3'].forEach(n => U[n] = gl.getUniformLocation(pr, n));
  }
  init();
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - last < 32) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const e = still.matches ? 1 : 1 - Math.exp(-dt * 4.2);
    cur.c = cur.c.map((v, i) => v + (tgt.c[i] - v) * e);
    cur.h += (tgt.h - cur.h) * e; cur.k += (tgt.k - cur.k) * e; pulse *= Math.exp(-dt * 3.5);
    const scale = Math.min(devicePixelRatio || 1, 1.25);
    const W = Math.round(cv.clientWidth * scale), Hh = Math.round(cv.clientHeight * scale);
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; gl.viewport(0, 0, W, Hh); }
    gl.uniform2f(U.res, W, Hh);
    // sur grand écran, la lumière garde la même présence au lieu de s'étirer avec la largeur
    const wide = cv.clientWidth >= 700;
    gl.uniform1f(U.s, scale * (wide ? 1.7 : cv.clientWidth / 393));
    gl.uniform1f(U.R, wide ? 8 : 48);
    gl.uniform1f(U.t, still.matches ? 4 : now / 1000);
    gl.uniform1f(U.H, cur.h); gl.uniform1f(U.K, cur.k); gl.uniform1f(U.pulse, still.matches ? 0 : pulse);
    for (let i = 0; i < 4; i++) gl.uniform3f(U['c' + i], cur.c[i * 3], cur.c[i * 3 + 1], cur.c[i * 3 + 2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  requestAnimationFrame(frame);
  return { set, bump };
})();
