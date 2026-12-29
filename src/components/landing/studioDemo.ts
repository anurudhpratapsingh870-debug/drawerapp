// Paths use the 1080 x 675 design coordinates of the Flora interface renders.
const shots = {
  trace: ['Sketch a gesture', '#a65812', 'M117 219 Q249 164 400 225 T463 431 Q359 516 161 485 Q60 438 114 227 L137 206'],
  huddle: ['Vote on ideas', '#b33842', 'M223 250 Q270 161 447 236 T673 237 T871 263'],
  schema: ['Connect the collection API', '#3254cf', 'M542 184 C542 296 214 204 214 317 L214 461'],
  plan: ['Set a delivery window', '#138462', 'M524 366 H727'],
  frame: ['Select the image layer', '#714cea', 'M441 186 L828 125 L883 470 L495 530 Z'],
  flow: ['Follow the visitor journey', '#03788f', 'M239 345 C325 345 257 224 352 224 H823'],
  atlas: ['Expand a branch', '#b54e13', 'M542 186 C542 293 867 209 867 315 V461'],
  deck: ['Present the opening slide', '#aa235b', 'M91 157 C287 149 546 253 907 26'],
} as const;

export function attachDemo(root: ShadowRoot) {
  const panel = root.querySelector<HTMLElement>('.canvas')!;
  const launch = root.querySelector<HTMLElement>('[data-launch]')!;
  const slot = panel.querySelector('button')!;
  const control = document.createElement('button');
  control.className = 'text-link demo-play';
  launch.after(control);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox','0 0 1080 675');
  svg.setAttribute('aria-hidden','true');
  svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  slot.append(svg);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let visible = false;
  let played = '';
  function stop() {
    cancelAnimationFrame(frame);
    svg.replaceChildren();
    control.textContent = '▶ Play demo';
    control.onclick = play;
  }
  function play() {
    stop();
    const key = launch.dataset.launch as keyof typeof shots;
    if (!shots[key] || panel.getAttribute('aria-busy') === 'true' || slot.hidden) return;
    played = key;
    const [label, color, route] = shots[key];
    control.textContent = '■ Stop demo';
    control.onclick = stop;
    const line = !['deck','huddle','plan'].includes(key);
    svg.innerHTML = `
      <path d="${route}" fill="none" stroke="${line ? color : 'none'}" stroke-width="${key==='frame'?3:6}" stroke-linecap="round" stroke-linejoin="round"/>
      <g fill="${color}" stroke="white" stroke-width="2"></g>
      <g class="pointer" fill="${color}">
        <path d="M0 0 10 34 16 20 32 17Z" stroke="white" stroke-width="2"/>
        <circle r="16" fill="none" stroke="${color}" stroke-width="3"/>
      </g>
      <g transform="translate(30 594)">
        <rect width="300" height="54" rx="14" fill="#191922"/>
        <text x="18" y="33" fill="white" font-size="19" font-weight="550">${label}</text>
        <rect x="18" y="45" height="3" rx="1.5" fill="white"/>
      </g>`;
    const path = svg.querySelector('path')!;
    const length = path.getTotalLength();
    path.style.strokeDasharray = String(length);
    const marks = svg.querySelector('g')!;
    const pointer = svg.querySelector('.pointer')!;
    const start = performance.now();
    function tick(now: number) {
      const t = reduce.matches ? .83 : Math.min(1,(now-start)/4900);
      const p = Math.min(1, t/.75);
      const progress = p*p*(3-2*p);
      const point = path.getPointAtLength(progress*length);
      path.style.strokeDashoffset = String(length*(1-progress));
      pointer.setAttribute('transform', 'translate('+point.x+' '+point.y+')');
      pointer.querySelector('circle')!.setAttribute('opacity',String(Math.max(0,1-Math.abs(t-.76)*12)));
      svg.querySelector('rect:last-child')!.setAttribute('width',String(t*264));
      if (key==='plan') {
        marks.innerHTML = '<rect x="524" y="350" rx="8" width="'+(203*progress)+'" height="32"/>';
      } else if (key==='deck') {
        marks.innerHTML = '<rect x="222" y="98" width="820" height="456" rx="4" fill="none" stroke="'+color+'" stroke-width="5" opacity="'+progress+'"/>';
      } else if (key!=='trace') {
        const stops = key==='frame' ? [0,.265,.5,.765] : key==='huddle' ? [0,.5,1] : [0,1];
        marks.innerHTML = stops.filter(x=>x<=progress).map(x=>{
          const at = path.getPointAtLength(length*x);
          return '<circle cx="'+at.x+'" cy="'+at.y+'" r="'+(key==='huddle'?16:8)+'"/>';
        }).join('');
      }
      if (reduce.matches) return;
      if (t<1) frame=requestAnimationFrame(tick);
      else stop();
    }
    tick(start);
  }
  function sync() {
    if (panel.getAttribute('aria-busy')==='true' || slot.hidden) { stop(); return; }
    if (visible && !reduce.matches && played!==launch.dataset.launch) play();
  }
  const changes = new MutationObserver(sync);
  changes.observe(panel,{attributes:true,attributeFilter:['aria-busy']});
  const observer = new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.4;
    if (visible) sync();
    else stop();
  },{threshold:[0,.4]});
  stop();
  observer.observe(panel);
  reduce.addEventListener('change',stop);
  return () => {
    observer.disconnect();
    changes.disconnect();
    reduce.removeEventListener('change',stop);
    stop();
  };
}
