function applyThemeClass(isDark: boolean): void {
  document.documentElement.classList.toggle('dark', isDark);
  try {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  } catch {
    return;
  }
}

function handleToggleClick(event: MouseEvent): void {
  const isCurrentlyDark = document.documentElement.classList.contains('dark');
  const nextDark = !isCurrentlyDark;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startViewTransition = (
    document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    }
  ).startViewTransition;

  if (!startViewTransition || prefersReducedMotion) {
    applyThemeClass(nextDark);
    return;
  }

  const x = event.clientX;
  const y = event.clientY;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const transition = startViewTransition.call(document, () => {
    applyThemeClass(nextDark);
  });

  transition.ready.then(() => {
    const clipPath = [
      `circle(0px at ${x}px ${y}px)`,
      `circle(${endRadius}px at ${x}px ${y}px)`,
    ];
    document.documentElement.animate(
      {
        clipPath: nextDark ? [...clipPath].reverse() : clipPath,
      },
      {
        duration: 400,
        easing: 'ease-in',
        pseudoElement: nextDark
          ? '::view-transition-old(root)'
          : '::view-transition-new(root)',
      },
    );
  });
}

function bindThemeToggles(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');
  for (const btn of buttons) {
    if (btn.dataset['bound'] === 'true') continue;
    btn.dataset['bound'] = 'true';
    btn.addEventListener('click', handleToggleClick);
  }
}

export function initThemeToggle(): void {
  bindThemeToggles();
  document.addEventListener('astro:page-load', bindThemeToggles);
}
