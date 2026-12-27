function setButtonGroupState(
  buttons: NodeListOf<HTMLButtonElement>,
  key: 'pickAccent' | 'pickTexture' | 'pickBackground',
  currentValue: string,
): void {
  for (const btn of buttons) {
    const active = btn.dataset[key] === currentValue;
    btn.dataset['active'] = String(active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function syncButtonStates(panel: HTMLElement): void {
  const root = document.documentElement;
  const currentAccent = root.dataset['accent'] ?? 'crimson';
  const currentTexture = root.dataset['texture'] ?? 'mist';
  const currentBackground = root.dataset['background'] ?? 'plum';

  setButtonGroupState(
    panel.querySelectorAll<HTMLButtonElement>('[data-pick-accent]'),
    'pickAccent',
    currentAccent,
  );
  setButtonGroupState(
    panel.querySelectorAll<HTMLButtonElement>('[data-pick-texture]'),
    'pickTexture',
    currentTexture,
  );
  setButtonGroupState(
    panel.querySelectorAll<HTMLButtonElement>('[data-pick-background]'),
    'pickBackground',
    currentBackground,
  );
}

function bindAppearanceMenu(): void {
  const root = document.querySelector<HTMLElement>('[data-appearance-root]');
  const toggle = document.querySelector<HTMLButtonElement>('[data-appearance-toggle]');
  const panel = document.querySelector<HTMLElement>('[data-appearance-panel]');

  if (!root || !toggle || !panel || root.dataset['bound'] === 'true') return;
  root.dataset['bound'] = 'true';

  const setOpen = (open: boolean): void => {
    panel.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      syncButtonStates(panel);
    }
  };

  toggle.addEventListener('click', (event) => {
    event.stopPropagation();
    const isOpen = !panel.classList.contains('hidden');
    setOpen(!isOpen);
  });

  panel.addEventListener('click', (event) => {
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('button')
        : null;
    if (!target) return;

    const accent = target.dataset['pickAccent'];
    if (accent !== undefined) {
      document.documentElement.dataset['accent'] = accent;
      try {
        localStorage.setItem('accent', accent);
      } catch {
        return;
      }
      syncButtonStates(panel);
    }

    const texture = target.dataset['pickTexture'];
    if (texture !== undefined) {
      document.documentElement.dataset['texture'] = texture;
      try {
        localStorage.setItem('texture', texture);
      } catch {
        return;
      }
      syncButtonStates(panel);
    }

    const background = target.dataset['pickBackground'];
    if (background !== undefined) {
      document.documentElement.dataset['background'] = background;
      try {
        localStorage.setItem('background', background);
      } catch {
        return;
      }
      window.dispatchEvent(new CustomEvent('site:background-change'));
      syncButtonStates(panel);
    }
  });

  const onOutsideClick = (event: MouseEvent): void => {
    if (event.target instanceof Node && !root.contains(event.target)) {
      setOpen(false);
    }
  };

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  document.addEventListener('click', onOutsideClick);
  window.addEventListener('keydown', onKeydown);
  document.addEventListener(
    'astro:before-swap',
    () => {
      document.removeEventListener('click', onOutsideClick);
      window.removeEventListener('keydown', onKeydown);
      setOpen(false);
    },
    { once: true },
  );
}

export function initAppearanceMenu(): void {
  bindAppearanceMenu();
  document.addEventListener('astro:page-load', bindAppearanceMenu);
}
