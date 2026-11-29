(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#navigation');
  const overlay = document.querySelector('.nav-overlay');
  const desktop = window.matchMedia('(min-width: 980px)');

  function setOpen(open) {
    body.classList.toggle('nav-open', open);
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (overlay) overlay.hidden = !open;
    if (nav) nav.inert = !desktop.matches && !open;
    if (open) {
      const focusable = nav?.querySelector('a, button');
      focusable?.focus();
    }
  }

  function syncNav() {
    if (desktop.matches) {
      body.classList.remove('nav-open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
      if (overlay) overlay.hidden = true;
      if (nav) nav.inert = false;
    } else if (nav) {
      nav.inert = !body.classList.contains('nav-open');
    }
  }

  syncNav();
  toggle?.addEventListener('click', () => setOpen(!body.classList.contains('nav-open')));
  overlay?.addEventListener('click', () => setOpen(false));
  desktop.addEventListener('change', syncNav);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    setOpen(false);
    document.querySelectorAll('.has-sub.open').forEach((item) => {
      item.classList.remove('open');
      item.querySelector(':scope > button')?.setAttribute('aria-expanded', 'false');
    });
  });

  document.querySelectorAll('.has-sub > button').forEach((button) => {
    button.addEventListener('click', () => {
      const item = button.parentElement;
      const open = !item.classList.contains('open');
      item.parentElement?.querySelectorAll(':scope > .has-sub.open').forEach((other) => {
        if (other === item) return;
        other.classList.remove('open');
        other.querySelector(':scope > button')?.setAttribute('aria-expanded', 'false');
      });
      item.classList.toggle('open', open);
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  nav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      if (!desktop.matches) setOpen(false);
    });
  });

  const banner = document.querySelector('.announce');
  if (banner) {
    const key = 'hospitali-banner';
    try {
      if (localStorage.getItem(key) === banner.dataset.id) banner.remove();
    } catch { /* stockage indisponible */ }
    banner.querySelector('[data-dismiss]')?.addEventListener('click', () => {
      try { localStorage.setItem(key, banner.dataset.id || '1'); } catch { /* ignore */ }
      banner.remove();
    });
  }

  if (!reduce) {
    document.querySelectorAll('[data-count]').forEach((node) => {
      const target = Number(node.dataset.count);
      if (!Number.isFinite(target)) return;
      const start = performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / 700);
        node.textContent = String(Math.round(target * (1 - (1 - progress) ** 3)));
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  document.querySelectorAll('form').forEach((form) => {
    form.addEventListener('submit', () => {
      if (!form.checkValidity()) return;
      window.setTimeout(() => {
        form.querySelectorAll('[type="submit"]').forEach((button) => {
          button.setAttribute('aria-disabled', 'true');
        });
      }, 0);
    });
  });
})();
