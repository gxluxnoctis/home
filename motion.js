// home-v3.html의 움직임. 색과 시간은 motion.css에 있습니다.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- 구역 등장: 화면에 20% 이상 들어오면 한 번만 ----
const seen = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    target.classList.add('in');
    seen.unobserve(target);
  }
}, { threshold: 0.2 });
document.querySelectorAll('.news, .schedule').forEach((el) => seen.observe(el));

// ---- 배너 ----
const banner = document.getElementById('banner');
const slides = [...banner.querySelectorAll('img')];
const bars = [...banner.querySelectorAll('.bars button')];
const count = banner.querySelector('.count b');
let current = 0;
let wipe;

function show(next, dir = 1) {
  next = (next + slides.length) % slides.length;
  if (next === current) return;
  wipe?.finish();
  slides.forEach((img) => img.classList.remove('out'));
  const from = slides[current];
  const to = slides[next];
  from.classList.replace('on', 'out');
  from.setAttribute('aria-hidden', 'true');
  to.classList.add('on');
  to.removeAttribute('aria-hidden');
  bars[current].removeAttribute('aria-current');
  bars[next].setAttribute('aria-current', 'true');
  count.textContent = String(next + 1).padStart(2, '0');
  current = next;
  if (calm.matches) return from.classList.remove('out');
  // 새 이미지가 진행 방향에서 밀고 들어오며 덮습니다.
  const easing = 'cubic-bezier(.65, 0, .15, 1)';
  const start = dir > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
  wipe = to.animate({ clipPath: [start, 'inset(0)'], scale: [1.08, 1] }, { duration: 700, easing });
  wipe.onfinish = () => { if (slides[current] !== from) from.classList.remove('out'); };
}

banner.querySelectorAll('.step').forEach((btn) => {
  const dir = Number(btn.dataset.step);
  btn.addEventListener('click', () => show(current + dir, dir));
});
bars.forEach((btn, i) => {
  btn.addEventListener('click', () => show(i, i > current ? 1 : -1));
  btn.addEventListener('animationend', (e) => { if (e.animationName === 'fill') show(current + 1); });
});

// ---- 마우스 깊이감: 마우스가 있는 기기에서만 ----
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const stage = document.querySelector('.stage');
  const goal = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  let running = false;
  const tick = () => {
    now.x += (goal.x - now.x) * 0.08;
    now.y += (goal.y - now.y) * 0.08;
    stage.style.setProperty('--px', now.x.toFixed(3));
    stage.style.setProperty('--py', now.y.toFixed(3));
    running = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.002;
    if (running) requestAnimationFrame(tick);
  };
  const aim = (x, y) => {
    if (calm.matches) return;
    goal.x = x;
    goal.y = y;
    if (!running) { running = true; requestAnimationFrame(tick); }
  };
  addEventListener('pointermove', (e) => aim((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
  document.documentElement.addEventListener('pointerleave', () => aim(0, 0));
}
