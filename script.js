(() => {
  'use strict';
  const page = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const colorPreference = matchMedia('(prefers-color-scheme: dark)');
  const themeButton = document.querySelector('.theme-toggle');
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  const mobileNav = matchMedia('(max-width: 860px)');
  const backToTop = document.querySelector('.back-to-top');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(link => document.querySelector(link.hash));

  // Theme and mobile navigation work even when localStorage is unavailable.
  page.classList.add('js');
  function updateThemeButton() {
    const theme = page.dataset.theme || (colorPreference.matches ? 'dark' : 'light');
    themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
    themeButton.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  }
  themeButton.hidden = false;
  updateThemeButton();
  colorPreference.addEventListener?.('change', updateThemeButton);
  themeButton.addEventListener('click', () => {
    const theme = themeButton.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
    page.dataset.theme = theme;
    try {
      localStorage.setItem('km-portfolio-theme', theme);
    } catch {
      // The current page still uses the selected theme.
    }
    updateThemeButton();
  });

  function setMenu(open) {
    nav.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  function updateMenu() {
    menuButton.hidden = !mobileNav.matches;
    setMenu(false);
  }
  updateMenu();
  mobileNav.addEventListener?.('change', updateMenu);
  menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', event => {
    if (!mobileNav.matches) return;
    const link = event.target.closest('a');
    if (!link) return;
    setMenu(false);
    const target = document.querySelector(link.hash);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menuButton.focus();
    }
  });

  // Scroll progress, current section, and back-to-top state.
  let pendingFrame = false;
  let current = -1;
  function refreshScroll() {
    pendingFrame = false;
    const available = page.scrollHeight - innerHeight;
    const position = Math.max(0, scrollY);
    page.style.setProperty('--progress', available > 0 ? Math.min(1, position / available) : 0);
    backToTop.hidden = position < 420;
    const threshold = document.querySelector('.site-header').offsetHeight + 60;
    let index = 0;
    sections.forEach((section, offset) => {
      if (section.getBoundingClientRect().top <= threshold) index = offset;
    });
    if (available > 0 && position >= available - 3) index = sections.length - 1;
    if (index === current) return;
    current = index;
    links.forEach((link, offset) => {
      if (offset === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function requestRefresh() {
    if (pendingFrame) return;
    pendingFrame = true;
    requestAnimationFrame(refreshScroll);
  }
  addEventListener('scroll', requestRefresh, { passive: true });
  addEventListener('resize', requestRefresh);
  document.querySelectorAll('details').forEach(element => element.addEventListener('toggle', requestRefresh));
  requestRefresh();

  // Only animate when the visitor's motion preference permits it.
  if (!reducedMotion.matches) {
    const loading = document.querySelector('#loading');
    loading.classList.add('visible');
    setTimeout(() => loading.classList.remove('visible'), 300);
    document.querySelector('.type-line').classList.add('typing');
    if ('IntersectionObserver' in window) {
      const reveals = new IntersectionObserver(entries => {
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          if (!reducedMotion.matches) target.classList.add('reveal-in');
          reveals.unobserve(target);
        });
      }, { threshold: 0.12 });
      document.querySelectorAll('.section-intro').forEach(element => reveals.observe(element));

      const counters = new IntersectionObserver(entries => {
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          counters.unobserve(target);
          if (reducedMotion.matches) return;
          const value = Number(target.textContent);
          const original = target.cloneNode(true);
          original.className = 'sr-only';
          target.after(original);
          target.setAttribute('aria-hidden', 'true');
          const start = performance.now();
          const step = now => {
            const progress = Math.min((now - start) / 475, 1);
            target.textContent = String(Math.round(value * progress));
            if (progress < 1 && !reducedMotion.matches) requestAnimationFrame(step);
            else {
              target.textContent = String(value);
              target.removeAttribute('aria-hidden');
              original.remove();
            }
          };
          requestAnimationFrame(step);
        });
      }, { threshold: 0.5 });
      document.querySelectorAll('[data-count]').forEach(element => counters.observe(element));
    }
  }

  document.addEventListener('pointerdown', event => {
    if (reducedMotion.matches) return;
    const button = event.target.closest('.button');
    if (!button || event.button !== 0) return;
    const rect = button.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.left = (event.clientX - rect.left - 6) + 'px';
    ripple.style.top = (event.clientY - rect.top - 6) + 'px';
    button.append(ripple);
    setTimeout(() => ripple.remove(), 550);
  });

  // Use a native dialog when available. The image link also works on its own.
  const lightbox = document.querySelector('#lightbox');
  const gallery = document.querySelector('[data-lightbox]');
  if (typeof lightbox.showModal === 'function') {
    gallery.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lightbox.showModal();
    });
    lightbox.querySelector('button').addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', event => {
      if (event.target === lightbox) lightbox.close();
    });
    lightbox.addEventListener('close', () => gallery.focus());
  } else {
    lightbox.hidden = true;
  }

  // Compose an email in the visitor's email app. The site has no form server.
  const form = document.querySelector('#contact-form');
  form.hidden = false;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(form);
    const name = fields.get('name').trim();
    const message = fields.get('message').trim();
    const status = form.querySelector('.form-status');
    if (!name || !message) {
      status.textContent = 'Enter your name and message.';
      form.elements.namedItem(name ? 'message' : 'name').focus();
      return;
    }
    const subject = encodeURIComponent('Academic portfolio enquiry from ' + name);
    const body = encodeURIComponent(message + '\r\n\r\n' + name + '\r\n' + fields.get('email'));
    status.textContent = 'If a draft does not open, use the email link in Contact.';
    window.location.href = 'mailto:' + form.dataset.recipient + '?subject=' + subject + '&body=' + body;
  });
})();
