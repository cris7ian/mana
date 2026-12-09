// A quiet wind through square tiles; the pointer lights them like a torch.
(() => {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector(".mana-grid");
  const context = canvas?.getContext("2d");
  if (!hero || !canvas || !context) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const tile = 32;
  const torchRadius = 190;
  let width = 0;
  let height = 0;
  let pointerX = -torchRadius;
  let pointerY = -torchRadius;
  let glowX = -torchRadius;
  let glowY = -torchRadius;
  let rippleX = -torchRadius;
  let rippleY = -torchRadius;
  let rippleStarted = -Infinity;
  let torch = 0;
  let torchTarget = 0;
  let frame = 0;
  let lastFrame = 0;
  let visible = false;
  let watcher = null;
  let nextWatch = 4500;

  function placeWatcher(time) {
    if (reducedMotion.matches || !width || !height || torchTarget === 0) return;
    const cols = Math.floor(width / tile);
    const rows = Math.floor(height / tile);
    if (cols < 8 || rows < 6) return;
    for (let attempt = 0; attempt < 18; attempt++) {
      const col = 1 + Math.floor(Math.random() * (cols - 4));
      const row = 1 + Math.floor(Math.random() * (rows - 2));
      const wx = (col + 1) * tile;
      const wy = (row + 0.5) * tile;
      const dist = Math.hypot(wx - glowX, wy - glowY);
      if (dist > torchRadius * 1.12 && dist < torchRadius * 1.9) {
        watcher = { col, row, born: time, duration: 2800 + Math.random() * 1800 };
        return;
      }
    }
  }

  function draw(time) {
    if (!width || !height) return;
    torch += reducedMotion.matches
      ? torchTarget - torch
      : (torchTarget - torch) * 0.16;
    if (reducedMotion.matches) {
      glowX = pointerX;
      glowY = pointerY;
    } else {
      glowX += (pointerX - glowX) * 0.22;
      glowY += (pointerY - glowY) * 0.22;
    }
    const radius = reducedMotion.matches
      ? torchRadius
      : torchRadius + Math.sin(time * 0.004) * 18;
    const rippleAge = time - rippleStarted;
    context.clearRect(0, 0, width, height);

    if (torch > 0.001) {
      const glow = context.createRadialGradient(
        glowX,
        glowY,
        0,
        glowX,
        glowY,
        radius,
      );
      glow.addColorStop(0, `rgba(67, 162, 255, ${0.2 * torch})`);
      glow.addColorStop(1, "rgba(67, 162, 255, 0)");
      context.fillStyle = glow;
      context.fillRect(glowX - radius, glowY - radius, radius * 2, radius * 2);
    }

    for (let y = 0; y < height; y += tile) {
      for (let x = 0; x < width; x += tile) {
        const centerX = x + tile / 2;
        const centerY = y + tile / 2;
        // Offset sine waves produce diagonal, drifting bands instead of a blinking grid.
        const wave = Math.sin(
          centerX * 0.017 + centerY * 0.027 - time * 0.0012,
        );
        const eddy = Math.sin(
          centerY * 0.019 - centerX * 0.009 + time * 0.00055,
        );
        const wind = Math.max(0, (wave + eddy + 0.4) / 2.4) ** 2;
        const distance = Math.hypot(centerX - glowX, centerY - glowY);
        const core = Math.max(0, 1 - distance / radius) ** 2;
        const flicker = reducedMotion.matches
          ? 1
          : 0.87 + 0.13 * Math.sin(time * 0.015 - distance * 0.065);
        let ripple = 0;
        if (!reducedMotion.matches && rippleAge >= 0 && rippleAge < 900) {
          const fromRipple = Math.hypot(centerX - rippleX, centerY - rippleY);
          ripple =
            Math.exp(-(((fromRipple - rippleAge * 0.23) / 22) ** 2)) *
            (1 - rippleAge / 900) *
            0.38;
        }
        const light = torch * (core * flicker + ripple);
        const seed =
          Math.sin((x / tile + 1) * 127.1 + (y / tile + 1) * 311.7) *
          43758.5453;
        const grain = seed - Math.floor(seed);
        const fill = 0.025 + wind * 0.17 + grain * 0.105 + light * 0.72;

        context.fillStyle = `rgba(76, 157, 247, ${fill})`;
        context.fillRect(x, y, tile, tile);
      }
    }

    // Just outside the torchlight, something occasionally watches and vanishes if approached.
    if (!reducedMotion.matches && time > 0) {
      if (!watcher && torch > 0.35 && time > nextWatch) {
        placeWatcher(time);
        nextWatch = time + 11000 + Math.random() * 6000;
      }
      if (watcher) {
        const age = time - watcher.born;
        const wx = (watcher.col + 1) * tile;
        const wy = (watcher.row + 0.5) * tile;
        const dist = Math.hypot(wx - glowX, wy - glowY);
        if (age >= watcher.duration || dist < torchRadius * 0.94 || torch < 0.05) {
          watcher = null;
        } else {
          const fade = Math.sin((age / watcher.duration) * Math.PI);
          const alpha = 0.28 * fade;
          context.fillStyle = `rgba(176, 154, 255, ${alpha})`;
          context.fillRect(watcher.col * tile + 10, watcher.row * tile + 13, 12, 5);
          context.fillRect((watcher.col + 2) * tile + 10, watcher.row * tile + 13, 12, 5);
        }
      }
    }
  }

  function animate(time) {
    if (reducedMotion.matches || document.hidden || !visible) {
      frame = 0;
      draw(0);
      return;
    }
    frame = requestAnimationFrame(animate);
    if (time - lastFrame < 32) return;
    lastFrame = time;
    draw(time);
  }

  function setMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (reducedMotion.matches || document.hidden || !visible) {
      draw(0);
    } else {
      frame = requestAnimationFrame(animate);
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    draw(reducedMotion.matches ? 0 : performance.now());
  }

  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const bounds = canvas.getBoundingClientRect();
    pointerX = event.clientX - bounds.left;
    pointerY = event.clientY - bounds.top;
    const now = performance.now();
    if (torchTarget === 0) {
      glowX = pointerX;
      glowY = pointerY;
    }
    if (
      now - rippleStarted > 180 &&
      Math.hypot(pointerX - rippleX, pointerY - rippleY) > 40
    ) {
      rippleX = pointerX;
      rippleY = pointerY;
      rippleStarted = now;
    }
    torchTarget = 1;
    if (reducedMotion.matches) draw(0);
  });
  hero.addEventListener("pointerleave", () => {
    torchTarget = 0;
    if (reducedMotion.matches) draw(0);
  });
  reducedMotion.addEventListener("change", setMotion);
  document.addEventListener("visibilitychange", setMotion);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    setMotion();
  }).observe(hero);
  setMotion();
})();
