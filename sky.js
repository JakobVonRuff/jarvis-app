// Lebendiger Himmel: Farben folgen der Uhrzeit, Wolken, Nebel und Blitzlicht dem Wetter, die Lichtquelle steht dort, wo der Tag gerade ist.
// Regen, Schnee und Blitze selbst zeichnet fall.js.
{
  // Stunde, oben, Mitte, Horizont, Licht
  const KEYS = [
    [0,  '#04060f', '#0a1230', '#16264f', '#8fb0ff'],
    [5,  '#060a1c', '#13204a', '#3a3f6e', '#b9a5d8'],
    [6.5,'#0b1636', '#35437c', '#e08b74', '#ffd2a1'],
    [8,  '#123a78', '#3d7fc0', '#f2b98a', '#ffe9c4'],
    [12, '#0d4a96', '#2f86d6', '#8cc7ee', '#fff6df'],
    [15, '#0e4288', '#3b7cc4', '#e3b28c', '#ffe3b4'],
    [16.5,'#141f52','#54437f', '#ee7f5c', '#ffc08a'],
    [18, '#080e2a', '#1c2a5e', '#5a4470', '#e6a6b0'],
    [20, '#05081a', '#0d1a40', '#1d3563', '#9fc0ff'],
    [24, '#04060f', '#0a1230', '#16264f', '#8fb0ff']
  ];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const colors = t => {
    let i = 0;
    while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = (t - a[0]) / (b[0] - a[0]);
    return [1, 2, 3, 4].map(c => {
      const x = rgb(a[c]), y = rgb(b[c]);
      return x.map((v, j) => v + (y[j] - v) * k);
    });
  };

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
  uniform vec2 r,s;uniform float t,n,cl,dk,fg,fl,fx;uniform vec3 a,b,c,g;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float x=0.,w=.5;for(int i=0;i<4;i++){x+=w*v(p);p=p*2.03+7.1;w*=.5;}return x;}
  vec3 gy(vec3 x){return vec3(dot(x,vec3(.3,.59,.11)));}
  void main(){
    vec2 u=gl_FragCoord.xy/r;float asp=r.x/r.y;vec2 q=vec2(u.x*asp,u.y);
    vec2 w=vec2(fb(q*1.6+t*.03),fb(q*1.6-t*.025+4.));
    float f=fb(q*vec2(1.3,2.6)+w*1.7+vec2(t*.02,0.));
    float y=(u.y-.5)/.5+(f-.5)*.5;
    vec3 col=mix(c,b,smoothstep(.0,.55,y));col=mix(col,a,smoothstep(.4,1.05,y));
    col=mix(col,mix(col,gy(col)*vec3(.88,.96,1.1),.8)*(1.-.5*dk),cl*cl);
    vec2 d=(u-s)*vec2(asp,1.);float l=length(d);float open=1.-cl*.8;
    col+=g*(.36*exp(-l*l*26.)+.13*exp(-l*2.8))*(.75+.5*f)*open;
    float rib=smoothstep(.52,.8,fb(q*vec2(1.1,3.4)+w*2.4-vec2(t*.03,0.)));
    col+=g*rib*.13*(1.-abs(u.y-.55)*1.2)*open*open;
    vec2 sc=floor(gl_FragCoord.xy/2.);float st=step(.9975,h(sc))*n*smoothstep(.35,.9,u.y);
    float cov=0.;
    if(cl>.01){
      float hy=max(u.y-.2,0.);vec2 cp=vec2((u.x-.5)*asp,.8)/(hy+.26);
      cp.x+=t*(.03+.03*dk);cp+=.5*(w-.5);
      float n0=fb(cp*1.5)+.1*(v(cp*11.+t*.1)-.5)+.06*(v(cp*24.)-.5);
      float th=mix(.66,.2,cl);
      float n1=fb((cp+(s-u)/(length(s-u)+.5)*.2)*1.5);
      float lt=clamp(.5+(n0-n1)*4.6,0.,1.),core=smoothstep(th+.04,th+.5,n0);
      vec3 lit=(gy(mix(b,c,.45))*.66+mix(b,c,.4)*.3)*(1.-.36*dk)+g*(.07+.36*(1.-n))*(1.-.55*dk);
      vec3 sh=gy(b)*vec3(.72,.82,1.)*(.6-.34*dk)+.012;
      cov=smoothstep(th,th+.24,n0)*smoothstep(0.,.22,hy);
      col=mix(col,mix(sh,lit,lt*(1.-.5*core)),cov*.94);
      col+=g*exp(-l*l*20.)*.16*(1.-dk)*cov*(1.-core);
    }
    col+=st*(.35+.45*sin(t*1.4+h(sc+3.)*40.))*(1.-cov)*(1.-cl*cl);
    if(fg>.01){
      float m=fb(vec2(q.x*1.3+t*.045,u.y*3.2-t*.012)+w*1.3);
      vec3 fc=gy(mix(b,c,.6))*vec3(.96,.99,1.04)*(1.38-.8*dk)+.07;
      col=mix(col,fc,clamp(fg*(.45+.6*smoothstep(1.,.3,u.y))*(.6+1.2*m),0.,.96));
    }
    if(fl>.01)col+=fl*vec3(.62,.7,.95)*(.1+.75*exp(-length((u-vec2(fx,.82))*vec2(asp,.8))*2.6)*(.4+cov));
    col+=(h(gl_FragCoord.xy+t)-.5)*.018;
    gl_FragColor=vec4(col,1.);}`;

  const cv = document.getElementById('sky');
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const KINDS = { // Wolken, Dunkelheit, Nebel
    clear: [0, 0, 0], moon: [0, 0, 0], part: [.5, 0, 0], cloud: [.86, .3, 0], rain: [.96, .62, .3], storm: [1, .95, .22], snow: [.9, .2, .38], fog: [.6, .2, 1]
  };
  window.Sky = { sun: null, hour: null, kind: 'clear', power: 1, flash: 0, flashX: .5, calm: matchMedia('(prefers-reduced-motion:reduce)').matches };
  let wx = null;
  const hour = () => {
    if (Sky.hour != null) return Sky.hour;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  };
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join()})`;
  const flat = () => {
    const [a, b, c] = colors(hour());
    cv.style.background = `linear-gradient(${css(a)},${css(b)} 55%,${css(c)})`;
  };
  let ok = false;
  if (gl) {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (vs && fs) {
      const pr = gl.createProgram();
      gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        ok = true;
        gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(pr, 'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const U = {};
        for (const k of ['r', 's', 't', 'n', 'a', 'b', 'c', 'g', 'cl', 'dk', 'fg', 'fl', 'fx']) U[k] = gl.getUniformLocation(pr, k);
        const size = () => {
          const k = Math.min(devicePixelRatio || 1, 2) * 0.5; // halbe Aufloesung reicht fuer weiche Schleier und spart Akku
          cv.width = Math.max(2, Math.round(cv.clientWidth * k));
          cv.height = Math.max(2, Math.round(cv.clientHeight * k));
          gl.viewport(0, 0, cv.width, cv.height);
        };
        const skyRo = new ResizeObserver(size);
        skyRo.observe(cv); size();
        let last = 0;
        let sun = null, hit = false;
        const frame = ms => {
          requestAnimationFrame(frame);
          if (document.hidden || ms - last < 32 || scrollY > innerHeight * 1.1 || document.body.classList.contains('deep')) return;
          const dt = Math.min(.5, (ms - last) / 1000); last = ms;
          const tw = KINDS[Sky.kind] || KINDS.clear;
          wx = wx && !Sky.snap ? wx.map((v, i) => v + (tw[i] - v) * (1 - Math.exp(-dt * 1.3))) : [...tw]; Sky.snap = false;
          Sky.flash *= Math.exp(-dt * 7);
          const hr = hour(), [a, b, c, g] = colors(hr);
          const to = Sky.sun || [0.5, 0.8];
          if (!sun || !hit) { sun = [...to]; hit = !!Sky.sun; } else for (const i of [0, 1]) sun[i] += (to[i] - sun[i]) * 0.05;
          gl.uniform2f(U.r, cv.width, cv.height);
          gl.uniform2f(U.s, sun[0], sun[1]);
          gl.uniform1f(U.t, ms / 1000 + 40);
          gl.uniform1f(U.n, hr < 6 || hr > 18 ? 1 : 0);
          gl.uniform1f(U.cl, wx[0]); gl.uniform1f(U.dk, wx[1]); gl.uniform1f(U.fg, wx[2]); gl.uniform1f(U.fl, Sky.flash); gl.uniform1f(U.fx, Sky.flashX);
          gl.uniform3fv(U.a, a); gl.uniform3fv(U.b, b); gl.uniform3fv(U.c, c); gl.uniform3fv(U.g, g);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        requestAnimationFrame(frame);
      }
    }
  }
  if (!ok) { flat(); setInterval(flat, 60000); }
}
