/* Lumomamto landing page — no dependencies, no network calls. */
(() => {
  'use strict';

  const VERSION = '1.1.0';
  const REPO = 'https://github.com/ajaybe-ops/lumomamto';
  const LATEST = `${REPO}/releases/latest`;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- scroll reveal ---------- */

  const revealables = Array.from(document.querySelectorAll('[data-reveal]'));

  const showAll = () => {
    for (const el of revealables) el.classList.add('is-visible');
  };

  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 },
    );
    for (const el of revealables) observer.observe(el);

    /* Anything already on screen at load should not wait for a scroll. */
    requestAnimationFrame(() => {
      for (const el of revealables) {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
          el.classList.add('is-visible');
          observer.unobserve(el);
        }
      }
    });
  }

  /* ---------- sticky header ---------- */

  const header = document.querySelector('[data-header]');
  if (header) {
    const syncHeader = () => header.toggleAttribute('data-scrolled', window.scrollY > 10);
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
  }

  /* ---------- mobile nav ---------- */

  const toggle = document.querySelector('[data-nav-toggle]');
  const mobileNav = document.querySelector('[data-mobile-nav]');

  const setNav = (open) => {
    if (!toggle || !mobileNav) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileNav.toggleAttribute('data-open', open);
    mobileNav.hidden = !open;
  };

  if (toggle && mobileNav) {
    toggle.addEventListener('click', () => {
      setNav(toggle.getAttribute('aria-expanded') !== 'true');
    });

    for (const link of mobileNav.querySelectorAll('a')) {
      link.addEventListener('click', () => setNav(false));
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setNav(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1080) setNav(false);
    });
  }

  /* ---------- platform detection ---------- */

  const platform = (() => {
    const source = `${navigator.userAgentData?.platform ?? ''} ${navigator.platform ?? ''} ${
      navigator.userAgent ?? ''
    }`.toLowerCase();
    if (/mac|iphone|ipad/.test(source)) return 'mac';
    if (/win/.test(source)) return 'win';
    if (/linux|x11|android/.test(source)) return 'linux';
    return null;
  })();

  const assets = {
    mac: {
      arm64: `${LATEST}/download/Lumomamto-${VERSION}-arm64.dmg`,
      x64: `${LATEST}/download/Lumomamto-${VERSION}-x64.dmg`,
    },
    win: {
      x64: `${LATEST}/download/Lumomamto-Setup-${VERSION}-x64.exe`,
      arm64: `${LATEST}/download/Lumomamto-Setup-${VERSION}-arm64.exe`,
    },
    linux: {
      x64: `${LATEST}/download/Lumomamto-${VERSION}-x86_64.AppImage`,
    },
  };

  const pickAsset = (os, arch) => {
    /* There is no Linux arm64 build; send those visitors to the release page. */
    if (os === 'linux' && arch === 'arm64') return LATEST;
    return assets[os]?.[arch] ?? (assets[os] ? Object.values(assets[os])[0] : LATEST);
  };

  const applyLinks = (arch) => {
    const fallback = (os) => (os === 'win' || os === 'linux' ? 'x64' : 'arm64');

    /* Per-OS cards always point at their own build. Only the visitor's own OS
       gets the architecture we could detect; other platforms keep a sane default. */
    document.querySelectorAll('[data-os-card]').forEach((card) => {
      const os = card.getAttribute('data-os-card');
      const link = card.querySelector('[data-download]');
      if (!os || !link || !assets[os]) return;
      const wanted = os === platform && arch ? arch : fallback(os);
      link.href = pickAsset(os, wanted);
    });

    /* Header and hero buttons follow the visitor's OS. */
    if (!platform || !assets[platform]) return;
    const target = pickAsset(platform, arch ?? fallback(platform));

    document.querySelectorAll('[data-download]').forEach((link) => {
      if (link.closest('[data-os-card]')) return;
      link.href = target;
    });

    const label = { mac: 'Download for Mac', win: 'Download for Windows', linux: 'Download for Linux' }[
      platform
    ];
    document.querySelectorAll('[data-download-label]').forEach((el) => {
      el.textContent = label;
    });

    /* Highlight the matching download card. */
    const card = document.querySelector(`[data-os-card="${platform}"]`);
    if (card) {
      document.querySelectorAll('[data-os-card]').forEach((other) => {
        other.classList.toggle('download-card--featured', other === card);
        const badge = other.querySelector('[data-os-badge]');
        if (badge) badge.hidden = other !== card;
        const button = other.querySelector('.btn');
        if (button) {
          button.classList.toggle('btn-primary', other === card);
          button.classList.toggle('btn-ghost', other !== card);
        }
      });
      card.querySelector('.btn')?.classList.remove('btn-ghost');
      card.querySelector('.btn')?.classList.add('btn-primary');
    }
  };

  if (platform) {
    applyLinks(null);
    document.documentElement.setAttribute('data-platform', platform);

    /* Refine only where it is unambiguous; defaults are the safe choice. */
    if (navigator.userAgentData?.getHighEntropyValues) {
      navigator.userAgentData
        .getHighEntropyValues(['architecture'])
        .then((values) => {
          const arch = /arm/.test(values.architecture ?? '') ? 'arm64' : 'x64';
          applyLinks(arch);
        })
        .catch(() => {});
    }
  }

  /* ---------- footer year ---------- */

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
})();
