// 하단 버튼으로 왼쪽 타이틀을 바꿉니다. 처음 보이는 것은 index.html에서 hidden이 없는 쪽입니다.
import { play } from './title.js';

const buttons = [...document.querySelectorAll('.switch button')];
for (const button of buttons) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    for (const other of buttons) {
      const on = other === button;
      other.setAttribute('aria-pressed', on);
      document.getElementById(other.dataset.title).hidden = !on;
    }
    play(document.getElementById(button.dataset.title));
  });
}
