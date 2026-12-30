// 首頁的粒子。一開始排成檔案夾，點了之後才輪流換形狀；滑鼠經過會推開，往下捲會散開。
const COUNT = 42000;
const SHAPES = 4; // 檔案夾、起伏的球、環、沙漏
const HOLD = 3.2; // 每個形狀停幾秒
const CHANGE = 2.2; // 變形要幾秒
const FOV = Math.tan((35 * Math.PI) / 360);

const VERTEX = `
precision highp float;
attribute vec3 ball; attribute vec4 folder; attribute vec3 r;
uniform float t, enter, scroll, on, size, morph, camera, aspect;
uniform vec2 mouse, shift;
varying float c, alpha;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}
vec3 turn(vec3 p,float a){float s=sin(a),k=cos(a);return vec3(k*p.x+s*p.z,p.y,k*p.z-s*p.x);}
vec3 shape(float n){
  if(n<.5)return turn(folder.xyz,-.42+.1*sin(t*.5));
  if(n<1.5)return turn(ball*(2.05+noise(ball*1.7+t*.22)*1.15),t*.13);
  if(n<2.5){float a=r.x*6.2832,b=r.y*6.2832+a*3.+t*.5,w=.5+.32*sin(a*2.+t*.6);return turn(vec3(cos(a)*(1.95+cos(b)*w),sin(a)*(1.95+cos(b)*w),sin(b)*w),t*.13);}
  float a=r.x*15.708,q=(r.y-.5)*4.3,w=.5+q*q*.3;return turn(vec3(cos(a+q*.9+t*.3)*w,q,sin(a+q*.9+t*.3)*w),t*.13);
}
float tone(float n,float z){return n<.5?folder.w:clamp(.5+z*.2,0.,1.);}
void main(){
  float n=mod(floor(morph),${SHAPES}.),m=mod(n+1.,${SHAPES}.),d=r.z*.35,e=smoothstep(d,d+.65,fract(morph));
  vec3 a=shape(n),b=shape(m),p=mix(a,b,e);
  p+=(r-.5)*sin(e*3.1416)*2.2;
  p=mix(normalize(r-.5)*(9.+r.x*6.),p,smoothstep(0.,1.,enter*1.35-r.z*.35));
  p+=normalize(r-.5+vec3(0.,.35,0.))*scroll*scroll*9.;
  vec2 o=p.xy-mouse;p.xy+=on*o*exp(-dot(o,o)*.9)*1.1;
  float depth=camera-p.z;
  c=mix(tone(n,a.z),tone(m,b.z),e);
  alpha=(.35+.65*c)*(1.-scroll*.9);
  gl_PointSize=size*(1.3+r.z*2.)*9./depth;
  gl_Position=vec4(p.x/(${FOV}*aspect)+shift.x*depth,p.y/${FOV}+shift.y*depth,depth*(depth/60.-1.),depth);
}`;
const FRAGMENT = `
precision mediump float;
uniform vec3 lo, mid, hi;
varying float c, alpha;
void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
vec3 x=c<.5?mix(lo,mid,c*2.):mix(mid,hi,c*2.-1.);float a=alpha*smoothstep(.5,.35,d);gl_FragColor=vec4(x*a,a);}`;

/** 每個粒子在檔案夾上的位置和明暗。後片有標籤、比較暗，前片比較矮、比較亮 */
function folderPoints() {
  const out = new Float32Array(COUNT * 4);
  const w = 2.5, top = 1.55, bottom = -1.75, front = 1.0, tab = 1.95, round = 0.22;
  const inside = (x: number, y: number, y1: number) => {
    const dx = Math.max(0, Math.abs(x) - (w - round));
    const dy = Math.max(0, y - (y1 - round), bottom + round - y);
    return Math.abs(x) <= w && y <= y1 && y >= bottom && Math.hypot(dx, dy) <= round;
  };
  const isTab = (x: number, y: number) =>
    y <= tab && y >= top - round && x >= -w + (y > tab - round ? round - Math.sqrt(round * round - (y - tab + round) ** 2) : 0) && x <= -0.55 - (y - top);
  let n = 0;
  // 低差異數列，讓點分布均勻
  for (let i = 1; n < COUNT; i++) {
    const x = (((i * 0.7548776662) % 1) * 2 - 1) * w;
    const y = bottom + ((i * 0.5698402910) % 1) * (tab - bottom);
    const isFront = i % 3 > 0;
    if (isFront ? !inside(x, y, front) : !(inside(x, y, top) || isTab(x, y))) continue;
    // 稍微打亂，免得排成一條一條的
    const jitter = () => (Math.random() - 0.5) * 0.05;
    out.set([x + jitter(), y - 0.1 + jitter(), isFront ? 0.4 : -0.4, isFront ? 0.72 + 0.28 * ((y - bottom) / (front - bottom)) : 0.42], n * 4);
    n++;
  }
  return out;
}

export function particles(section: HTMLElement) {
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const canvas = section.querySelector('canvas')!;
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return canvas.remove();

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return canvas.remove();
  }
  gl.useProgram(program);

  const ball = new Float32Array(COUNT * 3);
  const random = new Float32Array(COUNT * 3).map(() => Math.random());
  for (let i = 0; i < COUNT; i++) {
    const y = 1 - (2 * (i + 0.5)) / COUNT, q = Math.sqrt(1 - y * y), a = i * 2.399963;
    ball.set([Math.cos(a) * q, y, Math.sin(a) * q], i * 3);
  }
  for (const [name, data, n] of [['ball', ball, 3], ['folder', folderPoints(), 4], ['r', random, 3]] as const) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(
    ['t', 'enter', 'scroll', 'on', 'size', 'morph', 'camera', 'aspect', 'mouse', 'shift', 'lo', 'mid', 'hi'].map((n) => [n, at(n)]),
  );
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let t = 0, enter = 0, scroll = 0, on = 0, over = 0, morph = 0, hold = 0;
  let started = false, visible = true, frame = 0, last = 0;
  let width = 1, height = 1, camera = 9.5, shift = [0, 0];
  let mouse: [number, number] | undefined, target: [number, number] = [0, 0];

  const draw = () => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [name, value] of Object.entries({ t, enter, scroll, on, morph })) gl.uniform1f(u[name], value);
    gl.uniform2f(u.mouse, ...(mouse ?? [99, 99] as [number, number]));
    gl.drawArrays(gl.POINTS, 0, COUNT);
  };
  const tick = (now: number) => {
    frame = 0;
    if (!visible || calm.matches) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;
    enter = Math.min(1, enter + dt / 1.9);
    const ease = 1 - Math.exp(-dt * 7);
    const range = Math.max(1, section.offsetHeight - stage.offsetHeight);
    scroll += (Math.min(1, Math.max(0, scrollY / range)) - scroll) * ease;
    on += (over - on) * ease;
    if (mouse) mouse = [mouse[0] + (target[0] - mouse[0]) * ease, mouse[1] + (target[1] - mouse[1]) * ease];
    if (started && enter === 1) {
      if (morph % 1 === 0) {
        hold += dt;
        if (hold > HOLD) { hold = 0; morph += 0.0001; }
      } else {
        const next = Math.ceil(morph);
        morph = Math.min(next, morph + dt / CHANGE);
        if (morph === SHAPES) morph = 0;
      }
    }
    draw();
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (calm.matches) { enter = 1; scroll = on = 0; morph = Math.floor(morph); draw(); }
    else if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  const resize = () => {
    const ratio = Math.min(devicePixelRatio, 2);
    width = stage.clientWidth;
    height = stage.clientHeight;
    const wide = innerWidth > 832;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    // 寬螢幕放右邊，手機放在標題下面。視窗窄的時候往後退，整個形狀才放得下
    shift = wide ? [0.42, 0] : [0, -0.2];
    camera = wide ? Math.max(9.5, 15.5 * (height / width)) : Math.max(11.5, 9.4 * (height / width));
    gl.uniform1f(u.camera, camera);
    gl.uniform1f(u.aspect, width / height);
    gl.uniform1f(u.size, ratio * (wide ? height / 900 : 1));
    gl.uniform2f(u.shift, shift[0], shift[1]);
    draw();
    run();
  };
  const paint = () => {
    const probe = document.createElement('i');
    section.append(probe);
    for (const name of ['lo', 'mid', 'hi']) {
      probe.style.color = `var(--${name})`;
      const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number);
      gl.uniform3f(u[name], r / 255, g / 255, b / 255);
    }
    probe.remove();
    draw();
  };

  stage.addEventListener('pointermove', (e) => {
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 2 - 1 - shift[0];
    const y = 1 - ((e.clientY - box.top) / box.height) * 2 - shift[1];
    target = [x * camera * FOV * (width / height), y * camera * FOV];
    mouse ??= target;
    over = 1;
  });
  const leave = () => { over = 0; };
  stage.addEventListener('pointerleave', leave);
  stage.addEventListener('pointercancel', leave);
  stage.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); });
  canvas.addEventListener('click', () => {
    started = true;
    if (calm.matches) { morph = (morph + 1) % SHAPES; draw(); }
    else hold = HOLD; // 馬上換下一個
  });
  document.addEventListener('themechange', paint);
  dark.addEventListener('change', paint);
  calm.addEventListener('change', run);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(stage);
  paint();
  new ResizeObserver(resize).observe(stage);
}
