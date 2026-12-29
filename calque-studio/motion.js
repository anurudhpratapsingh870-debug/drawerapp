function mountCalqueLanding(root, asset = path => path) {
const controller = new AbortController();
const { signal } = controller;
const $ = (selector) => root.querySelector(selector);
const tabs = [...root.querySelectorAll('[role=tab]')];
const directory = $('#directory');
const viewer = $('#viewer');
const screenEl = $('.screen');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width:760px)');
const ease = 'cubic-bezier(.23,1,.32,1)';

// Each image can be replaced independently when the product UI ships.
const scenes = {
  home: ['Workspace', 'Keep every part of the project together.', 'Recent Flora exhibition projects'],
  huddle: [
    'Huddle',
    'Gather ideas on sticky notes, run a timed workshop, and vote on what to try first.',
    'A brainstorming board for the Flora exhibition',
  ],
  atlas: [
    'Atlas',
    'Branch out from a central idea. Rearrange the map or switch to an outline to work through the details.',
    'A mind map of exhibition themes',
  ],
  trace: [
    'Trace',
    'Draw loose wireframes, sketch out a user journey, and leave notes right on the canvas.',
    'Desktop and mobile sketches for Flora',
  ],
  frame: [
    'Frame',
    'Design responsive screens, link them into a prototype, and inspect the code behind each component.',
    'Editing the Flora website',
  ],
  ai: ['Calque AI', 'Draft a diagram from a brief.', 'Prompt for an exhibition visitor journey'],
  flow: [
    'Flow',
    'Map each step in a process and simulate how long it takes to spot bottlenecks.',
    'Visitor journey through the collection',
  ],
  schema: [
    'Schema',
    'Diagram a system, edit its structure in code, and keep design decisions beside the architecture.',
    'The collection API and its data model',
  ],
  plan: [
    'Plan',
    'Move tasks across a board or lay them out on a timeline to see what needs to happen first.',
    'A timeline for opening the exhibition',
  ],
  deck: [
    'Deck',
    'Bring live boards into a presentation and zoom into the details as questions come up.',
    'A presentation about the form and motion of butterflies',
  ],
};
const order = Object.keys(scenes);
const src = (key) => {
  if (key === 'trace') return 'assets/trace-hero-checkout.jpg';
  if (key === 'huddle') return 'assets/huddle-hero-retro.jpg';
  return 'assets/' + (['home', 'ai'].includes(key) ? 'workspace-' : 'studio-') + key + '.jpg';
};
// Multi-scene & multi-shot live camera zoom reel strictly inside #preview .canvas.
const previewReels = {
  trace: [
    {
      label: 'Checkout Flow',
      src: 'assets/trace-hero-checkout.jpg',
      alt: 'Calque Trace Checkout Flow wireframe with Insight cluster, rough-ink flowchart, and React JSX Assistant',
      shots: [
        ['Full board', 0, 0, 1.01],
        ['Insight & flowchart', 12, 2, 1.48],
        ['Mobile & React JSX', -19, -8, 1.54],
      ],
    },
    {
      label: 'Vectorizer',
      src: 'assets/trace-vectorizer-storyboard.jpg',
      alt: 'Calque Trace Reference contour vectorizer, three storyboard frames, and Stroke & Fill inspector',
      shots: [
        ['Full studio', 0, 0, 1.01],
        ['Photo-to-vector trace', 21, 1, 1.54],
        ['Storyboards & ink style', -16, 2, 1.46],
      ],
    },
  ],
  huddle: [
    {
      label: 'Sprint Retro',
      src: 'assets/huddle-hero-retro.jpg',
      alt: 'Calque Huddle Sprint Retro board with Atelier velocity cards, voting columns, Priya cursor chat, and Calque Assistant',
      shots: [
        ['Full workshop', 0, 0, 1.01],
        ['Cards & dot-voting', 12, 2, 1.48],
        ['Tasks & Assistant', -19, -9, 1.54],
      ],
    },
    {
      label: 'Dark Rooms',
      src: 'assets/huddle-dark-obsidian.jpg',
      alt: 'Calque Huddle Dark Obsidian mode with live breakout rooms, 2x2 matrix winner, Planning Poker, and Q2 roadmap',
      shots: [
        ['Full obsidian board', 0, 0, 1.01],
        ['2×2 Matrix winner', 17, 1, 1.50],
        ['Poker & Q2 Roadmap', -18, -2, 1.52],
      ],
    },
  ],
};
const defaultShots = {
  frame: [['Full artboard', 0, 0, 1.01], ['Canvas focus', -4, -3, 1.24], ['Inspector detail', -14, 2, 1.32]],
  schema: [['System map', 0, 0, 1.01], ['Topology zoom', 8, 2, 1.30], ['Code & decisions', -10, -4, 1.32]],
  plan: [['Roadmap', 0, 0, 1.01], ['Timeline focus', -8, 1, 1.30], ['Task board', 10, -2, 1.28]],
  flow: [['Process flow', 0, 0, 1.01], ['Swimlane steps', 12, 1, 1.32], ['Bottleneck check', -10, -2, 1.30]],
  atlas: [['Mind map', 0, 0, 1.01], ['Central branches', 0, 6, 1.32], ['Outline context', -12, -2, 1.30]],
  deck: [['Live slides', 0, 0, 1.01], ['Board portal', -8, 1, 1.28], ['Presenter view', 8, -2, 1.28]],
};
const clamp = (value) => Math.max(0, Math.min(1, value));
const running = new WeakMap();

function renderImage(host, target, key, ready, overrideSrc, overrideAlt) {
  const failure = host.querySelector('.failure');
  const retry = failure.querySelector('button');
  const image = new Image();
  const missing = !scenes[key];
  running.set(host, image);
  host.setAttribute('aria-busy', 'true');
  failure.hidden = true;
  target.hidden = false;
  if (target.tagName === 'BUTTON') target.disabled = true;
  if (host === screenEl) zoom.disabled = true;
  function fail() {
    if (signal.aborted || running.get(host) !== image) return;
    host.setAttribute('aria-busy', 'false');
    target.hidden = true;
    failure.hidden = false;
    failure.querySelector('p').textContent = missing
      ? 'No preview selected. Start with Frame.'
      : 'The ' + scenes[key][0] + ' preview couldn’t load.';
    retry.textContent = missing ? 'Show Frame' : 'Retry';
    retry.onclick = () => (missing ? selectStudio('frame') : renderImage(host, target, key, ready, overrideSrc, overrideAlt));
    if (host === $('.screen')) pause();
  }
  if (missing) return fail();
  image.alt = overrideAlt || scenes[key][2];
  image.onload = () => {
    if (signal.aborted || running.get(host) !== image) return;
    target.querySelector('img')?.remove();
    target.prepend(image);
    if (target.tagName === 'BUTTON') target.disabled = false;
    host.setAttribute('aria-busy', 'false');
    if (host === screenEl) zoom.disabled = false;
    ready(image);
    schedule();
  };
  image.onerror = fail;
  image.src = asset(overrideSrc || src(key));
}

let activeStudioKey = null;
let reelVariant = 0;
let reelPlaying = !reduced.matches;
let reelProgress = 0;
let reelInView = false;
let reelRaf = 0;
let reelLastTs = 0;
let reelBar = null;
const REEL_CYCLE_MS = 13500;

function getActiveReelConfig(key) {
  const custom = previewReels[key];
  if (custom) return custom[reelVariant % custom.length];
  if (!key || !scenes[key]) return null;
  return {
    label: scenes[key][0],
    src: src(key),
    alt: scenes[key][2],
    shots: defaultShots[key] || [['Full preview', 0, 0, 1.01]],
  };
}

function applyPreviewCamera() {
  const img = $('.canvas > button img');
  const cfg = getActiveReelConfig(activeStudioKey);
  if (!img || !cfg) return;
  const allowZoom =
    !reduced.matches &&
    reelPlaying &&
    !viewer.open &&
    !( !edition && activeStudioKey === 'frame' && Number.parseFloat(preview?.style.getPropertyValue('--arrival') || '1') < 0.99 );
  if (!allowZoom) {
    if (reduced.matches || !reelPlaying) {
      img.style.transform = 'none';
      img.style.willChange = 'auto';
    }
    updateReelMeta(cfg, 0);
    return;
  }
  const shots = cfg.shots;
  const span = Math.max(0, Math.min(0.9999, reelProgress)) * shots.length;
  const idx = Math.min(shots.length - 1, Math.floor(span));
  const local = span - idx;
  const cur = shots[idx];
  const nxt = shots[Math.min(shots.length - 1, idx + 1)];
  const hold = 0.7;
  let x = cur[1], y = cur[2], s = cur[3];
  if (local <= hold) {
    const dt = local / hold;
    const wave = Math.sin(dt * Math.PI);
    s += (cur[3] <= 1.02 ? 0.03 : 0.045) * dt;
    x += (idx % 2 === 0 ? -0.6 : 0.6) * wave;
    y += -0.35 * wave;
  } else if (idx < shots.length - 1) {
    const t = clamp((local - hold) / (1 - hold));
    const e = t * t * (3 - 2 * t);
    x = cur[1] + (nxt[1] - cur[1]) * e;
    y = cur[2] + (nxt[2] - cur[2]) * e;
    s = cur[3] + (nxt[3] - cur[3]) * e;
  } else {
    const t = clamp((local - hold) / (1 - hold));
    const e = t * t * (3 - 2 * t);
    x = cur[1] * (1 - e);
    y = cur[2] * (1 - e);
    s = cur[3] + (1.02 - cur[3]) * e;
  }
  img.style.willChange = 'transform';
  img.style.transform = `translate3d(${x.toFixed(2)}%, ${y.toFixed(2)}%, 0) scale(${Math.max(1, Math.min(1.6, s)).toFixed(4)})`;
  updateReelMeta(cfg, idx);
}

function updateReelMeta(cfg, shotIdx) {
  if (!reelBar || !cfg) return;
  const meta = reelBar.querySelector('.preview-reel-meta');
  if (meta) {
    const num = String(shotIdx + 1).padStart(2, '0');
    const total = String(cfg.shots.length).padStart(2, '0');
    meta.textContent = `${num}/${total} · ${cfg.shots[shotIdx][0]}`;
  }
  const toggle = reelBar.querySelector('.preview-reel-toggle');
  if (toggle) {
    toggle.setAttribute('aria-label', reelPlaying ? 'Pause live zoom' : 'Play live zoom');
    toggle.setAttribute('aria-pressed', String(reelPlaying));
    toggle.textContent = reelPlaying ? 'Pause' : 'Play';
    toggle.disabled = reduced.matches;
  }
}

function renderReelBar() {
  if (!reelBar) return;
  const custom = previewReels[activeStudioKey];
  reelBar.replaceChildren();
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'preview-reel-toggle';
  toggle.onclick = (e) => {
    e.stopPropagation();
    if (reduced.matches) return;
    reelPlaying = !reelPlaying;
    applyPreviewCamera();
    kickReelLoop();
  };
  reelBar.append(toggle);
  if (custom) {
    const group = document.createElement('div');
    group.className = 'preview-reel-scenes';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', scenes[activeStudioKey][0] + ' scenes');
    custom.forEach((item, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preview-reel-scene';
      btn.textContent = item.label;
      btn.setAttribute('aria-pressed', String(i === reelVariant % custom.length));
      btn.onclick = (e) => {
        e.stopPropagation();
        reelVariant = i;
        reelProgress = 0;
        const target = $('.canvas > button');
        renderImage($('.canvas'), target, activeStudioKey, (img) => {
          if (!reduced.matches) img.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 240, easing: ease });
          applyPreviewCamera();
          kickReelLoop();
        }, item.src, item.alt);
        renderReelBar();
      };
      group.append(btn);
    });
    reelBar.append(group);
  }
  const meta = document.createElement('span');
  meta.className = 'preview-reel-meta';
  reelBar.append(meta);
  updateReelMeta(getActiveReelConfig(activeStudioKey), 0);
}

function tickReel(now) {
  reelRaf = 0;
  if (signal.aborted || !reelPlaying || !reelInView || document.visibilityState !== 'visible' || reduced.matches || viewer.open) return;
  const dt = Math.min(100, Math.max(0, now - reelLastTs));
  reelLastTs = now;
  const next = reelProgress + dt / REEL_CYCLE_MS;
  if (next >= 1 && previewReels[activeStudioKey]) {
    reelProgress = 0;
    reelVariant = (reelVariant + 1) % previewReels[activeStudioKey].length;
    const item = previewReels[activeStudioKey][reelVariant];
    renderImage($('.canvas'), $('.canvas > button'), activeStudioKey, (img) => {
      if (!reduced.matches) img.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 280, easing: ease });
      applyPreviewCamera();
      kickReelLoop();
    }, item.src, item.alt);
    renderReelBar();
    return;
  }
  reelProgress = next % 1;
  applyPreviewCamera();
  reelRaf = requestAnimationFrame(tickReel);
}

function kickReelLoop() {
  if (reelRaf || !reelPlaying || !reelInView || document.visibilityState !== 'visible' || reduced.matches || viewer.open) return;
  reelLastTs = performance.now();
  reelRaf = requestAnimationFrame(tickReel);
}

function selectStudio(key) {
  const open = $('.canvas button');
  if (scenes[key]) {
    activeStudioKey = key;
    reelVariant = 0;
    reelProgress = 0;
    const launch = root.querySelector('[data-launch]');
    if (launch) { launch.dataset.launch = key; launch.textContent = 'Open ' + scenes[key][0] + ' ↗'; }
    if (launch?.tagName === 'A') {
      const slug = ({trace:'sketch',huddle:'workshop',schema:'architect'})[key] || key;
      launch.href = localApp + '/app/' + slug;
    }
    for (const tab of tabs) {
      const active = tab.dataset.studio === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    $('#preview').setAttribute('aria-labelledby', 'tab-' + key);
    $('.caption h2').textContent = scenes[key][0];
    $('.caption p').textContent = scenes[key][1];
    open.dataset.open = key;
    open.setAttribute('aria-label', 'Enlarge ' + scenes[key][0] + ' preview');
  }
  const cfg = getActiveReelConfig(key);
  renderReelBar();
  renderImage($('.canvas'), open, key, (img) => {
    if (!reduced.matches) img.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 250, easing: ease });
    applyPreviewCamera();
    kickReelLoop();
  }, cfg?.src, cfg?.alt);
}
const edition = $('.page')?.dataset.edition;
const localApp = location.protocol === 'file:' ? 'http://localhost:3000' : location.origin;
if (root === document) {
  const workspace = $('.preview-open');
  workspace.removeAttribute('data-open');
  workspace.firstChild.textContent = 'Open workspace ';
  workspace.onclick = () => location.assign(localApp + '/app/home');
  const launch = document.createElement('a');
  launch.className = 'pill';
  launch.dataset.launch = 'frame';
  $('#studios > small').after(launch);
  for (const link of directory.querySelectorAll('[data-studio]')) link.href = localApp + '/' + link.dataset.studio;
}
for (const link of root.querySelectorAll('a[href="#workspace"]')) {
  link.href = localApp + '/app/home';
}
const first = edition || new URLSearchParams(location.search).get('studio') || 'frame';
selectStudio(tabs.some((tab) => tab.dataset.studio === first) ? first : null);
for (const tab of tabs) {
  tab.onclick = () => {
    selectStudio(tab.dataset.studio);
    $('#studios').scrollIntoView();
  };
}
directory.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link) return;
  directory.hidePopover();
  if (link.dataset.studio) selectStudio(link.dataset.studio);
});
function navigate(event, items, activate) {
  const index = items.indexOf(root.activeElement);
  const next = {
    ArrowRight: index + 1,
    ArrowDown: index + 1,
    ArrowLeft: index - 1,
    ArrowUp: index - 1,
    Home: 0,
    End: items.length - 1,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  const item = items[(next + items.length) % items.length];
  item.focus({ preventScroll: true });
  if (activate) item.click();
}
$('[role=tablist]').onkeydown = (event) => navigate(event, tabs, true);
directory.onkeydown = (event) => navigate(event, [...directory.children], false);
directory.addEventListener('toggle', (e) => {
  if (e.newState === 'open') directory.firstElementChild.focus({ preventScroll: true });
});
root.addEventListener('keydown', (event) => {
  if (viewer.open) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    directory.togglePopover();
  }
});
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('kbd').textContent = '⌘ K';

// The manual preview and timed film share a single scrubbable viewer.

const slider = $('.controls input');
const play = $('.toggle');
const zoom = $('.zoom');
let playing = false;
const intertitle = $('.intertitle');
const chapters = {
  home: ['One', 'workspace.', '35% 42%'],
  huddle: ['Gather', 'ideas.', '45% 55%'],
  atlas: ['Find', 'connections.', '50% 35%'],
  trace: ['Sketch', 'layouts.', '72% 58%'],
  frame: ['Design', 'screens.', '58% 57%'],
  ai: ['Describe', 'a journey.', '54% 60%'],
  flow: ['Map', 'each step.', '27% 52%'],
  schema: ['Model', 'the system.', '50% 28%'],
  plan: ['Plan', 'the launch.', '67% 60%'],
  deck: ['Present', 'your work.', '70% 48%'],
};
let timeline = [];
function resetShot() {
  for (const animation of timeline) animation.cancel();
  intertitle.hidden = true;
  timeline = [];
}
function directShot(image, key) {
  const [verb, subject, focus] = chapters[key];
  const timing = { duration: 4200, fill: 'both' };
  const camera = image.animate(
    reduced.matches
      ? [{ opacity: 1 }, { opacity: 1 }]
      : [
          { transform: 'scale(1.78)', transformOrigin: focus, offset: 0 },
          {
            transform: 'scale(1.5)',
            transformOrigin: focus,
            offset: 0.31,
            easing: 'cubic-bezier(.2,.8,.3,1)',
          },
          { transform: 'scale(1)', transformOrigin: focus, offset: 0.92 },
          { transform: 'scale(1)', transformOrigin: focus },
        ],
    timing,
  );
  timeline = [camera];
  if (!reduced.matches) {
    intertitle.hidden = false;
    intertitle.firstElementChild.textContent = verb;
    intertitle.lastElementChild.textContent = subject;
    timeline.push(
      intertitle.animate(
        [
          { clipPath: 'inset(0)', offset: 0 },
          { clipPath: 'inset(0)', offset: 0.21, easing: ease },
          { clipPath: 'inset(0 0 100% 0)', offset: 0.38 },
          { clipPath: 'inset(0 0 100% 0)' },
        ],
        timing,
      ),
    );
    [...intertitle.children].forEach((part, i) => {
      timeline.push(
        part.animate(
          [
            { transform: 'translateY(65%)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { delay: 80 * i, duration: 520, easing: ease, fill: 'both' },
        ),
      );
    });
  }
  camera.onfinish = () => {
    if (!viewer.open || !playing || timeline[0] !== camera) return;
    if (scene === order.length - 1) {
      pause();
      play.textContent = 'Replay';
    } else showScene(scene + 1);
  };
}
let scene = 0;
function pause() {
  playing = false;
  for (const animation of timeline) animation.pause();
  play.textContent = 'Play';
}
function setZoom(active) {
  screenEl.classList.toggle('zoomed', active);
  screenEl.scrollTo(0, 0);
  zoom.textContent = active ? 'Zoom out' : 'Zoom in';
}
function showScene(position) {
  resetShot();
  setZoom(false);
  scene = (position + order.length) % order.length;
  const key = order[scene];
  slider.value = scene;
  slider.setAttribute('aria-valuetext', scenes[key][0]);
  $('#viewer-title').textContent = scenes[key][0];
  renderImage(screenEl, $('.frame'), key, (img) => {
    if (!viewer.open || !playing) return;
    play.textContent = 'Pause';
    directShot(img, key);
  });
}
function openViewer(key, autoplay = false) {
  viewer.showModal();
  playing = autoplay;
  play.textContent = playing ? 'Pause' : 'Play';
  showScene(order.indexOf(key));
}
for (const button of root.querySelectorAll('[data-open]'))
  button.onclick = () => openViewer(button.dataset.open);
$('.watch').onclick = () => openViewer(edition || 'home', !edition);
$('.dismiss').onclick = () => viewer.close();
viewer.onclose = () => {
  pause();
  resetShot();
};
viewer.onclick = (e) => {
  if (e.target === viewer) viewer.close();
};
slider.oninput = () => {
  pause();
  showScene(+slider.value);
};
$('.prev').onclick = () => {
  pause();
  showScene(scene - 1);
};
$('.next').onclick = () => {
  pause();
  showScene(scene + 1);
};
play.onclick = () => {
  if (playing) return pause();
  playing = true;
  if (timeline.length && play.textContent !== 'Replay') {
    play.textContent = 'Pause';
    for (const animation of timeline) animation.play();
  } else showScene(play.textContent === 'Replay' ? 0 : scene);
};
zoom.onclick = () => {
  pause();
  resetShot();
  setZoom(!screenEl.classList.contains('zoomed'));
};
viewer.onkeydown = (e) => {
  if (e.target === slider || screenEl.classList.contains('zoomed')) return;
  if (e.key === 'ArrowRight') $('.next').click();
  if (e.key === 'ArrowLeft') $('.prev').click();
};

// Drive all depth layers from one animation frame, without taking over scrolling.
const stage = $('.stage');
const title = $('h1 span');
const script = $('h1 em');
const bloom = $('.bloom');
const insect = $('.butterfly');
const petal = $('.petal');
const preview = $('.canvas');
const workspace = $('.workspace-art button');
const story = $('.story');
const slides = [...root.querySelectorAll('.slides article')];
const papers = [[248,230,222],[230,227,247],[251,240,198]];
const stepper = [...root.querySelectorAll('.transport button')];
const status = $('.transport span');
const faqWing = $('.faq-heading img');
const closing = $('.finale img');
const still = matchMedia('(max-height:520px)');
const hand = document.createElementNS('http://www.w3.org/2000/svg','svg');
hand.classList.add('editor-hand');
hand.setAttribute('aria-hidden','true');
hand.setAttribute('viewBox','0 0 24 24');
hand.innerHTML = '<path d="M3 2 21 13l-8 1-4 8Z"/>';
preview.append(hand);
reelBar = document.createElement('div');
reelBar.className = 'preview-reel-bar';
reelBar.addEventListener('click', (e) => e.stopPropagation());
preview.append(reelBar);
if (typeof IntersectionObserver !== 'undefined') {
  const reelObs = new IntersectionObserver(([entry]) => {
    reelInView = entry.isIntersecting;
    if (reelInView) kickReelLoop();
  }, { threshold: 0.15 });
  reelObs.observe(preview);
  signal.addEventListener('abort', () => reelObs.disconnect());
} else {
  reelInView = true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') kickReelLoop();
}, { signal });
if ($('#sketch')) $('#sketch').onclick = () => selectStudio('trace');
let selected=0, pointerX=0, pointerY=0, mouseX=0, mouseY=0, queued=false;

const mix = (from,to,t) => from + (to-from)*t;
function ramp(from,to,value) {
  const t=clamp((value-from)/(to-from));
  return t*t*(3-2*t);
}
function present(position) {
  const current = Math.round(position);
  if (status.dataset.index !== String(current)) {
    selected=current;
    status.dataset.index=String(current);
    status.textContent='0'+(current+1)+' / 03';
    slides.forEach((slide,i)=>slide.setAttribute('aria-hidden',String(i!==current)));
  }
  const i=Math.min(1,Math.floor(position));
  const paper=papers[i].map((channel,k)=>mix(channel,papers[i+1][k],position-i));
  story.style.setProperty('--paper','rgb('+paper.join(' ')+')');
  slides.forEach((slide,index)=>{
    const d=position-index;
    slide.style.opacity=1-ramp(.18,.79,Math.abs(d));
    slide.firstElementChild.style.transform='translateX('+(-32*d)+'%)';
    slide.querySelector('em').style.transform='translateX('+(-23*d)+'%)';
    slide.lastElementChild.style.transform='translate3d('+d*15+'%,'+(-46*d)+'%,0) rotate('+(-32*d)+'deg) scale('+(1+.24*Math.abs(d))+')';
  });
}
stepper.forEach((control,i)=>control.onclick=()=>{
  const next=(selected+(i?1:2))%3;
  if(reduced.matches||still.matches) return present(next);
  const distance=story.offsetHeight-$('.cinema').offsetHeight;
  scrollTo({top:scrollY+story.getBoundingClientRect().top+distance*next/2,behavior:'smooth'});
});

function draw() {
  if (signal.aborted) return;
  queued=false;
  const storyBox=story.getBoundingClientRect();
  const height=innerHeight;
  if(!reduced.matches && !still.matches && storyBox.bottom>=0 && storyBox.top<=height) {
    const t=clamp(-storyBox.top/(storyBox.height-$('.cinema').offsetHeight));
    present(ramp(.07,.41,t)+ramp(.59,.93,t));
  }
  if(reduced.matches) {
    for(const el of [title,script,bloom,insect,petal,preview,workspace,faqWing,closing,$('.caption h2'),$('.caption p')])
      el.removeAttribute('style');
    hand.hidden=true;
    hand.style.display='none';
    return;
  }
  const top=stage.getBoundingClientRect();
  const image=$('.canvas > button').getBoundingClientRect();
  const x=image.x, y=image.y, w=image.width, h=image.height;
  const frame=!edition && $('.canvas > button').dataset.open==='frame' && w>0 && preview.getAttribute('aria-busy')==='false';
  const t=clamp(-top.top/top.height);
  const travel=ramp(.04,.955,t);
  const dock=frame?travel:0;
  const arc=Math.sin(Math.PI*dock);
  const leave=ramp(.72,.99,t);
  const handoff=ramp(.936,.998,t);
  pointerX+= (mouseX-pointerX)*.12;
  pointerY+= (mouseY-pointerY)*.12;
  if(Math.abs(mouseX-pointerX)+Math.abs(mouseY-pointerY)>.002) schedule();

  // Measure the untransformed photographic layer, then land it on the artboard.
  const bx=top.x+bloom.offsetLeft+bloom.offsetWidth/2;
  const by=top.y+bloom.offsetTop+bloom.offsetHeight/2;
  const size=mix(1,w*.363/bloom.offsetWidth,dock);
  const dx=(x+w*.618-bx)*dock+pointerX*12*(1-t);
  const dy=(y+h*.562-by)*dock-arc*height*.16+pointerY*8*(1-t);
  const trim=Math.max(0,bloom.offsetTop+bloom.offsetHeight-top.height);
  bloom.style.clipPath='inset(0 0 '+mix(trim+1,bloom.offsetHeight*.175,dock)+'px)';
  bloom.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+(-9*dock+arc*5)+'deg) scale('+size+')';
  bloom.style.opacity=1-(frame?handoff:ramp(.05,.58,t));
  const ix=top.x+insect.offsetLeft+insect.offsetWidth/2;
  const iy=top.y+insect.offsetTop+insect.offsetHeight/2;
  insect.style.transform='translate3d('+((x+w*.515-ix)*dock+arc*innerWidth*.16-pointerX*32)+'px,'+
    ((y+h*.37-iy)*dock+arc*height*.06-pointerY*20)+'px,0) rotate('+(31*dock-arc*38)+'deg) scale('+mix(1,w*.062/insect.offsetWidth,dock)+')';
  insect.style.opacity=bloom.style.opacity;
  if (edition) {
    const spin = ramp(0,1,t);
    const motion = {
      trace: 'translate('+(-28*spin)+'%,'+(29*spin)+'%) rotate('+(-29*spin)+'deg)',
      huddle: 'rotate('+(26*spin)+'deg) scale('+(1+.26*spin)+')',
      schema: 'perspective(1300px) rotateY('+(68*spin)+'deg) rotateX('+(-16*spin)+'deg)',
      frame: 'perspective(1100px) rotateX('+(51*spin)+'deg) rotateZ('+(14*spin)+'deg)',
      plan: 'translateY('+(-30*spin)+'%) rotateY('+(-38*spin)+'deg)',
      flow: 'translateX('+(18*Math.sin(t*5))+'%) rotate('+(-45*spin)+'deg)',
      atlas: 'scale('+(1+.38*spin)+') rotate('+(-17*spin)+'deg)',
      deck: 'rotate('+(54*spin)+'deg) translateY('+(spin*16)+'%)'
    };
    bloom.style.transform='translate3d('+pointerX*28+'px,'+(pointerY*20+t*height*.23)+'px,0) '+motion[edition];
    bloom.style.clipPath='none';
    bloom.style.opacity=1-ramp(.24,.78,t);
    preview.style.setProperty('--zoom',1+Math.pow(1-ramp(.12,.99,t),2)*.54);
  }
  title.style.transform='translate3d('+-18*t+'%,'+30*t+'%,0)';
  script.style.transform='translate3d('+22*t+'%,'+16*t+'%,0)';
  petal.style.transform='translate3d('+(pointerX*15+t*126)+'%,'+(pointerY*13-t*205)+'%,0) rotate('+t*166+'deg)';
  petal.style.opacity=1-ramp(.15,.65,t);
  $('.caption h2').style.transform = 'translateX('+((1-leave)*-4)+'%)';
  preview.style.setProperty('--arrival', frame?handoff:1);
  if(edition) preview.style.setProperty('--arrival',1);
  const captionIn=frame?ramp(.774,.916,t):1;
  $('.caption p').style.opacity=captionIn;
  $('.caption h2').style.opacity=compact.matches?captionIn:1;
  const enter=ramp(.35,.97,t);
  preview.style.clipPath='inset(0 '+(1-enter)*23+'% round 18px)';
  const drag=ramp(.35,.96,t);
  const inspect=ramp(height*.32,-h*.1,y);
  hand.style.display=frame?'block':'none';
  hand.style.opacity=ramp(.53,.8,t)*(1-inspect);
  hand.style.transform='translate('+w*(.84-.1*drag)+'px,'+h*(.78-.12*drag)+'px) scale('+(1-.18*arc)+')';

  const approach=ramp(height,0,$('#workspace').getBoundingClientRect().top);
  workspace.style.transform='rotateY('+(approach-1)*17+'deg) translateX('+(1-approach)*15+'%)';
  const fly=ramp(height,0,$('#faq').getBoundingClientRect().top);
  faqWing.style.transform='translate('+((1-fly)*-70)+'%,'+((1-fly)*90)+'%) rotate('+((1-fly)*-34)+'deg)';
  const end=ramp(height,height*.22,$('.finale').getBoundingClientRect().top);
  closing.style.transform='translateY('+((1-end)*23)+'%) rotate('+((1-end)*17)+'deg)';
}

function schedule() {
  if (!queued) requestAnimationFrame(draw);
  queued = true;
}
addEventListener('scroll', schedule, { passive: true, signal });
addEventListener('resize', schedule, {signal});
reduced.addEventListener('change', () => {
  if (viewer.open) {
    pause();
    resetShot();
  }
  schedule();
}, {signal});
stage.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || reduced.matches) return;
  mouseX = event.clientX / innerWidth - 0.5;
  mouseY = event.clientY / innerHeight - 0.5;
  schedule();
});
present(0);
stage.onpointerleave = () => {
  mouseX = mouseY = 0;
  schedule();
};
draw();

return () => {
  controller.abort();
  if (reelRaf) cancelAnimationFrame(reelRaf);
  pause();
  resetShot();
  viewer.close();
};
}
window.mountCalqueLanding = mountCalqueLanding;
if (document.currentScript?.hasAttribute('data-standalone')) mountCalqueLanding(document);

