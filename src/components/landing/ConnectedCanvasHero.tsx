import { useEffect, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Pause, Play } from 'lucide-react';
import type { SubAppId } from '../../types/excalidraw';
import { StudioSymbol } from '../icons/StudioSymbol';
import { Button } from '../ui';
import './connected-canvas.css';

const scenes = [
  { name: 'Sketch', studios: 'Trace', id: 'sketch', title: 'Draw the first idea', description: 'Sketch the identity for a night at the botanical gardens.' },
  { name: 'Gather', studios: 'Huddle', id: 'workshop', title: 'Make room for the team', description: 'Group ideas for the event and vote on a direction.' },
  { name: 'Plan', studios: 'Schema + Plan', id: 'plan', title: 'Give the idea structure', description: 'Map the ticketing system and schedule the launch.' },
  { name: 'Build', studios: 'Frame + Flow', id: 'frame', title: 'Design the experience', description: 'Build the event page and connect the RSVP flow.' },
  { name: 'Share', studios: 'Atlas + Deck', id: 'deck', title: 'Put the work in front of people', description: 'Connect the research and present the finished direction.' },
] as const satisfies readonly {name: string; studios: string; id: SubAppId; title: string; description: string}[];

function Leaves({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0 92Q20 45 14 0M14 53Q38 27 48 21M9 71Q-10 50-30 43" fill="none" stroke="currentColor" strokeWidth="2"/>
    <path d="M13 40Q-16 23 12 0Q31 20 13 40M22 47Q18 21 48 17Q46 40 22 47M5 68Q-22 75-34 39Q-9 40 5 68M4 83Q19 52 46 60Q33 86 4 83" fill="currentColor"/>
  </g>;
}

function GardenPrint({ texture }: { texture: string }) {
  return <g className="cc-print">
    <rect width="230" height="264" fill="var(--art-plum)"/>
    <circle cx="158" cy="129" r="49" fill="var(--art-apricot)"/>
    <path d="M0 221Q46 187 98 220T230 198V264H0Z" fill="var(--art-lilac)"/>
    <path d="M0 248Q79 215 142 240T230 225V264H0Z" fill="var(--art-paper)"/>
    <g color="var(--art-lime)"><Leaves x={80} y={115} scale={1.52}/></g>
    <g color="var(--art-coral)"><Leaves x={176} y={149} scale={.85}/></g>
    <text x="16" y="26" fill="var(--art-paper)" fontSize="9" letterSpacing="2.1">CALQUE BOTANICAL SOCIETY</text>
    <text x="15" y="64" fill="var(--art-paper)" fontFamily="Georgia, serif" fontStyle="italic" fontSize="43">Night</text>
    <text x="13" y="101" fill="var(--art-paper)" fontFamily="Georgia, serif" fontSize="42">Garden</text>
    <text x="15" y="249" fill="var(--art-ink)" fontSize="9" fontWeight="700" letterSpacing="1.5">AFTER HOURS · 14 JUNE</text>
    <rect width="230" height="264" fill={`url(#${texture})`} opacity=".84"/>
  </g>;
}

function CanvasArtwork({ scene }: { scene: number }) {
  const paper = useId();
  const dots = useId();
  const title = useId();
  const stage = scenes[scene];
  return <svg className="cc-art" viewBox="76 72 658 475" role="img" aria-labelledby={title}>
    <title id={title}>{stage.studios}: {stage.description}</title>
    <defs>
      <pattern id={paper} width="11" height="9" patternUnits="userSpaceOnUse"><path d="M1 2h1m6 3h1m-4 3h1" stroke="var(--art-ink)" strokeOpacity=".2"/><path d="M5 2h1m-5 5h1m8 1h1" stroke="var(--art-paper)" strokeOpacity=".52"/></pattern>
      <pattern id={dots} width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r=".85" fill="var(--art-ink)" opacity=".2"/></pattern>
    </defs>
    <g className="cc-paper">
      <rect x="102" y="112" width="600" height="385" rx="10" fill="var(--art-back)"/>
      <rect x="102" y="112" width="600" height="385" rx="10" fill={`url(#${dots})`}/>
      <path d="M102 131v-19h19m562 0h19v19m-600 347v19h19m562 0h19v-19" fill="none" stroke="var(--art-guide)"/>
    </g>
    <g className="cc-connected-path"><path pathLength="1" d="M168 312v48q0 10 10 10h45m403 16h40q10 0 10 10v28" fill="none" stroke="var(--art-guide)" strokeWidth="1.5" strokeDasharray="1" strokeLinecap="round"/></g>
    <g className="cc-notebook">
      <g transform="translate(88 167)">
        <rect width="159" height="165" rx="5" y="4" fill="var(--art-shadow)"/>
        <rect width="159" height="165" rx="5" fill="var(--art-paper)" stroke="var(--art-line)"/>
        <text x="14" y="22" className="cc-mono">TRACE / FIRST STUDY</text>
        <path d="M14 32h129" stroke="var(--art-line)"/>
        <path className="cc-ink-stroke" pathLength="1" d="M59 137q27-49 20-79m-2 42Q46 91 52 72q26 4 25 28Zm-2 15q34 3 40-25-30 1-40 25Zm5-37q16-17 7-37-18 14-7 37Z" fill="none" stroke="var(--art-plum)" strokeWidth="2" strokeLinecap="round"/>
        <path d="M106 54q14-3 18 8m-8-2 8 2 1-8" stroke="var(--art-coral)" strokeWidth="2" fill="none"/>
        <text x="23" y="145" fill="var(--art-ink)" fontFamily="Georgia, serif" fontStyle="italic" fontSize="12">open after dusk</text>
      </g>
    </g>
    <g className="cc-window">
      <rect x="220" y="110" width="415" height="322" rx="9" fill="var(--art-shadow)"/>
      <g transform="translate(0 -8)">
      <rect x="216" y="113" width="415" height="322" rx="8" fill="var(--art-paper)" stroke="var(--art-outline)"/>
      <path d="M216 144h415" stroke="var(--art-line)"/>
      <path d="m229 128 7-4 7 4-7 4Zm0 5 7 4 7-4" fill="none" stroke="var(--art-plum)" strokeWidth="1.4"/>
      <text x="252" y="133" fontSize="11" fontWeight="700">Night Garden</text>
      <text x="399" y="133" fontSize="10" className="cc-window-label">{stage.studios}</text>
      <rect x="566" y="120" width="53" height="17" rx="4" fill="var(--art-plum)"/>
      <text x="592" y="132" fill="var(--art-paper)" textAnchor="middle" fontSize="9">Share</text>
      <rect x="217" y="145" width="78" height="289" fill="var(--art-side)"/>
      <path d="M295 145v289" stroke="var(--art-line)"/>
      <text x="228" y="173" fontSize="9" fontWeight="700">PROJECT</text>
      {['Overview', 'Identity', 'Event page', 'Launch'].map((item, index) => <g key={item} transform={`translate(224 ${183+index*22})`}>
        {index === Math.min(scene,3) && <rect width="65" height="18" rx="3" fill="var(--art-lilac)"/>}
        <path d="M5 5h6v7H5Z" fill="none" stroke="var(--art-ink)" strokeWidth=".85"/>
        <text x="16" y="12" fontSize="8.5">{item}</text>
      </g>)}
      <rect x="296" y="145" width="334" height="289" fill={`url(#${dots})`}/>
      <g key={stage.id} className="cc-content"><StudioContent scene={scene} texture={paper}/></g>
      </g>
    </g>
    <g className="cc-timeline">
      <g transform="translate(486 397)">
        <rect x="3" y="4" width="220" height="109" rx="6" fill="var(--art-shadow)"/>
        <rect width="220" height="109" rx="6" fill="var(--art-paper)" stroke="var(--art-outline)"/>
        <text x="12" y="20" className="cc-mono">PLAN / OPENING NIGHT</text>
        <path d="M0 30h220M0 56h220M0 80h220M70 30v79m43-79v79m43-79v79m43-79v79" fill="none" stroke="var(--art-line)"/>
        <text x="12" y="46" fontSize="9">Identity</text><text x="12" y="71" fontSize="9">RSVP page</text><text x="12" y="96" fontSize="9">Launch</text>
        <rect className="cc-task" x="76" y="38" width="60" height="11" rx="2" fill="var(--art-lilac)"/>
        <rect className="cc-task cc-task-late" x="119" y="62" width="63" height="11" rx="2" fill="var(--art-lime)"/>
        <path d="m184 91 6-6 6 6-6 6Z" fill="var(--art-coral)"/>
      </g>
    </g>
  </svg>;
}

function StudioContent({ scene, texture }: { scene: number; texture: string }) {
  if (scene === 1) return <g>
    <text x="311" y="171" fontSize="11" fontWeight="700">What should opening night feel like?</text>
    {[
      { name: 'Arrival', notes: ['Lantern path', 'Dusk tickets'], fill: 'var(--art-lime)' },
      { name: 'In the garden', notes: ['Find night blooms', 'Listen to the field guide'], fill: 'var(--art-lilac)' },
    ].map(({name, notes, fill}, column) => <g key={name} transform={`translate(${318+column*150} 191)`}>
      <text fontSize="11" fontWeight="700">{name}</text>
      {notes.map((note,index) => <g key={note} transform={`translate(0 ${15+index*92})`}>
        <g className="cc-note" style={{ animationDelay: `${column*120+index*180}ms` }}>
          <rect width="134" height="76" fill={fill} stroke="var(--art-ink)" strokeOpacity=".25"/>
          <text x="10" y="23" fontSize="10">{note}</text>
          <circle cx="15" cy="60" r="3" fill="var(--art-plum)"/><circle cx="26" cy="60" r="3" fill="var(--art-coral)"/>
        </g>
      </g>)}
    </g>)}
  </g>;

  if (scene === 2) return <g>
    <text x="313" y="171" fontSize="11" fontWeight="700">Ticketing architecture</text>
    {['Event page', 'RSVP service', 'Guest list'].map((name,index)=><g key={name} transform={`translate(${308+index*106} 188)`}>
      <rect width="90" height="37" rx="4" fill={index===1 ? 'var(--art-lilac)' : 'var(--art-paper)'} stroke="var(--art-ink)"/>
      <text x="45" y="22" textAnchor="middle" fontSize="9">{name}</text>
      {index < 2 && <path className="cc-link" pathLength="1" d="M90 18h16m-4-4 4 4-4 4" fill="none" stroke="var(--art-plum)" strokeWidth="1.5"/>}
    </g>)}
    <rect x="306" y="251" width="312" height="164" rx="5" fill="var(--art-paper)" stroke="var(--art-line)"/>
    <text x="318" y="271" fontSize="11" fontWeight="700">Launch roadmap</text>
    <path d="M307 283h310M307 316h310M307 348h310M307 380h310m-211-96v131m58-131v131m60-131v131m60-131v131" stroke="var(--art-line)" fill="none"/>
    {['Sketch review','Registration','Guest email','Opening night'].map((name,index)=><g key={name} transform={`translate(318 ${290+index*32})`}>
      <text y="15" fontSize="9">{name}</text>
      {index===3 ? <path d="m267 10 8-8 8 8-8 8Z" fill="var(--art-coral)"/> :
        <rect className="cc-task" x={94+index*49} width="73" height="18" rx="3" fill={['var(--art-lilac)','var(--art-lime)','var(--art-apricot)'][index]}/>}
    </g>)}
  </g>;

  if (scene === 3) return <g>
    <text x="316" y="170" fontSize="10" fontWeight="700">Event page / Mobile</text>
    <g className="cc-assembly">
      <rect x="329" y="180" width="138" height="225" rx="6" fill="var(--art-paper)" stroke="var(--art-plum)" strokeWidth="2"/>
      <g transform="translate(337 189) scale(.53)"><GardenPrint texture={texture}/></g>
      <rect x="338" y="340" width="120" height="18" fill="var(--art-side)"/>
      <text x="344" y="352" fontSize="8">Saturday, 14 June · 8 PM</text>
      <rect x="338" y="371" width="120" height="25" rx="3" fill="var(--art-plum)"/>
      <text x="398" y="387" textAnchor="middle" fontSize="9" fill="var(--art-paper)">Reserve a place</text>
      {[329,467].flatMap(x=>[180,405].map(y=><rect key={x+y} x={x-3} y={y-3} width="6" height="6" fill="var(--art-paper)" stroke="var(--art-plum)"/>))}
    </g>
    <g transform="translate(488 214)">
      <text x="10" y="-12" fontSize="10" fontWeight="700">RSVP workflow</text>
      <path className="cc-link" pathLength="1" d="M17 19v128m0-72h39" stroke="var(--art-plum)" fill="none" strokeWidth="2"/>
      {['Submit RSVP','Seats left?','Send confirmation'].map((name,index)=><g key={name} transform={`translate(0 ${index*64})`}>
        <rect width="122" height="35" rx="4" fill={index===1?'var(--art-lilac)':'var(--art-paper)'} stroke="var(--art-ink)"/>
        <text x="10" y="22" fontSize="9">{name}</text>
      </g>)}
    </g>
  </g>;

  if (scene === 4) return <g>
    <g transform="translate(311 165)">
      <rect width="305" height="177" fill="var(--art-plum)" rx="4"/>
      <g transform="translate(164 4) scale(.64)"><GardenPrint texture={texture}/></g>
      <text x="15" y="28" fill="var(--art-apricot)" className="cc-mono">DECK / OPENING NIGHT</text>
      <text x="15" y="83" fill="var(--art-paper)" fontFamily="Georgia, serif" fontSize="35" fontStyle="italic">Night</text>
      <text x="15" y="115" fill="var(--art-paper)" fontFamily="Georgia, serif" fontSize="34">Garden</text>
      <text x="15" y="151" fill="var(--art-paper)" fontSize="10">14 June · Botanical gardens</text>
    </g>
    <path className="cc-link" pathLength="1" d="M374 387h158m-75 0v23" stroke="var(--art-plum)" fill="none" strokeWidth="1.5"/>
    <text x="313" y="364" fontSize="10" fontWeight="700">Atlas / Event research</text>
    {['Field notes','Garden after dark','Visitor routes'].map((name,index)=><g key={name} transform={`translate(${314+index*103} 375)`}>
      <rect width="93" height="24" rx="12" fill={index===1?'var(--art-lime)':'var(--art-paper)'} stroke="var(--art-ink)"/>
      <text x="46.5" y="15.5" textAnchor="middle" fontSize="9">{name}</text>
    </g>)}
  </g>;

  return <g>
    <rect x="317" y="165" width="280" height="246" fill="var(--art-side)" stroke="var(--art-line)"/>
    <text x="330" y="183" fontSize="9" fontWeight="700">Poster study</text>
    <g transform="translate(365 192) scale(.77)"><GardenPrint texture={texture}/></g>
    <path className="cc-ink-stroke" pathLength="1" d="M353 389q-35-16-20-46m-6 5 6-5 1 9" fill="none" stroke="var(--art-coral)" strokeWidth="2" strokeLinecap="round"/>
    <g transform="translate(549 367) rotate(-7)">
      <rect width="54" height="33" fill="var(--art-lime)" stroke="var(--art-ink)"/>
      <text x="7" y="14" fontSize="8" fontStyle="italic">Keep</text><text x="7" y="25" fontSize="8" fontStyle="italic">the moon</text>
    </g>
  </g>;
}

export function ConnectedCanvasHero({ onOpenWorkspace, onExplore }: {
  onOpenWorkspace: () => void;
  onExplore: (studio: SubAppId) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [scrolling, setScrolling] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduce, setReduce] = useState(false);
  const current = scenes[scene];
  const autoPlaying = playing && !scrolling;

  useEffect(() => {
    const element = track.current;
    const stage = panel.current;
    if (!element || !stage) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previousScroll = 0;
    let observing = false;

    const update = () => {
      frame = 0;
      const distance = element.offsetHeight - stage.offsetHeight;
      const top = element.getBoundingClientRect().top;
      const stickyTop = Number.parseFloat(getComputedStyle(stage).top) || 0;
      const progress = distance > 0 && !reducedMotion.matches
        ? Math.min(1, Math.max(0, (stickyTop - top) / distance))
        : 0;
      element.style.setProperty('--canvas-travel', String(progress));
      if (Math.abs(progress - previousScroll) > 0.008) {
        setScrolling(progress > 0.025);
        setScene(Math.min(scenes.length - 1, Math.floor(progress * scenes.length)));
        previousScroll = progress;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const syncMotion = () => { setReduce(reducedMotion.matches); schedule(); };
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting && !observing) {
        observing = true;
        window.addEventListener('scroll', schedule, { passive: true, capture: true });
        schedule();
      } else if (!entry.isIntersecting && observing) {
        observing = false;
        window.removeEventListener('scroll', schedule, true);
      }
    }, { threshold: .08 });
    observer.observe(element);
    reducedMotion.addEventListener('change', syncMotion);
    window.addEventListener('resize', schedule);
    syncMotion();
    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener('change', syncMotion);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!autoPlaying || !visible || reduce) return;
    const timer = window.setTimeout(() => setScene((index) => (index + 1) % scenes.length), 3400);
    return () => window.clearTimeout(timer);
  }, [scene, autoPlaying, visible, reduce]);

  return <div className="cc-track" ref={track}>
    <div className="cc-stage" ref={panel} data-visible={visible} data-scene={scene}>
      <div className="cc-main">
        <div className="cc-editorial">
          <h1 id="public-suite-heading"><span>From imagination</span><span>to extraordinary <em>work.</em></span></h1>
          <p>Sketch an idea, bring your team together and build the work in eight connected studios.</p>
          <div className="cc-actions">
            <Button size="lg" variant="primary" data-testid="suite-hero-cta-workspace" onClick={onOpenWorkspace}>
              Open workspace <ArrowRight size={16} aria-hidden="true"/>
            </Button>
            <a href="#studio-playground" onClick={() => onExplore(current.id)}>Explore the studios <ArrowDown size={14} aria-hidden="true"/></a>
          </div>
        </div>
        <div className="cc-visual"><CanvasArtwork scene={scene}/></div>
      </div>
      <div className="cc-footer">
        <div className="cc-scene-summary">
          <StudioSymbol studio={current.id} size={23}/>
          <div><strong>{current.title}</strong><span>{current.studios}</span></div>
        </div>
        <div className="cc-scene-controls" role="group" aria-label="Follow the Night Garden project">
          {scenes.map((chapter, index) => <button key={chapter.id} type="button" aria-pressed={scene === index}
            aria-label={`${chapter.name} · ${chapter.studios}`}
            onClick={() => { setScene(index); setPlaying(false); }}>
            {chapter.name}
          </button>)}
          <Button className="cc-play" size="icon" variant="ghost" onClick={() => { setPlaying(!autoPlaying); setScrolling(false); }}
            aria-label={autoPlaying ? 'Pause studio animation' : 'Play studio animation'}>
            {autoPlaying ? <Pause size={15} aria-hidden="true"/> : <Play size={15} aria-hidden="true"/>}
          </Button>
        </div>
      </div>
    </div>
  </div>;
}
