import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { SubAppId } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import { StudioSymbol } from '../icons/StudioSymbol';
import { Button } from '../ui';

const chapters = {
  sketch: ['Draw the route.', 'Sketch the peaks for a new hiking guide. Mark where the trail should start and finish.', 'Outline', 'Trail', 'Annotations'],
  workshop: ['Choose a direction.', 'Group ideas for the guide and vote on what hikers need most before leaving home.', 'Collect', 'Cluster', 'Vote'],
  plan: ['Set a launch date.', 'Schedule the fieldwork first. The map needs to be ready before the guide goes to print.', 'Tasks', 'Schedule', 'Dependencies'],
  architect: ['Map the system.', 'Follow a trail request from the guide to the service that returns the elevation profile.', 'Client', 'Service', 'Data'],
  flow: ['Test the detour.', 'Trace what happens when a trail closes. Send walkers to a safer route before they set off.', 'Trigger', 'Decision', 'Outcomes'],
  atlas: ['Connect the research.', 'Explore how field notes, trail conditions and transport links relate to the same mountain.', 'Topic', 'Branches', 'Sources'],
  frame: ['Build the guide.', 'Compose the route page around the terrain, then check how it fits on a phone.', 'Layout', 'Artwork', 'Mobile'],
  deck: ['Show the journey.', 'Bring the route, the research and the final design together for the launch presentation.', 'Cover', 'Route', 'Review'],
} as const;
const order = Object.keys(chapters) as SubAppId[];
const ridge = 'M0 185 71 115 102 131 187 37 208 61 233 47 319 153 364 110 450 177V260H0Z';

function Landscape({ sketch = false }: { sketch?: boolean }) {
  return <g className="lf-terrain">
    <rect width="450" height="260" fill={sketch ? 'var(--lf-paper)' : 'var(--lf-sky)'} />
    <circle cx="334" cy="65" r="37" fill="var(--lf-sun)" />
    <path d={ridge} fill={sketch ? 'none' : 'var(--lf-blue)'} stroke="var(--lf-blue)" strokeWidth="2" pathLength="1" className="lf-draw" />
    <path fill="var(--lf-paper)" d="M71 115 42 163 81 137 102 131 187 37 164 94 187 74 168 132 202 86 233 47 208 61 187 37 102 131Z"/>
    {Array.from({length:22},(_,i)=><path key={i} d={`M0 ${189+i*3} Q64 ${153+i*4} 105 ${168+i*3} T220 ${145+i*5} Q273 ${111+i*7} 346 ${168+i*4} T450 ${178+i*3}`} fill="none" stroke={sketch?'var(--lf-blue)':'var(--lf-sky)'} opacity={sketch?.35:.74} />)}
    <path d="M0 214Q120 157 236 205T450 178V260H0Z" fill="var(--lf-night)" />
    <path className="lf-draw lf-second" d="M120 260C113 218 308 243 256 211S155 193 224 164 177 142 189 112" pathLength="1" stroke="var(--lf-lime)" strokeWidth="5" fill="none" />
    <circle cx="189" cy="112" r="6" fill="var(--lf-lime)"/>
  </g>;
}

function Artboard({ id, part }: {id: SubAppId; part: number}) {
  const graph = id === 'atlas' || id === 'architect' || id === 'flow';
  const labels = id === 'atlas' ? ['Mt. Sora','Access','Terrain','Field notes','Bus 42','Ridge walk','May survey']
    : id === 'flow' ? ['Check trail','Open?','Start hike','Find detour']
    : ['Trail guide','Routes API','Elevation','Map tiles'];
  const points = id === 'atlas' ? [[265,160],[145,87],[380,89],[265,245],[71,176],[462,177],[420,267]]
    : [[83,155],[245,155],[442,90],[442,224]];
  return <svg className="lf-board" viewBox="0 0 530 320" aria-hidden="true" key={id}>
    {graph && <>
      {points.slice(1).map(([x,y],i)=>{
        const [sx,sy] = points[id==='atlas' ? (i<3?0:i-2) : (i===0?0:1)];
        if (part===0 || (part===1 && i>=(id==='atlas'?3:1))) return null;
        return <path key={i} className="lf-wire" pathLength="1" d={`M${sx} ${sy} C${(sx+x)/2} ${sy} ${(sx+x)/2} ${y} ${x} ${y}`} fill="none" stroke="var(--lf-blue)" strokeWidth="2"/>;
      })}
      {points.slice(0,part===0?1:part===1?id==='atlas'?4:2:points.length).map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}>
        <g className="lf-node" style={{'--i':i} as CSSProperties}>
          <rect x="-61" y="-23" width="122" height="46" rx={id==='atlas'?23:7} fill={i===0?'var(--lf-night)':i===2?'var(--lf-lime)':'white'} stroke="var(--lf-night)" />
          <text textAnchor="middle" y="5" fontWeight="600" fill={i===0?'white':'currentColor'}>{labels[i]}</text>
        </g>
      </g>)}
      {id==='flow' && part===2 && <g fontSize="13"><text x="317" y="101">Yes</text><text x="317" y="214">No</text></g>}
    </>}
    {id==='workshop' && ['Trail maps','Elevation','Offline guide','Bus times'].map((note,i)=>
      <g key={note} transform={`translate(${55+i%2*222} ${30+Math.floor(i/2)*139})`}>
        <g className="lf-note" style={{'--i':i} as CSSProperties}>
          <path d="M0 0H195V115H0Z" fill={['var(--lf-lime)','var(--lf-blush)','var(--lf-sky)','var(--lf-gold)'][i]}/>
          <text x="15" y="35" fontSize="21" fontWeight="600">{note}</text>
          {Array.from({length:[4,2,3,1][i]},(_,n)=><circle className="lf-vote" key={n} cx={22+n*19} cy="91" r="7" fill="var(--lf-night)"/>)}
        </g>
      </g>)}
    {id==='plan' && <>
      {[1,8,15,22].map((date,i)=><g key={date}><text x={165+i*90} y="35">Jun {date}</text><path d={`M${155+i*90} 10v290`} stroke="currentColor" opacity=".14"/></g>)}
      {['Field survey','Route map','Guide design','Print run'].map((task,i)=>
        <g key={task} transform={`translate(18 ${60+i*62})`}>
          <text y="24" fontWeight="600">{task}</text>
          <rect className="lf-bar" style={{'--i':i} as CSSProperties} x={145+i*77} width="108" height="36" rx="6" fill={['var(--lf-lime)','var(--lf-blue)','var(--lf-blush)','var(--lf-gold)'][i]}/>
          <text className="lf-vote" x={159+i*77} y="24" fill={i===1?'white':'currentColor'}>{['Complete','65%','Review','Jun 28'][i]}</text>
          {i<3 && part===2 && <path className="lf-wire" pathLength="1" d={`M${234+i*77} 36v23m-4-5 4 5 4-5`} stroke="currentColor" strokeWidth="2" fill="none"/>}
        </g>)}
    </>}
    {!graph && id!=='plan' && id!=='workshop' && <>
      <g transform="translate(40 30)">
        {id==='frame' && part===0 ? <g stroke="currentColor" fill="none"><rect width="450" height="260"/><path d="M0 0L450 260M0 260L450 0"/></g> : <Landscape sketch={id==='sketch'}/>}
        {id==='sketch' ? <g className="lf-vote"><text x="12" y="39" fontSize="20">Start here</text><path d="M82 45Q143 51 178 105l-15-6m15 6-1-15" fill="none" stroke="currentColor" strokeWidth="2"/></g>
          : <text className="lf-title" x="16" y="72" fontSize="68" fontWeight="700" letterSpacing="-5">Sora</text>}
        {id==='deck' && part===2 && <g className="lf-review">
          <rect width="450" height="260" fill="var(--lf-night)" />
          <g transform="translate(214 0) scale(.52 1)"><Landscape/></g>
          <g fill="white"><text x="19" y="44" fontSize="14">02 / ROUTE REVIEW</text><text x="19" y="114" fontSize="32" fontWeight="700">Sora ridge</text><text x="19" y="151" fontSize="19">8 km · 3 hours</text><text x="19" y="217" fill="var(--lf-lime)">Bus 42 to the trailhead</text></g>
        </g>}
        {id==='frame' && <g className="lf-vote"><rect width="450" height="260" stroke="var(--lf-blue)" strokeWidth="2" fill="none"/>{[0,450].flatMap(x=>[0,260].map(y=><rect key={x+y} x={x-5} y={y-5} width="10" height="10" stroke="var(--lf-blue)" fill="white"/>))}</g>}
      </g>
      {id==='frame' && <g className="lf-phone"><rect x="357" y="79" width="143" height="226" rx="15" fill="white" stroke="currentColor" strokeWidth="3"/><g transform="translate(364 88) scale(.285)"><Landscape/></g><text x="372" y="192" fontSize="20" fontWeight="700">Sora ridge</text><text x="372" y="217">8 km · 3 hr</text><rect x="371" y="247" width="114" height="36" rx="18" fill="var(--lf-lime)"/><text x="388" y="270">View trail</text></g>}
      {id==='deck' && part<2 && <text x="309" y="271" fill="white">A field guide  /  01</text>}
    </>}
    {id==='workshop' && <path className="lf-cursor" d="M418 208l12 35 6-14 15-4Z" fill="var(--lf-blue)" stroke="white" strokeWidth="2"/>}
    <g className="lf-marker" transform={`translate(${40+part*150} 310)`}><path stroke="var(--lf-blue)" strokeWidth="3" d="M0 0h150"/></g>
  </svg>;
}

function ContourPress() {
  const ink = useId();
  return <svg className="lf-press" viewBox="0 0 1500 850" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={ink} x1="0" y1="1" x2="1" y2=".2">
        <stop stopColor="var(--lf-sky)"/>
        <stop offset=".35" stopColor="var(--lf-blue)"/>
        <stop offset=".65" stopColor="var(--lf-violet)"/>
        <stop offset=".86" stopColor="var(--lf-coral)"/>
        <stop offset="1" stopColor="var(--lf-gold)"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke={`url(#${ink})`}>
      <g className="lf-strata">
        {Array.from({length:56},(_,i)=><path key={i} strokeWidth={i%9===0?2:1.1}
          d={`M-80 ${766+i*3} C 320 ${564+i*6} 584 ${969-i*5} ${767+i*4} ${476-i*5} S 1200 ${-105+i*9} 1600 ${-48+i*4}`}/>)}
      </g>
      <g className="lf-silk">
        {Array.from({length:38},(_,i)=><path key={i} strokeWidth={i%6===0?4:2}
          d={`M302 ${954+i*3} C 604 ${661+i*4} 838 ${682-i*7} 1013 ${441-i*4} S 1290 ${85+i*9} 1600 ${130+i*9}`}/>)}
      </g>
    </g>
  </svg>;
}

export function LaunchFilm({studio,onOpen}:{studio?:SubAppId;onOpen?:()=>void}) {
  const root = useRef<HTMLDivElement>(null);
  const [position,setPosition] = useState(0);
  const [manual,setManual] = useState<number>();
  const current = manual ?? position;
  const id = studio ?? order[current];
  const part = studio ? current : 2;
  const count = studio ? 3 : order.length;
  useEffect(()=>{
    const host = root.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    const update=()=>{
      frame=0;
      const box=host.getBoundingClientRect();
      const distance=box.height - (host.firstElementChild?.clientHeight ?? 0);
      if(reduced.matches || distance<10 || box.bottom<0 || box.top>innerHeight) return;
      const progress=Math.min(1,Math.max(0,(66-box.top)/distance));
      const value=progress*(count-.01);
      host.style.setProperty('--travel', String(progress));
      host.style.setProperty('--phase',String(value%1));
      setPosition(Math.floor(value));
    };
    const schedule=()=>{if(!frame) frame=requestAnimationFrame(update)};
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){document.addEventListener('scroll',schedule,true);schedule()}
      else document.removeEventListener('scroll',schedule,true);
    });
    observer.observe(host);
    window.addEventListener('resize',schedule);
    return ()=>{observer.disconnect();document.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule);cancelAnimationFrame(frame)};
  },[count]);
  useEffect(()=>setManual(undefined),[position,studio]);
  return <div className="lf-track" data-single={!!studio} ref={root}>
    <div className="lf-pin">
      <ContourPress />
      <div className="lf-script">
        <div className="lf-kicker"><span/> {studio?'Field study  /  Sora trail guide':'Calque Studio'}</div>
        {!studio && <>
          <h1 id="public-suite-heading"><span><b>Sketch it.</b></span><span><b>Ship it <em>together.</em></b></span></h1>
          <p className="lf-deck">Draw, plan, design and present in eight connected studios. Keep the whole project in one workspace.</p>
        </>}
        <div key={id} className="lf-caption">
          {studio ? <h2>{chapters[id][0]}</h2> : <strong><StudioSymbol studio={id} size={22}/>{SUB_APP_DEFINITIONS[id].name} &nbsp; / &nbsp; {chapters[id][0]}</strong>}
          {studio && <p>{chapters[id][1]}</p>}
        </div>
        {!studio && <div className="lf-actions"><Button variant="primary" size="lg" data-testid="suite-hero-cta-workspace" onClick={onOpen}>Open workspace <ArrowRight size={17}/></Button><a href="#studio-playground">Try the demos <ArrowDown size={15}/></a></div>}
      </div>
      <div className="lf-scene" data-id={id} data-part={part} onPointerMove={event=>{
        if(event.pointerType!=='mouse')return;
        const rect=event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--tilt',((event.clientX-rect.left)/rect.width-.5)*7+'deg');
      }} onPointerLeave={event=>event.currentTarget.style.removeProperty('--tilt')}>
        <div className="lf-sheet">
          <div className="lf-toolbar"><StudioSymbol studio={id} size={20}/>{SUB_APP_DEFINITIONS[id].name}<span>/</span> Sora trail guide <small>0{current+1} / 0{count}</small></div>
          <Artboard key={id+part} id={id} part={part}/>
        </div>
        {!studio && <div className="lf-ticket" key={id}><StudioSymbol studio={order[(current+1)%count]} size={24}/><div><small>Next in {SUB_APP_DEFINITIONS[order[(current+1)%count]].name}</small>{chapters[order[(current+1)%count]][0]}</div></div>}
      </div>
      <div className="lf-index" role="group" aria-label="Guide walkthrough">
        <Button variant="ghost" size="icon" aria-label="Previous scene" onClick={()=>setManual((current+count-1)%count)}><ChevronLeft size={18}/></Button>
        {Array.from({length:count},(_,i)=><button key={i} type="button" aria-pressed={current===i} aria-label={studio?chapters[id][2+i]:SUB_APP_DEFINITIONS[order[i]].name} onClick={()=>setManual(i)}>
          {!studio && <StudioSymbol studio={order[i]} size={21}/>}<span>{studio?chapters[id][2+i]:SUB_APP_DEFINITIONS[order[i]].name}</span>
        </button>)}
        <Button variant="ghost" size="icon" aria-label="Next scene" onClick={()=>setManual((current+1)%count)}><ChevronRight size={18}/></Button>
      </div>
    </div>
  </div>;
}
