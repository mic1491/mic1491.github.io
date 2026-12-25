// 一次只顯示一章；沒有 JavaScript 時整份照樣讀得到
(() => {
  document.documentElement.classList.add('js');
  const menu = document.getElementById('menu');
  const tree = document.getElementById('tree');
  const secs = [...document.querySelectorAll('main > section')];
  const where = document.getElementById('where');
  const toggle = open => {
    tree.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.firstElementChild.textContent = open ? '✕ 關閉' : '☰ 目錄';
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      tree.style.top = menu.getBoundingClientRect().bottom + 'px';
      const cur = tree.querySelector('[aria-current]');
      if (cur) cur.scrollIntoView({ block: 'center' });
    }
  };
  menu.addEventListener('click', () => toggle(!tree.classList.contains('open')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tree.classList.contains('open')) { toggle(false); menu.focus(); } });
  matchMedia('(min-width: 900px)').addEventListener('change', () => toggle(false));
  if (!secs.length) return;

  function show(first) {
    const id = location.hash.slice(1);
    const sec = secs.find(s => s.id === id) || secs[0];
    secs.forEach(s => s.classList.toggle('now', s === sec));
    tree.querySelectorAll('[data-ch]').forEach(l => l.dataset.ch === sec.id ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'));
    where.textContent = ' › ' + sec.dataset.title;
    toggle(false);
    if (first && !id) return;
    // 換章後從這一章的開頭看
    const top = sec.getBoundingClientRect().top + scrollY - (getComputedStyle(menu).display === 'none' ? 16 : menu.offsetHeight + 12);
    scrollTo(0, first ? 0 : Math.max(0, top));
    if (!first) sec.querySelector('h2').focus({ preventScroll: true });
  }
  addEventListener('hashchange', () => show(false));
  tree.addEventListener('click', e => { if (e.target.closest('[aria-current]')) toggle(false); });
  show(true);

  // 記住勾選，安裝到一半重新開頁也在
  const key = 'old-mac:' + location.pathname;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch (err) { /* 沒有儲存也能用 */ }
  document.querySelectorAll('.todo input').forEach((box, i) => {
    box.checked = !!saved[i];
    box.addEventListener('change', () => {
      saved[i] = box.checked;
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) { /* 同上 */ }
    });
  });
})();
