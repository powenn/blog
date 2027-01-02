// 首頁的開場。粒子排成一個檔案夾，點了（或往下捲）才打開：前片翻下來、紙抽出來，
// 接著粒子淡出，文章列表升上來。整段跟著捲動位置走，所以往回捲就會關起來。
const FOV = Math.tan((35 * Math.PI) / 360);
const PLAY = 1.7; // 點下去之後，打開要幾秒

const VERTEX = `
precision highp float;
attribute vec4 folder; attribute float part; attribute vec3 r;
uniform float t, enter, open, peek, on, size, camera, aspect;
uniform vec2 mouse, shift; uniform vec3 lo, mid, hi;
varying vec4 color;
vec3 turnY(vec3 p,float a){float s=sin(a),k=cos(a);return vec3(k*p.x+s*p.z,p.y,k*p.z-s*p.x);}
vec2 turn(vec2 p,float a){float s=sin(a),k=cos(a);return vec2(k*p.x-s*p.y,s*p.x+k*p.y);}
void main(){
  vec3 p=folder.xyz; float c=folder.w, show=1., base=-1.85;
  if(part<.5){ // 前片，繞著底邊往前翻
    float a=peek*.34+smoothstep(0.,.42,open)*2.05, h=p.y-base;
    p.y=base+h*cos(a); p.z+=h*sin(a); c=min(1.,c+peek*.1);
  }else if(part>1.5){ // 四張紙，往上抽出來再攤開
    float i=part-2., up=smoothstep(.05+i*.045,.44+i*.045,open);
    p.y+=peek*(.5+.12*i)+up*(1.7+.4*(3.-i));
    p.xy=turn(p.xy-vec2(0.,base),(1.5-i)*.13*up+(1.5-i)*.035*peek)+vec2(0.,base);
    p.z+=up*(i-1.)*.45; show=max(smoothstep(.0,.1,open),peek*.9);
  }
  float near=smoothstep(0.,.45,open);
  p=turnY(p,(-.42+.1*sin(t*.5))*(1.-near)+on*mouse.x*.02*(1.-near));
  p*=1.+pow(smoothstep(.15,1.,open),2.)*.5;
  p.y-=smoothstep(.1,.6,open)*.9;
  p=mix(normalize(r-.5)*(9.+r.x*6.),p,smoothstep(0.,1.,enter*1.35-r.z*.35));
  vec2 away=p.xy-mouse; p.xy+=on*(1.-near)*away*exp(-dot(away,away)*2.6)*.35;
  vec2 move=shift*(1.-near);
  float depth=max(.05,camera-p.z);
  vec3 x=c<.5?mix(lo,mid,c*2.):mix(mid,hi,c*2.-1.);
  float a=min(1.,(.35+.65*c)*(1.+near*.6))*show*(1.-smoothstep(.42,.68,open));
  color=vec4(x,a);
  gl_PointSize=size*(1.3+r.z*2.)*9./depth;
  gl_Position=vec4(p.x/(${FOV}*aspect)+move.x*depth,p.y/${FOV}+move.y*depth,depth*(depth/60.-1.),depth);
}`;
const FRAGMENT = `
precision mediump float; varying vec4 color;
void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=color.a*smoothstep(.5,.35,d);gl_FragColor=vec4(color.rgb*a,a);}`;

/** 每顆粒子在檔案夾上的位置、明暗，和屬於哪一片：0 前片、1 後片、2 到 5 是裡面的紙 */
export function folderPoints(count: number) {
  const place = new Float32Array(count * 4), part = new Float32Array(count);
  const w = 2.5, top = 1.55, bottom = -1.75, front = 1.0, tab = 1.95, round = 0.22;
  const box = (x: number, y: number, half: number, y1: number, r = round) => {
    const dx = Math.max(0, Math.abs(x) - (half - r)), dy = Math.max(0, y - (y1 - r), bottom + r - y);
    return Math.abs(x) <= half && y <= y1 && y >= bottom && Math.hypot(dx, dy) <= r;
  };
  const isTab = (x: number, y: number) =>
    y <= tab && y >= top - round && x >= -w + (y > tab - round ? round - Math.sqrt(round * round - (y - tab + round) ** 2) : 0) && x <= -0.55 - (y - top);
  for (let i = 1, n = 0; n < count; i++) {
    const x = (((i * 0.7548776662) % 1) * 2 - 1) * w;
    const y = bottom + ((i * 0.569840291) % 1) * (tab - bottom);
    const k = i % 20; // 9 份前片、5 份後片、6 份紙
    const which = k < 9 ? 0 : k < 14 ? 1 : 2 + (i % 4);
    // 紙上留幾行空白，看起來像有字
    const line = y < 0.35 && y > -1.5 && (y * 3.2 + 40) % 1 < 0.38 && Math.abs(x) < 1.75;
    if (which === 0 ? !box(x, y, w, front) : which === 1 ? !(box(x, y, w, top) || isTab(x, y)) : !box(x, y, 2.1, 0.85, 0.08) || line) continue;
    const j = () => (Math.random() - 0.5) * 0.05;
    const tone = which === 0 ? 0.72 + 0.28 * ((y - bottom) / (front - bottom)) : which === 1 ? 0.42 : 0.95;
    place.set([x + j(), y - 0.1 + j(), which === 0 ? 0.4 : which === 1 ? -0.4 : -0.25 + 0.13 * (which - 2), tone], n * 4);
    part[n++] = which;
  }
  return { place, part };
}

export function folder(section: HTMLElement) {
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const intro = section.querySelector<HTMLElement>('.intro')!;
  const title = intro.querySelector('h1')!;
  const canvas = section.querySelector('canvas')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', { antialias: false });
  const flat = () => { canvas.remove(); section.classList.add('flat'); };
  if (!gl) return flat();
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program)!.map((s) => gl.getShaderInfoLog(s)));
    return flat();
  }
  gl.useProgram(program);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const COUNT = innerWidth > 832 ? 48000 : 28000;
  const buffers: Record<string, WebGLBuffer> = {};
  const put = (name: string, data: Float32Array, n: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, (buffers[name] ??= gl.createBuffer()!));
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0);
  };
  const { place, part } = folderPoints(COUNT);
  put('folder', place, 4); put('part', part, 1);
  put('r', new Float32Array(COUNT * 3).map(() => Math.random()), 3);

  const names = ['t', 'enter', 'open', 'peek', 'on', 'size', 'camera', 'aspect', 'mouse', 'shift', 'lo', 'mid', 'hi'];
  const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));
  let t = 0, enter = 0, open = 0, peek = 0, on = 0, over = 0;
  let visible = true, frame = 0, last = 0, play: { from: number; to: number; at: number; time: number } | undefined;
  let width = 1, height = 1, camera = 9.5, shift = [0, 0];
  let mouse = [0, 0], target = [0, 0];
  const range = () => Math.max(1, section.offsetHeight - stage.offsetHeight);
  const wanted = () => (calm.matches ? 0 : Math.min(1, Math.max(0, scrollY / range())));

  const draw = () => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [name, value] of Object.entries({ t, enter, open, peek, on })) gl.uniform1f(u[name], value);
    gl.uniform2f(u.mouse, mouse[0], mouse[1]);
    gl.drawArrays(gl.POINTS, 0, COUNT);
    stage.style.setProperty('--open', String(open));
    intro.style.opacity = String(Math.max(0, 1 - open * 5));
    intro.inert = open > 0.15;
    const list = Math.min(1, Math.max(0, (open - 0.62) / 0.33)); // 舞台淡出多少，列表就淡入多少
    stage.style.opacity = String(1 - list);
    document.documentElement.style.setProperty('--list', String(list));
    stage.classList.toggle('done', open > 0.95);
  };
  const tick = (now: number) => {
    frame = 0;
    if (!visible || calm.matches) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (play) {
      play.time += dt;
      const k = Math.min(1, play.time / play.at);
      scrollTo({ top: play.from + (play.to - play.from) * (0.5 - Math.cos(k * Math.PI) / 2), behavior: 'instant' });
      if (k === 1) play = undefined;
    }
    t += dt; enter = Math.min(1, enter + dt / 1.7);
    const ease = 1 - Math.exp(-dt * 9);
    open += (wanted() - open) * (play ? 1 - Math.exp(-dt * 20) : ease);
    if (Math.abs(wanted() - open) < 0.0008) open = wanted();
    on += (over - on) * ease; peek += (over * (1 - Math.min(1, open * 4)) - peek) * ease;
    mouse = mouse.map((m, i) => m + (target[i] - m) * ease);
    if (!(open === 1 && stage.classList.contains('done'))) draw();
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (calm.matches) { enter = 1; open = peek = on = 0; draw(); }
    else if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  const go = (to: number) => {
    if (calm.matches) return to ? document.getElementById('posts')!.scrollIntoView() : scrollTo(0, 0);
    play = { from: scrollY, to: to * range(), at: PLAY, time: 0 };
    run();
  };
  const resize = () => {
    if (!stage.clientWidth) return;
    const ratio = Math.min(devicePixelRatio, 2);
    width = stage.clientWidth; height = stage.clientHeight;
    const wide = innerWidth > 832;
    canvas.width = width * ratio; canvas.height = height * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    // 寬螢幕放右邊。視窗窄的時候往後退，整個形狀才放得下
    shift = [0.42, 0]; camera = Math.max(9.5, 15.5 * (height / width));
    if (!wide) {
      // 手機放在頂部列和標題的正中間。位置從標題量，舞台高度會隨 Safari 的工具列改變，不能拿來算
      const room = Math.max(1, title.getBoundingClientRect().top - stage.getBoundingClientRect().top);
      const unit = Math.min(width / 5.93, (room * 0.8) / 3.7); // 檔案夾寬 5、高 3.7，一單位是幾個像素
      shift = [0, 1 - room / height];
      camera = height / (2 * FOV * unit);
    }
    gl.uniform1f(u.camera, camera); gl.uniform1f(u.aspect, width / height);
    gl.uniform1f(u.size, ratio * (wide ? height / 900 : 1));
    gl.uniform2f(u.shift, shift[0], shift[1]);
    draw(); run();
  };
  const paint = () => {
    const probe = document.createElement('i'); section.append(probe);
    for (const name of ['lo', 'mid', 'hi']) {
      probe.style.color = `var(--${name})`;
      const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number);
      gl.uniform3f(u[name], r / 255, g / 255, b / 255);
    }
    probe.remove(); draw();
  };

  stage.addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect();
    target = [(((e.clientX - b.left) / b.width) * 2 - 1 - shift[0]) * camera * FOV * (width / height), (1 - ((e.clientY - b.top) / b.height) * 2 - shift[1]) * camera * FOV];
    // 滑到檔案夾上，前片會先翹起來
    const hit = Math.abs(target[0]) < 2.9 && Math.abs(target[1]) < 2.3 && open < 0.1;
    if (hit && !over) mouse = target;
    over = hit ? 1 : 0;
    canvas.style.cursor = hit ? 'pointer' : '';
  });
  for (const type of ['pointerleave', 'pointercancel']) stage.addEventListener(type, () => { over = 0; });
  canvas.addEventListener('click', (e) => {
    const b = canvas.getBoundingClientRect();
    const x = (((e.clientX - b.left) / b.width) * 2 - 1 - shift[0]) * camera * FOV * (width / height), y = (1 - ((e.clientY - b.top) / b.height) * 2 - shift[1]) * camera * FOV;
    if (open > 0.05 || (Math.abs(x) < 2.9 && Math.abs(y) < 2.3)) go(1);
  });
  intro.querySelector('a')!.addEventListener('click', (e) => { e.preventDefault(); go(1); });
  // 自己捲動時，把控制權還給讀者
  for (const type of ['wheel', 'touchmove', 'keydown']) addEventListener(type, () => { play = undefined; }, { passive: true });
  // 已經在首頁時，點站名是關上檔案夾，點「文章」是打開
  document.addEventListener('click', (e) => {
    const href = (e.target as Element).closest('a')?.getAttribute('href');
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || (href !== '/' && href !== '/#posts')) return;
    e.preventDefault(); history.replaceState(history.state, '', href); go(href === '/' ? 0 : 1);
  });
  document.addEventListener('themechange', paint);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  calm.addEventListener('change', run);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !visible) { open = wanted(); draw(); } // 捲回來時不重播
    visible = entry.isIntersecting; run();
  }).observe(section);
  open = wanted(); if (open > 0) enter = 1; // 直接連到 /#posts 時不重播
  run(); paint();
  const watch = new ResizeObserver(resize);
  watch.observe(stage); watch.observe(intro);
}
