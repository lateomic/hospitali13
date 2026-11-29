(() => {
  const toggle = document.querySelector('.admin-toggle');
  const nav = document.querySelector('#admin-nav');
  toggle?.addEventListener('click', () => {
    const open = document.body.classList.toggle('admin-nav-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (nav) nav.inert = !open && window.matchMedia('(max-width: 860px)').matches;
  });
  const desktop = window.matchMedia('(min-width: 861px)');
  const sync = () => {
    if (!nav) return;
    if (desktop.matches) {
      nav.inert = false;
      document.body.classList.remove('admin-nav-open');
    } else {
      nav.inert = !document.body.classList.contains('admin-nav-open');
    }
  };
  sync();
  desktop.addEventListener('change', sync);
  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (!window.confirm(form.dataset.confirm || 'Confirmer cette action ?')) event.preventDefault();
    });
  });
});
