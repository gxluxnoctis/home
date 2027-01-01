// 배너: 4초마다 0.3초 동안 다음 이미지로 바뀝니다. 마우스를 올리거나 움직임 줄이기 설정이면 멈춥니다.
const banner = document.getElementById('banner');
const slides = [...banner.children];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0;

setInterval(() => {
  if (calm.matches || banner.matches(':hover')) return;
  slides[current].classList.remove('on');
  slides[current].setAttribute('aria-hidden', 'true');
  current = (current + 1) % slides.length;
  slides[current].classList.add('on');
  slides[current].removeAttribute('aria-hidden');
}, 4000);
