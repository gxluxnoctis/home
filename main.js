import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { POSE } from './pose.js';

const MODEL_URL = 'organic_metal_heart_shape.glb';
const canvas = document.getElementById('stage');
const statusEl = document.getElementById('status');

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.z = 10;
const scene = new THREE.Scene();
const holder = new THREE.Group(); // POSE가 적용되는 그룹. 원점은 모델의 중심입니다.
scene.add(holder);

let renderer;
let pose = structuredClone(POSE);
let queued = false;

// 움직임이 없는 화면이라 바뀐 때에만 한 번 그립니다.
function requestRender() {
  if (queued || !renderer) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    renderer.render(scene, camera);
  });
}

export function setPose(next) {
  pose = structuredClone(next);
  const viewH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const viewW = viewH * camera.aspect;
  const unit = Math.min(viewW, viewH);
  const { position: p, rotation: r, scale } = pose;
  holder.position.set((viewW * p.x) / 100, (viewH * p.y) / 100, (unit * p.z) / 100);
  holder.rotation.set(...[r.x, r.y, r.z].map(THREE.MathUtils.degToRad), 'XYZ');
  holder.scale.setScalar((unit * scale) / 100);
  requestRender();
}

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  setPose(pose);
}

// 금속에 비칠 스튜디오: 검정, 회색, 흰색이 물결치는 배경에 하늘색과 연보라 빛을 섞습니다.
// 면이 넓고 매끈한 모델이라, 단색 배경 대신 물결 모양 그라데이션이 비쳐야 굴곡이 드러납니다.
function buildEnvironment() {
  const room = new THREE.Scene();
  const dome = new THREE.SphereGeometry(30, 192, 128);
  const stops = [
    [0, 0x050607], [0.3, 0x1b1d20], [0.52, 0x5c6165], [0.74, 0xa6abaf], [0.9, 0xe2e5e7], [1, 0xffffff],
  ].map(([t, hex]) => [t, new THREE.Color(hex)]);
  const at = dome.attributes.position;
  const colors = new Float32Array(at.count * 3);
  const dir = new THREE.Vector3();
  const color = new THREE.Color();
  const sky = new THREE.Color(0x86ceff);
  const lilac = new THREE.Color(0xc0adff);
  const glow = new THREE.Color();
  const glowFrom = new THREE.Vector3(-0.5, 0.6, 0.6).normalize(); // 색 빛이 가장 강하게 들어오는 방향
  const GLOW_BASE = 0.5; // 전체에 옅게 스미는 양
  const GLOW_PEAK = 0.9; // glowFrom 쪽의 양. 둘 다 0이면 완전한 무채색
  for (let i = 0; i < at.count; i++) {
    dir.fromBufferAttribute(at, i).normalize();
    const phase = dir.y * 9 + Math.sin(dir.x * 5 + dir.z * 3) * 1.6 + Math.sin(dir.z * 6 - dir.y * 4) * 0.9;
    const t = 0.5 + 0.5 * Math.sin(phase);
    const n = Math.max(1, stops.findIndex(([edge]) => edge >= t));
    const [t0, c0] = stops[n - 1];
    const [t1, c1] = stops[n];
    color.lerpColors(c0, c1, (t - t0) / (t1 - t0));
    // 어두운 면은 무채색으로 남기고, 밝아지는 구간에만 섞은 뒤 흰 하이라이트에서 다시 뺍니다.
    const band = THREE.MathUtils.smoothstep(t, 0.42, 0.8) * (1 - THREE.MathUtils.smoothstep(t, 0.88, 1));
    const facing = THREE.MathUtils.smoothstep(dir.dot(glowFrom), 0.2, 0.9);
    glow.lerpColors(lilac, sky, 0.5 + 0.5 * Math.sin(dir.x * 5 + dir.y * 4));
    color.lerp(glow, THREE.MathUtils.lerp(GLOW_BASE, GLOW_PEAK, facing) * band);
    color.toArray(colors, i * 3);
  }
  dome.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  room.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (w, h, pos, color, power) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(2, 12, [9, 0, 1], 0xffffff, 4);
  panel(1.2, 10, [5, 2, 9], 0xffffff, 4);
  panel(1, 9, [-6, 5, 7], 0xffffff, 4);
  panel(9, 1.2, [0, 9, 3], 0xffffff, 4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.015).texture;
  pmrem.dispose();
  return texture;
}

async function start() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    statusEl.textContent = '이 브라우저에서는 3D를 표시할 수 없습니다. WebGL 설정을 확인해 주세요.';
    return;
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  scene.environment = buildEnvironment();
  new ResizeObserver(resize).observe(canvas);

  try {
    const { scene: model } = await new GLTFLoader().loadAsync(MODEL_URL, (e) => {
      if (e.lengthComputable) statusEl.textContent = `모델 불러오는 중 ${Math.round((e.loaded / e.total) * 100)}%`;
    });
    model.traverse((node) => {
      if (node.isMesh) node.material.roughness = 0.07; // 원본은 0(완전한 거울)이라 면이 평평해 보입니다.
    });
    const box = new THREE.Box3().setFromObject(model, true);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.x, size.y, size.z);
    model.applyMatrix4(new THREE.Matrix4().makeTranslation(center.negate()).premultiply(new THREE.Matrix4().makeScale(k, k, k)));
    holder.add(model);
    statusEl.hidden = true;
    requestRender();
  } catch (error) {
    console.error(error);
    statusEl.textContent = '모델을 불러오지 못했습니다. 로컬 서버로 열었는지 확인하고 새로고침해 주세요.';
  }
}

start();
