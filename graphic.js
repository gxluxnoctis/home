// 타이틀 화면의 그래픽 층(꾸밈). 지금은 index.html에 연결돼 있지 않습니다.
// 다시 쓰려면 index.html에 아래를 추가합니다.
//   <head>: <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Martian+Mono:wdth,wght@75..112.5,100..800&display=swap">
//           <link rel="stylesheet" href="graphic.css">  (style.css 다음)
//   canvas#stage 앞: <svg id="back" class="art" aria-hidden="true"></svg>
//   div.blur.strong 뒤: <svg id="front" class="art" aria-hidden="true"></svg>
//   main.js 다음: <script type="module" src="graphic.js"></script>
// 문구는 이 파일의 COPY에서 바꿉니다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { POSE } from './pose.js';

const COPY = {
  intro: ['THREE KNOTS, PULLED UNTIL THEY', 'STOP READING AS KNOTS.', 'NO TEXTURE.      NO COLOUR.', 'WHAT YOU SEE IS ONLY WHAT', '       THE SURFACE REFLECTS.'],
  notice: ['NO TEXTURE', 'REFLECTION ONLY'],
  detail: ['A TORUS KNOT IS A CLOSED CURVE', 'WOUND AROUND A RING.  IT HAS', 'NO BEGINNING AND NO END.', 'STRETCH ONE LOOP FAR ENOUGH', 'AND IT BECOMES A PETAL,', '       A BLADE,       A LINE.'],
};

const MODEL_URL = 'organic_metal_heart_shape.glb';
const $ = (id) => document.getElementById(id);
const INK = '#0c0e10', GREY = '#e2e4e6', PAPER = '#f7f7f8';
let W, H, U, CX, CY, S, isWide;
let marks = null; // 모델 위 기준점(왼쪽 고리 끝, 오른쪽 위 잎 끝, 아래 고리 끝)
let shots = null; // 점묘 이미지

// ---- 그래픽 부품 ----
const text = (x, y, str, cls, size, extra = '') => `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" fill="${INK}" xml:space="preserve" ${extra}>${str}</text>`;
const lines = (x, y, arr, size = 8.5, lead = 12.5) => arr.map((t, i) => text(x, y + i * lead, t, 'micro', size)).join('');
const path = (d, width = 1.25, stroke = INK, fill = 'none') => `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`;
const rect = (x, y, w, h, fill = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const group = (x, y, k, body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
function seeded(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

const xbox = (x, y, s) => path(`M${x} ${y}h${s}v${s}h${-s}zl${s} ${s}m0 ${-s}l${-s} ${s}`);
const checker = (x, y, n, c) => { let s = ''; for (let i = 0; i < n * n; i++) if (((i % n) + Math.floor(i / n)) % 2 === 0) s += rect(x + (i % n) * c, y + Math.floor(i / n) * c, c, c); return s; };
const target = (x, y, s) => { const q = s / 4, m = s / 2; return path(`M${x} ${y + q}v${-q}h${q}M${x + s - q} ${y}h${q}v${q}M${x + s} ${y + s - q}v${q}h${-q}M${x + q} ${y + s}h${-q}v${-q}M${x + m} ${y + q}v${m}M${x + q} ${y + m}h${m}`, 2); };
const cross = (x, y, s = 9) => path(`M${x - s} ${y}h${s - 3}M${x + 3} ${y}h${s - 3}M${x} ${y - s}v${s - 3}M${x} ${y + 3}v${s - 3}`) + `<rect x="${x - 2}" y="${y - 2}" width="4" height="4" fill="${PAPER}" stroke="${INK}"/>`;
const slats = (x, y, w, h, n) => { let s = ''; for (let i = 0; i < n; i++) s += rect(x, y + (i * h) / n, w, h / n / 2); return s; };
const film = (x, y, w, n = 10) => { let s = `<rect x="${x}" y="${y}" width="${w}" height="5" fill="none" stroke="${INK}"/>`; for (let i = 0; i < n; i++) s += rect(x + (i * w) / n, y, w / n / 2, 5); return s; };
const slashes = (x, y, n, h) => { let d = ''; for (let i = 0; i < n; i++) d += `M${x + i * h * 0.62} ${y + h}l${h * 0.45} ${-h}h${h * 0.36}l${-h * 0.45} ${h}z`; return path(d, 0, 'none', INK); };
function dots(x, y, cols, rows, seed, c = 4) {
  // 불규칙하게 깨진 점 무늬
  const rnd = seeded(seed), blocks = Array.from({ length: Math.ceil(cols / 5) * Math.ceil(rows / 4) }, () => rnd() > 0.42);
  let d = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const on = blocks[Math.floor(j / 4) * Math.ceil(cols / 5) + Math.floor(i / 5)];
    if (on ? rnd() > 0.06 : rnd() > 0.95) d += `M${x + i * c} ${y + j * c}h2v2h-2z`;
  }
  return path(d, 0, 'none', INK);
}
function barcode(x, y, w, h, str) {
  // 문구의 문자 코드를 막대 두께로 바꿉니다.
  const units = [...str].flatMap((ch) => [...ch.charCodeAt(0).toString(4)].map((n) => Number(n) + 1));
  const total = units.reduce((a, b) => a + b, 0);
  let at = x, s = '';
  units.forEach((n, i) => { const t = (n / total) * w; if (i % 2 === 0) s += rect(at, y, t, h); at += t; });
  return s;
}

// main.js와 같은 카메라와 POSE로 모델 위의 점을 화면 좌표로 옮깁니다.
function project(point, w = W, h = H) {
  const camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 100);
  camera.position.z = 10;
  camera.updateMatrixWorld();
  const viewH = 20 * Math.tan(Math.PI / 12), viewW = viewH * (w / h), unit = Math.min(viewW, viewH);
  const { position: p, rotation: r, scale } = POSE;
  const v = point.clone().multiplyScalar((unit * scale) / 100)
    .applyEuler(new THREE.Euler(...[r.x, r.y, r.z].map(THREE.MathUtils.degToRad), 'XYZ'))
    .add(new THREE.Vector3((viewW * p.x) / 100, (viewH * p.y) / 100, (unit * p.z) / 100))
    .project(camera);
  return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
}

// ---- 화면 구성 ----
function draw() {
  W = innerWidth;
  H = document.querySelector('.hero').clientHeight;
  U = Math.min(W, H);
  [CX, CY] = project(new THREE.Vector3());
  isWide = W > 1100 && W / H > 1.55;
  S = isWide ? Math.min(1.5, Math.max(0.8, H / 860)) : Math.min(1.1, W / (W > 700 ? 1100 : 480));
  $('back').innerHTML = isWide ? backWide() : W > 700 ? backMedium() : backNarrow();
  $('front').innerHTML = isWide ? frontWide() : W > 700 ? frontMedium() : frontNarrow();
  $('front').innerHTML += edges();
}

// 모델 중심에서 U(짧은 변) 860 기준으로 배치하는 뒷면 요소
function panel() {
  let s = `<rect x="-128" y="-282" width="418" height="392" fill="${GREY}" stroke="${INK}" stroke-width="1.75"/>`;
  s += path('M-104 -234v-24h24M242 -258h24v24M266 62v24h-24M-80 86h-24v-24', 4);
  s += path('M196 -206v34M176 -172h40', 5);
  for (let i = 0; i < 3; i++) s += `<circle cx="${-120 + i * 17}" cy="-296" r="5" fill="${INK}"/>`;
  s += text(-62, -292, MODEL_URL, 'micro', 9);
  // 검은 안내 상자
  s += rect(-344, 92, 196, 74) + `<g fill="none" stroke="#fff" stroke-width="2"><path d="M-328 150l19 -34l19 34z"/><path d="M-309 128v10M-309 142v3"/></g>`;
  COPY.notice.forEach((t, i) => { s += `<text x="-276" y="${127 + i * 17}" class="wide" font-size="9.5" fill="#fff">${t}</text>`; });
  for (let i = 0; i < 3; i++) s += `<circle cx="${-194 + i * 14}" cy="106" r="4" fill="#fff"/>`;
  return s;
}

function backWide() {
  const right = W - 262 * S, low = H - 286 * S;
  let s = '';
  if (shots) s += `<image href="${shots.large}" x="${64 * S}" y="${low - 186 * S}" width="${468 * S}" height="${234 * S}"/>`;
  // 기준선
  s += path(`M0 ${low}H${W}M${right} 0V${H}M${right + 5} ${low}V${H}`);
  s += path(`M${490 * S} ${low}V${H}`);
  s += group(CX, CY, U / 860, panel());
  // 왼쪽 고리 안의 점 무늬와 표식
  const k = U / 860;
  s += group(CX, CY, k, dots(-528, -206, 45, 12, 7) + dots(-500, -146, 30, 8, 91) + target(-338, -150, 28) + cross(-300, -190) + cross(-548, -120)
    + `<g>${[['03', 'KNOTS'], ['00', 'TEXTURES']].map(([n, label], i) => `<circle cx="${-42 + i * 70}" cy="-352" r="27" fill="none" stroke="${INK}" stroke-width="2"/>${text(-42 + i * 70, -345, n, 'tech', 18, 'text-anchor="middle"')}`).join('')}</g>`);
  // 치수선: 모델의 실제 끝점 사이 거리
  if (marks) {
    const [a, b, c] = marks.map((m) => project(m));
    const y = low + 22 * S;
    s += path(`M${a[0]} ${a[1]}V${y + 8}M${b[0]} ${b[1]}V${y + 8}`, 0.75);
    s += path(`M${a[0]} ${y}H${b[0]}`, 1) + path(`M${a[0]} ${y}l12 -4v8zM${b[0]} ${y}l-12 -4v8z`, 0, 'none', INK);
    const lx = a[0] + (b[0] - a[0]) * 0.2;
    const label = marks[0].distanceTo(marks[1]).toFixed(3);
    s += rect(lx - 31 * S, y - 9, 62 * S, 18, PAPER) + text(lx, y + 5, label, 'tech', 11 * S, 'text-anchor="middle"');
    const x = right - 22 * S;
    s += path(`M${b[0]} ${b[1]}H${x + 8}M${c[0]} ${c[1]}H${x + 8}`, 0.75);
    s += path(`M${x} ${b[1]}V${c[1]}`, 1) + path(`M${x} ${b[1]}l-4 12h8zM${x} ${c[1]}l-4 -12h8z`, 0, 'none', INK);
    s += `<g transform="translate(${x - 6} ${CY + 90 * k}) rotate(-90)">${text(0, 0, marks[1].distanceTo(marks[2]).toFixed(3), 'tech', 11 * S)}</g>`;
  }
  s += cross(right, low) + cross(490 * S, low) + cross(right, CY - 200 * k) + cross(CX, low);
  s += group(right, low, S, dots(-150, 40, 32, 12, 33) + target(-196, 44, 30));
  return s;
}

const thumb = (x, y, size, i, label) => {
  const dark = i === 1;
  return rect(x, y, size, size, dark ? INK : GREY)
    + (shots ? `<image href="${shots.views[i]}" x="${x}" y="${y}" width="${size}" height="${size}" ${dark ? 'style="filter:invert(1)"' : ''}/>` : '')
    + text(x, y - 7, `(0${i + 1})`, 'micro', 9) + text(x, y + size + 15, label, 'micro', 9)
    + path(`M${x + size - 34} ${y + size + 11}h26m-6 -4l6 4l-6 4`);
};

function frontWide() {
  // 왼쪽 위
  let s = group(0, H * 0.182, S, xbox(24, 0, 34) + target(66, 0, 34) + checker(108, 0, 6, 5.67) + xbox(150, 0, 34) + slats(192, 0, 46, 34, 7)
    + film(24, 48, 206) + lines(24, 70, COPY.intro) + slashes(24, 134, 5, 16));
  // 고리 끝을 가리키는 지시선
  if (marks) {
    const [x, y] = project(marks[0]);
    const base = CY + 2 * S;
    s += path(`M${28 * S} ${base}H${x - 36 * S}L${x} ${y}`, 1.75) + `<circle cx="${28 * S}" cy="${base}" r="5" fill="${INK}"/><circle cx="${x}" cy="${y}" r="5" fill="${INK}"/>`;
    s += text(42 * S, base - 9 * S, 'KNOT #002', 'tech', 14 * S) + text(42 * S, base + 15 * S, marks[0].toArray().map((v) => v.toFixed(3)).join('  '), 'micro', 8.5 * S);
  }
  // 왼쪽 아래: 점묘 이미지 세 장
  s += group(0, H, S, path('M0 -268H318l14 14H462a10 10 0 0 1 10 10V-66a10 10 0 0 1 -10 10H250l-12 -10H12')
    + ['FRONT', 'SIDE', 'TOP'].map((label, i) => thumb(24 + i * 146, -224, 134, i, label)).join('')
    // 가운데 바코드 묶음
    + barcode(506, -222, 194, 44, 'ORGANICMETALHEART') + text(506, -164, 'VERTICES 30720', 'micro', 8.5) + text(700, -164, 'TRIANGLES 61440', 'micro', 8.5, 'text-anchor="end"')
    + xbox(506, -150, 26) + xbox(536, -150, 26) + checker(566, -150, 4, 6.5) + film(604, -140, 96, 7));
  // 오른쪽
  s += group(W, CY, U / 860, rect(-244, -164, 15, 15) + text(-222, -151, 'WOUND x3', 'tech', 13) + path('M-244 -143H-50', 1.75)
    + lines(-244, -124, COPY.detail) + film(-244, -48, 194, 12)
    + pills(-244, -32) + barcode(-244, 62, 194, 48, 'TORUSKNOTTORUSKNOT')
    + xbox(-244, 143, 34) + xbox(-206, 143, 34));
  return s;
}

function pills(x, y) {
  const rnd = seeded(2026);
  let s = '';
  for (let row = 0; row < 9; row++) for (let col = 0; col < 4; col++) {
    const px = x + col * 50, py = y + row * 9.4, w = 8 + Math.floor(rnd() * 3) * 8;
    s += rect(px, py, 4, 5) + rect(px + 7, py, w, 5, rnd() > 0.4 ? INK : '#c3c7ca') + rect(px + 9 + w, py, 4, 5);
  }
  return s;
}

// 태블릿: 왼쪽 아래에 글자와 점묘 이미지를 모읍니다.
function backMedium() {
  const low = H - 250 * S;
  return path(`M0 ${low}H${W}`) + group(CX, CY, U / 860, panel()) + cross(CX, low);
}
function frontMedium() {
  return group(0, H, S, ['FRONT', 'SIDE', 'TOP'].map((label, i) => thumb(24 + i * 128, -210, 116, i, label)).join(''));
}

function backNarrow() {
  const k = U / 860 * 1.35;
  return group(CX, CY, k, panel()) + path(`M0 ${CY + 0.52 * U}H${W}M${W * 0.86} 0V${H}`) + cross(W * 0.86, CY + 0.52 * U);
}
function frontNarrow() {
  const size = (W / S - 32 - 24) / 3;
  return group(0, 0, S, xbox(16, 20, 32) + target(54, 20, 32) + checker(92, 20, 6, 5.4) + slashes(136, 28, 5, 16) + film(16, 64, 190) + lines(16, 86, COPY.intro))
    + group(0, H, S, ['FRONT', 'SIDE', 'TOP'].map((label, i) => thumb(16 + i * (size + 12), -size - 78, size, i, label)).join(''));
}

// 화면 가장자리의 작은 막대와 오른쪽 아래 꺾쇠
function edges() {
  if (!isWide) return '';
  let s = path(`M${W - 58} ${H - 24}H${W - 24}V${H - 58}`, 6);
  for (const f of [0.17, 0.62, 0.66]) s += rect(6, H * f, 5, 14) + rect(W - 11, H * f, 5, 14);
  return s;
}

// ---- 모델을 점묘 이미지로 ----
function makeShots(scene) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const stage = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-2, 3, 4);
  stage.add(scene, key, new THREE.HemisphereLight(0xffffff, 0x222222, 0.25));
  scene.traverse((node) => { if (node.isMesh) node.material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }); });
  const shoot = (cols, rows, rotation, zoom, cell) => {
    renderer.setSize(cols * 4, rows * 4, false);
    const camera = new THREE.OrthographicCamera(-cols / rows / 2 / zoom, cols / rows / 2 / zoom, 0.5 / zoom, -0.5 / zoom, -5, 5);
    pivot.rotation.set(...rotation);
    renderer.render(stage, camera);
    const small = document.createElement('canvas');
    small.width = cols; small.height = rows;
    const g = small.getContext('2d', { willReadFrequently: true });
    g.drawImage(renderer.domElement, 0, 0, cols, rows);
    const { data } = g.getImageData(0, 0, cols, rows);
    const out = document.createElement('canvas');
    out.width = cols * cell; out.height = rows * cell;
    const o = out.getContext('2d');
    o.fillStyle = INK;
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, alpha = data[i + 3] / 255;
      const dark = alpha * (1.08 - (data[i] / 255) * 0.85);
      if (dark > (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16) o.fillRect(x * cell, y * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
    }
    return out.toDataURL();
  };
  const pivot = new THREE.Group();
  stage.add(pivot);
  pivot.add(scene);
  const result = {
    views: [[0, 0, -0.5], [0.2, 1.35, 0], [1.2, 0.4, 0.9]].map((r) => shoot(96, 96, r, 1.2, 3)),
    large: shoot(156, 78, [0.35, 1.05, 0.15], 2, 3),
  };
  renderer.dispose();
  renderer.forceContextLoss();
  return result;
}

draw();
addEventListener('resize', draw);

try {
  const { scene } = await new GLTFLoader().loadAsync(MODEL_URL);
  const box = new THREE.Box3().setFromObject(scene, true);
  const center = box.getCenter(new THREE.Vector3());
  const k = 1 / Math.max(...box.getSize(new THREE.Vector3()).toArray());
  scene.applyMatrix4(new THREE.Matrix4().makeTranslation(center.negate()).premultiply(new THREE.Matrix4().makeScale(k, k, k)));
  scene.updateMatrixWorld(true);
  // 1280×764 화면에서 고른 세 끝점과 가장 가까운 정점을 찾습니다.
  const best = [[238, 285], [1052, 178], [823, 672]].map((at) => ({ at, dist: Infinity }));
  const v = new THREE.Vector3();
  scene.traverse((node) => {
    if (!node.isMesh) return;
    const pos = node.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 2) {
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      const [x, y] = project(v, 1280, 764);
      for (const b of best) {
        const dist = (x - b.at[0]) ** 2 + (y - b.at[1]) ** 2;
        if (dist < b.dist) { b.dist = dist; b.point = v.clone(); }
      }
    }
  });
  marks = best.map((b) => b.point);
  shots = makeShots(scene);
  draw();
} catch (error) {
  console.error(error); // 점묘 이미지와 치수선만 빠지고 나머지는 그대로 보입니다.
}
