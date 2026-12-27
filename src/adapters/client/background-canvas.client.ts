const R180 = Math.PI;
const R90 = Math.PI / 2;
const R15 = Math.PI / 12;
const PLUM_INTERVAL_MS = 1000 / 50;
const FLOW_INTERVAL_MS = 1000 / 30;

let activeRafId: number | null = null;
let resizeTimer: number | null = null;
let cleanupListeners: (() => void) | null = null;

function stopAnimation(): void {
  if (activeRafId !== null) {
    cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (resizeTimer !== null) {
    window.clearTimeout(resizeTimer);
    resizeTimer = null;
  }
  if (cleanupListeners !== null) {
    cleanupListeners();
    cleanupListeners = null;
  }
}

function setupCanvas(canvas: HTMLCanvasElement): {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
} | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  return { ctx, width, height };
}

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function valueNoise3D(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = fade(x - xi);
  const yf = fade(y - yi);
  const zf = fade(z - zi);

  const c000 = hash3(xi, yi, zi);
  const c100 = hash3(xi + 1, yi, zi);
  const c010 = hash3(xi, yi + 1, zi);
  const c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1);
  const c101 = hash3(xi + 1, yi, zi + 1);
  const c011 = hash3(xi, yi + 1, zi + 1);
  const c111 = hash3(xi + 1, yi + 1, zi + 1);

  const x00 = lerp(c000, c100, xf);
  const x10 = lerp(c010, c110, xf);
  const x01 = lerp(c001, c101, xf);
  const x11 = lerp(c011, c111, xf);

  const y0 = lerp(x00, x10, yf);
  const y1 = lerp(x01, x11, yf);

  return lerp(y0, y1, zf);
}

function runPlum(canvas: HTMLCanvasElement, reducedMotion: boolean): void {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;

  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1100;
  const isUltrawide = width >= 1600;

  const minBranch = isMobile ? 24 : isTablet ? 48 : isUltrawide ? 86 : 74;
  const maxSteps = isMobile ? 220 : isTablet ? 650 : isUltrawide ? 1700 : 1350;
  const stepLen = isMobile ? 5.5 : isTablet ? 7.5 : isUltrawide ? 11 : 9.8;
  const midThreshold = isMobile ? 110 : isTablet ? 260 : 420;
  const midRate = isMobile ? 0.48 : isTablet ? 0.53 : 0.57;
  const lateRate = isMobile ? 0.36 : isTablet ? 0.43 : 0.47;

  const isDark = document.documentElement.classList.contains('dark');
  ctx.lineWidth = isMobile ? 0.9 : 1.05;
  ctx.strokeStyle = isDark
    ? isMobile
      ? 'rgba(223, 217, 206, 0.15)'
      : 'rgba(223, 217, 206, 0.22)'
    : isMobile
      ? 'rgba(35, 32, 28, 0.16)'
      : 'rgba(35, 32, 28, 0.24)';

  let steps: (() => void)[] = [];
  let prevSteps: (() => void)[] = [];

  const polar2cart = (x: number, y: number, r: number, theta: number): [number, number] => [
    x + r * Math.cos(theta),
    y + r * Math.sin(theta),
  ];

  const step = (
    x: number,
    y: number,
    rad: number,
    counter: { value: number } = { value: 0 },
  ): void => {
    if (counter.value >= maxSteps) return;
    const length = Math.random() * stepLen + (isMobile ? 1.4 : 2.2);
    counter.value += 1;

    const [nx, ny] = polar2cart(x, y, length, rad);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    const rad1 = rad + Math.random() * R15;
    const rad2 = rad - Math.random() * R15;

    if (nx < -120 || nx > width + 120 || ny < -120 || ny > height + 120) return;

    const rate =
      counter.value <= minBranch ? 0.84 : counter.value <= midThreshold ? midRate : lateRate;
    if (Math.random() < rate) steps.push(() => step(nx, ny, rad1, counter));
    if (Math.random() < rate) steps.push(() => step(nx, ny, rad2, counter));
  };

  const randomRange = (min: number, max: number): number =>
    min + Math.random() * (max - min);

  if (isMobile) {
    steps = [
      () => step(randomRange(0.2, 0.8) * width, -5, R90),
      () => step(randomRange(0.2, 0.8) * width, height + 5, -R90),
    ];
  } else if (isTablet) {
    steps = [
      () => step(randomRange(0.2, 0.8) * width, -5, R90),
      () => step(randomRange(0.2, 0.8) * width, height + 5, -R90),
      () => step(-5, randomRange(0.2, 0.8) * height, 0),
      () => step(width + 5, randomRange(0.2, 0.8) * height, R180),
    ];
  } else if (isUltrawide) {
    steps = [
      () => step(randomRange(0.08, 0.42) * width, -5, R90),
      () => step(randomRange(0.58, 0.92) * width, -5, R90),
      () => step(randomRange(0.08, 0.42) * width, height + 5, -R90),
      () => step(randomRange(0.58, 0.92) * width, height + 5, -R90),
      () => step(-5, randomRange(0.15, 0.45) * height, 0),
      () => step(-5, randomRange(0.55, 0.85) * height, 0),
      () => step(width + 5, randomRange(0.15, 0.45) * height, R180),
      () => step(width + 5, randomRange(0.55, 0.85) * height, R180),
    ];
  } else {
    steps = [
      () => step(randomRange(0.1, 0.45) * width, -5, R90),
      () => step(randomRange(0.55, 0.9) * width, -5, R90),
      () => step(randomRange(0.1, 0.45) * width, height + 5, -R90),
      () => step(randomRange(0.55, 0.9) * width, height + 5, -R90),
      () => step(-5, randomRange(0.2, 0.8) * height, 0),
      () => step(width + 5, randomRange(0.2, 0.8) * height, R180),
    ];
  }

  const observer = new MutationObserver(() => {
    startBackground();
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  cleanupListeners = () => {
    observer.disconnect();
  };

  if (reducedMotion) {
    for (let i = 0; i < 160 && steps.length > 0; i += 1) {
      prevSteps = steps;
      steps = [];
      for (const fn of prevSteps) {
        fn();
      }
    }
    return;
  }

  let lastTime = performance.now();

  const frame = (now: number): void => {
    if (now - lastTime >= PLUM_INTERVAL_MS) {
      lastTime = now;
      prevSteps = steps;
      steps = [];

      if (prevSteps.length === 0) {
        activeRafId = null;
        return;
      }

      for (const fn of prevSteps) {
        if (Math.random() < 0.5) {
          steps.push(fn);
        } else {
          fn();
        }
      }
    }
    activeRafId = requestAnimationFrame(frame);
  };

  activeRafId = requestAnimationFrame(frame);
}

function runDot(canvas: HTMLCanvasElement, reducedMotion: boolean): void {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;

  const spacing = width < 640 ? 28 : 24;
  const noiseScale = 0.0045;
  const amplitude = 12;
  const points: { readonly x: number; readonly y: number }[] = [];

  for (let x = -spacing; x <= width + spacing; x += spacing) {
    for (let y = -spacing; y <= height + spacing; y += spacing) {
      points.push({ x, y });
    }
  }

  let pointerX = -9999;
  let pointerY = -9999;

  const onPointerMove = (event: PointerEvent): void => {
    pointerX = event.clientX;
    pointerY = event.clientY;
  };
  const onPointerLeave = (): void => {
    pointerX = -9999;
    pointerY = -9999;
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  cleanupListeners = () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerleave', onPointerLeave);
  };

  const drawFrame = (timeSec: number): void => {
    ctx.clearRect(0, 0, width, height);

    for (const pt of points) {
      const n = valueNoise3D(pt.x * noiseScale, pt.y * noiseScale, timeSec * 0.35);
      const angle = n * Math.PI * 4;
      const dx = Math.cos(angle) * amplitude;
      const dy = Math.sin(angle) * amplitude;
      const px = pt.x + dx;
      const py = pt.y + dy;

      const dist = Math.hypot(px - pointerX, py - pointerY);
      const hoverBoost = dist < 140 ? (1 - dist / 140) * 0.28 : 0;
      const alpha = Math.min(0.6, 0.14 + n * 0.24 + hoverBoost);
      const radius = 1.15 + hoverBoost * 1.4;

      ctx.fillStyle = `rgba(136, 136, 136, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawFrame(0);
  if (reducedMotion) return;

  let lastTime = performance.now();
  const startTime = lastTime;

  const frame = (now: number): void => {
    if (now - lastTime >= FLOW_INTERVAL_MS) {
      lastTime = now;
      drawFrame((now - startTime) / 1000);
    }
    activeRafId = requestAnimationFrame(frame);
  };

  activeRafId = requestAnimationFrame(frame);
}

function drawPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  length: number,
  width: number,
  fillColor: string,
  strokeColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(
    -width * 0.95,
    -length * 0.32,
    -width * 0.85,
    -length * 0.92,
    -width * 0.22,
    -length * 1.02,
  );
  ctx.quadraticCurveTo(0, -length * 0.94, width * 0.22, -length * 1.02);
  ctx.bezierCurveTo(
    width * 0.85,
    -length * 0.92,
    width * 0.95,
    -length * 0.32,
    0,
    0,
  );
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.stroke();
  ctx.restore();
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  length: number,
  width: number,
  strokeColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -length * 0.35, -width * 0.65, -length * 0.8, 0, -length);
  ctx.bezierCurveTo(width * 0.65, -length * 0.8, width, -length * 0.35, 0, 0);
  ctx.strokeStyle = strokeColor;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -length * 0.08);
  ctx.lineTo(0, -length * 0.82);
  ctx.stroke();
  ctx.restore();
}

function runRose(canvas: HTMLCanvasElement, reducedMotion: boolean): void {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;

  const isDark = document.documentElement.classList.contains('dark');
  const fillColor = isDark ? 'rgba(24, 23, 21, 0.78)' : 'rgba(246, 243, 235, 0.78)';
  const strokeColor = isDark ? 'rgba(223, 217, 206, 0.24)' : 'rgba(35, 32, 28, 0.24)';
  const leafStrokeColor = isDark ? 'rgba(223, 217, 206, 0.16)' : 'rgba(35, 32, 28, 0.16)';
  const goldenAngle = 2.399963229728653;

  ctx.lineWidth = 0.85;

  interface RoseSpec {
    readonly cx: number;
    readonly cy: number;
    readonly radius: number;
    readonly phase: number;
    readonly petalCount: number;
  }

  const scale = Math.min(width, height);
  const baseRadius = Math.max(76, Math.min(165, scale * 0.21));
  const roses: readonly RoseSpec[] =
    width < 640
      ? [
          { cx: width * 0.08, cy: height * 0.14, radius: baseRadius * 0.88, phase: 0.3, petalCount: 28 },
          { cx: width * 0.92, cy: height * 0.86, radius: baseRadius * 0.95, phase: 1.4, petalCount: 30 },
        ]
      : [
          { cx: width * 0.07, cy: height * 0.18, radius: baseRadius * 1.05, phase: 0.25, petalCount: 34 },
          { cx: width * 0.93, cy: height * 0.22, radius: baseRadius * 0.9, phase: 1.15, petalCount: 30 },
          { cx: width * 0.1, cy: height * 0.86, radius: baseRadius * 0.88, phase: 2.05, petalCount: 30 },
          { cx: width * 0.91, cy: height * 0.84, radius: baseRadius * 1.1, phase: 0.8, petalCount: 36 },
        ];

  interface DrawStep {
    readonly run: () => void;
  }

  const queue: DrawStep[] = [];

  for (const rose of roses) {
    for (let l = 0; l < 3; l += 1) {
      const leafAngle = rose.phase + l * ((Math.PI * 2) / 3) + 0.4;
      const leafLen = rose.radius * 1.32;
      const leafWidth = rose.radius * 0.32;
      queue.push({
        run: () => drawLeaf(ctx, rose.cx, rose.cy, leafAngle, leafLen, leafWidth, leafStrokeColor),
      });
    }

    for (let i = rose.petalCount - 1; i >= 0; i -= 1) {
      const t = i / (rose.petalCount - 1);
      const angle = rose.phase + i * goldenAngle;
      const length = rose.radius * (0.18 + 0.82 * Math.sqrt(t));
      const petalWidth = length * (0.42 + 0.22 * t);
      const offsetDist = rose.radius * 0.06 * t;
      const px = rose.cx + Math.cos(angle - Math.PI / 2) * offsetDist;
      const py = rose.cy + Math.sin(angle - Math.PI / 2) * offsetDist;
      queue.push({
        run: () => drawPetal(ctx, px, py, angle, length, petalWidth, fillColor, strokeColor),
      });
    }
  }

  const observer = new MutationObserver(() => {
    startBackground();
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  cleanupListeners = () => {
    observer.disconnect();
  };

  if (reducedMotion) {
    for (const item of queue) {
      item.run();
    }
    return;
  }

  let cursor = 0;
  let lastTime = performance.now();

  const frame = (now: number): void => {
    if (now - lastTime >= PLUM_INTERVAL_MS) {
      lastTime = now;
      const batch = 2;
      for (let b = 0; b < batch && cursor < queue.length; b += 1) {
        const item = queue[cursor];
        if (item !== undefined) {
          item.run();
        }
        cursor += 1;
      }
      if (cursor >= queue.length) {
        activeRafId = null;
        return;
      }
    }
    activeRafId = requestAnimationFrame(frame);
  };

  activeRafId = requestAnimationFrame(frame);
}

function runParticle(canvas: HTMLCanvasElement, reducedMotion: boolean): void {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;

  const count = width < 640 ? 28 : 52;
  const linkDist = 120;
  const particles = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.45,
    vy: (Math.random() - 0.5) * 0.45,
    r: 1.1 + Math.random() * 1.1,
  }));

  const drawFrame = (): void => {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i += 1) {
      const a = particles[i];
      if (!a) continue;

      ctx.fillStyle = 'rgba(136, 136, 136, 0.32)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();

      for (let j = i + 1; j < particles.length; j += 1) {
        const b = particles[j];
        if (!b) continue;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < linkDist) {
          const alpha = (1 - dist / linkDist) * 0.16;
          ctx.strokeStyle = `rgba(136, 136, 136, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
  };

  drawFrame();
  if (reducedMotion) return;

  let lastTime = performance.now();

  const frame = (now: number): void => {
    if (now - lastTime >= FLOW_INTERVAL_MS) {
      lastTime = now;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      }
      drawFrame();
    }
    activeRafId = requestAnimationFrame(frame);
  };

  activeRafId = requestAnimationFrame(frame);
}

function startBackground(): void {
  stopAnimation();

  const wrapper = document.querySelector<HTMLElement>('[data-bg-wrapper]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-bg-canvas]');
  if (!wrapper || !canvas) return;

  const mode = document.documentElement.dataset['background'] ?? canvas.dataset['bgMode'] ?? 'none';
  const useRadialMask = mode === 'plum' || mode === 'rose';
  const maskValue = useRadialMask
    ? 'radial-gradient(circle, transparent 4%, black 78%)'
    : 'none';
  wrapper.style.maskImage = maskValue;
  wrapper.style.setProperty('-webkit-mask-image', maskValue);

  if (mode === 'none') {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    return;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (mode === 'plum') {
    runPlum(canvas, reducedMotion);
  } else if (mode === 'dot') {
    runDot(canvas, reducedMotion);
  } else if (mode === 'rose') {
    runRose(canvas, reducedMotion);
  } else if (mode === 'particle') {
    runParticle(canvas, reducedMotion);
  }
}

function handleResize(): void {
  if (resizeTimer !== null) {
    window.clearTimeout(resizeTimer);
  }
  resizeTimer = window.setTimeout(() => {
    startBackground();
  }, 220);
}

export function initBackgroundCanvas(): void {
  startBackground();
  document.addEventListener('astro:page-load', startBackground);
  document.addEventListener('astro:before-swap', stopAnimation);
  window.addEventListener('site:background-change', startBackground);
  window.addEventListener('resize', handleResize, { passive: true });
}
