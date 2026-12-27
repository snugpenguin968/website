const copyTimers = new WeakMap<HTMLElement, number>();
const flashTimers = new WeakMap<HTMLElement, number>();
let pendingFlashDelay: number | null = null;

function bindCopyButtons(): void {
  if (document.documentElement.dataset['copyBound'] === 'true') return;
  document.documentElement.dataset['copyBound'] = 'true';

  document.addEventListener('click', (event) => {
    const btn =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[data-copy-text]')
        : null;
    if (!btn) return;

    const text = btn.dataset['copyText'];
    if (!text) return;

    const showFeedback = (): void => {
      const existing = copyTimers.get(btn);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }

      const labelEl = btn.querySelector<HTMLElement>('[data-copy-label]');
      const feedbackEl = btn.querySelector<HTMLElement>('[data-copy-feedback]');
      const iconEl = btn.querySelector<HTMLElement>('[data-copy-icon]');

      if (labelEl) {
        if (labelEl.dataset['originalText'] === undefined) {
          labelEl.dataset['originalText'] = labelEl.textContent ?? '';
        }
        labelEl.textContent = 'Copied!';
      }
      if (feedbackEl) {
        feedbackEl.classList.remove('hidden');
      }
      if (iconEl) {
        const origIcon = iconEl.dataset['copyIcon'];
        if (origIcon) {
          iconEl.classList.remove(origIcon);
        }
        iconEl.classList.add('i-ri-check-line', 'text-[var(--c-accent)]');
      }

      const timer = window.setTimeout(() => {
        if (labelEl && labelEl.dataset['originalText'] !== undefined) {
          labelEl.textContent = labelEl.dataset['originalText'];
        }
        if (feedbackEl) {
          feedbackEl.classList.add('hidden');
        }
        if (iconEl) {
          iconEl.classList.remove('i-ri-check-line', 'text-[var(--c-accent)]');
          const origIcon = iconEl.dataset['copyIcon'];
          if (origIcon) {
            iconEl.classList.add(origIcon);
          }
        }
        copyTimers.delete(btn);
      }, 1600);

      copyTimers.set(btn, timer);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(showFeedback).catch(showFeedback);
    } else {
      showFeedback();
    }
  });
}

function highlightHashTarget(delayMs: number = 0): void {
  if (pendingFlashDelay !== null) {
    window.clearTimeout(pendingFlashDelay);
    pendingFlashDelay = null;
  }

  const rawHash = window.location.hash;
  if (!rawHash || rawHash.length <= 1) return;
  let id = rawHash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // keep raw id
  }

  const run = (): void => {
    const target = document.getElementById(id);
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const isOffscreen = rect.top < 80 || rect.bottom > window.innerHeight - 40;
    if (isOffscreen) {
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    const existing = flashTimers.get(target);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }

    target.classList.remove('search-target-flash');
    requestAnimationFrame(() => {
      void target.offsetWidth;
      target.classList.add('search-target-flash');
      const cleanup = window.setTimeout(() => {
        target.classList.remove('search-target-flash');
        flashTimers.delete(target);
      }, 1700);
      flashTimers.set(target, cleanup);
    });
  };

  if (delayMs > 0) {
    pendingFlashDelay = window.setTimeout(() => {
      pendingFlashDelay = null;
      run();
    }, delayMs);
  } else {
    run();
  }
}

function bindBackToTop(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-back-to-top]');
  if (!button) return;

  const updateVisibility = (): void => {
    const visible = window.scrollY > 300;
    button.classList.toggle('opacity-0', !visible);
    button.classList.toggle('pointer-events-none', !visible);
    button.classList.toggle('opacity-70', visible);
  };

  if (button.dataset['bound'] !== 'true') {
    button.dataset['bound'] = 'true';
    button.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    window.addEventListener('scroll', updateVisibility, { passive: true });
  }

  updateVisibility();
}

export function initPageEffects(): void {
  bindCopyButtons();
  bindBackToTop();
  highlightHashTarget(180);

  document.addEventListener('astro:page-load', () => {
    bindCopyButtons();
    bindBackToTop();
    highlightHashTarget(180);
  });
  window.addEventListener('hashchange', () => highlightHashTarget(0));
  window.addEventListener('site:highlight-target', () => highlightHashTarget(0));
}
