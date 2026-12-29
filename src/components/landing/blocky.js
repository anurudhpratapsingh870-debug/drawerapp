// Local pixel field for Frame. Coarse canvas pixels keep the render cost low on HiDPI screens.
export function mountBlocky(section) {
  const canvas = document.createElement('canvas');
  canvas.className = 'blocky';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  section.prepend(canvas);
  const colors = ['#e9e3ff', '#c4b3fe', '#9a78fb', '#6726f5'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, frame = 0, last = 0;
  let x = -2, y = -2;

  function draw(time) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (!reduced.matches) frame = requestAnimationFrame(draw);
    if (time && time - last < 66) return;
    last = time;
    const t = reduced.matches ? 0 : time * 0.00032;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < width; i++) {
      const u = i / width;
      const wave = .55 + .23 * Math.sin(u * 6 + t) + .09 * Math.cos(u * 13 - t);
      for (let j = 0; j < height; j++) {
        const v = j / height;
        const cursor = reduced.matches ? 0 : Math.max(0, 1 - Math.hypot(u - x, v - y) * 5);
        const grain = ((i * 71 + j * 97 + i * j * 31) % 113) / 113;
        const strength = 1 - Math.abs(v - wave) * 2.6 + cursor * .75 - grain * .58;
        if (strength < 0) continue;
        ctx.fillStyle = colors[Math.min(3, Math.floor(strength * 4))];
        ctx.fillRect(i, j, 1, 1);
      }
    }
  }
  function refresh() {
    cancelAnimationFrame(frame);
    draw(0);
  }
  function track(event) {
    const rect = section.getBoundingClientRect();
    x = (event.clientX - rect.left) / rect.width;
    y = (event.clientY - rect.top) / rect.height;
  }
  function leave() { x = y = -2; }
  const resize = new ResizeObserver(() => {
    const pitch = Math.max(16, section.clientWidth / 62);
    canvas.width = Math.ceil(section.clientWidth / pitch);
    canvas.height = Math.ceil(section.clientHeight / pitch);
    refresh();
  });
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  resize.observe(section);
  view.observe(section);
  const controller = new AbortController();
  const { signal } = controller;
  section.addEventListener('pointermove', track, { signal });
  section.addEventListener('pointerleave', leave, { signal });
  reduced.addEventListener('change', refresh, { signal });
  document.addEventListener('visibilitychange', refresh, { signal });
  return () => {
    controller.abort();
    view.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    canvas.remove();
  };
}
