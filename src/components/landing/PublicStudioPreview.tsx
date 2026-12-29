import { useId, useState, type CSSProperties } from 'react';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight,
  Circle, CircleCheck, Columns3, Folder, GitBranch, Home, Inbox, Link2, PanelLeft,
  Search, Table2,
} from 'lucide-react';
import type { SubAppId } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS, SUB_APP_ORDER } from '../../utils/subAppEngine';
import { StudioSymbol } from '../icons/StudioSymbol';
import { VelumBrandMark } from '../icons/VelumIcons';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '../ui';

export function FoldedPreviewArt() {
  const id = useId();
  return (
    <svg className="public-preview-art" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0%" y1="60%" x2="100%" y2="35%">
          <stop offset="0%" stopColor="var(--velum-accent-brand)" stopOpacity=".15" />
          <stop offset="55%" stopColor="var(--studio-frame)" stopOpacity=".105" />
          <stop offset="100%" stopColor="var(--velum-accent-brand)" stopOpacity=".055" />
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        <path d="M-82 302 77 220 1409 0 1377 103 24 388Z" />
        <path d="M-24 272 87 111 559 -14 535 77 77 307Z" />
        <path d="M-40 374 311 169 1574 21 1549 117 25 453Z" />
        <path d="M1041 419 1107 340 1676 103 1593 253 1221 419Z" />
        <path d="M1221 419 1284 356 1601 229 1579 298 1334 433Z" />
      </g>
    </svg>
  );
}

const TASKS = [
  { id: 'WEB-10', title: 'Research and discovery', status: 'Done', start: 1, end: 5, tone: 'plan' },
  { id: 'WEB-11', title: 'Information architecture', status: 'Done', start: 8, end: 11, tone: 'plan' },
  { id: 'WEB-12', title: 'Interface design', status: 'In progress', start: 12, end: 18, tone: 'frame' },
  { id: 'WEB-13', title: 'Frontend development', status: 'Planned', start: 19, end: 25, tone: 'schema' },
  { id: 'WEB-14', title: 'Content and assets', status: 'Planned', start: 22, end: 26, tone: 'schema' },
  { id: 'WEB-15', title: 'Launch and post-launch', status: 'Planned', start: 29, end: 30, tone: 'flow' },
] as const;
type Task = (typeof TASKS)[number];

const PLAN_TABS = [
  { id: 'roadmap', label: 'Roadmap', icon: CalendarDays },
  { id: 'kanban', label: 'Kanban', icon: Columns3 },
  { id: 'dependencies', label: 'Dependencies', icon: Link2 },
  { id: 'table', label: 'Table', icon: Table2 },
] as const;

const STATUSES = ['Done', 'In progress', 'Planned'] as const;
const WEEK_DATES = ['Jun 1', 'Jun 8', 'Jun 15', 'Jun 22', 'Jun 29'];
const START_DATE = '2026-06-01';
const THREADS = [[0, 1], [1, 2], [2, 3], [3, 5], [4, 5]] as const;

function Status({ value }: { value: Task['status'] }) {
  const Icon = value === 'Done' ? CircleCheck : Circle;
  return <span className="public-preview-status" data-status={value}><Icon size={14} aria-hidden="true" />{value}</span>;
}

function PlanTaskButton({ task, selected, onSelect }: { task: Task; selected: boolean; onSelect: () => void }) {
  return (
    <Button variant="ghost" className="public-task-select" aria-pressed={selected} onClick={onSelect}>
      <ChevronRight size={13} aria-hidden="true" />
      <span className="public-task-id">{task.id}</span>
      <span className="truncate">{task.title}</span>
      <span className="sr-only">, {task.status}, June {task.start} to {task.end}</span>
    </Button>
  );
}

function PlanPreview() {
  const [taskId, setTaskId] = useState<string>('WEB-12');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const markerId = useId();
  return (
    <div className="public-plan-preview" data-sidebar-open={sidebarOpen}>
      <aside className="public-preview-sidebar" aria-label="Preview workspace">
        <div className="public-preview-workspace"><VelumBrandMark size={21} /> Calque</div>
        <div className="public-preview-sidebar-row"><Search size={14} /> Search <kbd>⌘ K</kbd></div>
        <div className="public-preview-sidebar-row"><Home size={14} /> Home</div>
        <div className="public-preview-sidebar-row"><Inbox size={14} /> Inbox</div>
        <p className="public-preview-side-heading">Studios</p>
        {SUB_APP_ORDER.map((app) => (
          <div key={app} className="public-preview-sidebar-row" aria-current={app === 'plan' ? 'true' : undefined}>
            <StudioSymbol studio={app} size={16} /> {SUB_APP_DEFINITIONS[app].name}
          </div>
        ))}
        <p className="public-preview-side-heading">Recent</p>
        <div className="public-preview-sidebar-row"><Folder size={14} /> Website launch</div>
      </aside>
      <div className="public-preview-content">
        <div className="public-preview-breadcrumb">
          <Button size="icon" variant="ghost" className="public-preview-sidebar-toggle" aria-label={sidebarOpen ? 'Collapse preview sidebar' : 'Expand preview sidebar'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}><PanelLeft size={15} /></Button>
          <StudioSymbol studio="plan" size={16} /> Plan <ChevronRight size={13} aria-hidden="true" /> Website launch
        </div>
        <div className="public-plan-main">
          <h2>Website launch</h2>
          <Tabs defaultValue="roadmap">
            <TabsList className="public-preview-mode-tabs" aria-label="Plan preview views">
              {PLAN_TABS.map(({ id, label, icon: Icon }) => <TabsTrigger key={id} value={id}><Icon size={15} aria-hidden="true" />{label}</TabsTrigger>)}
            </TabsList>
            <TabsContent value="roadmap">
              <div className="public-plan-dateline"><CalendarDays size={15} aria-hidden="true" /><time dateTime={START_DATE}>June 2026</time><span>Weeks</span></div>
              <div className="public-plan-roadmap" role="group" aria-label="Website launch timeline">
                <div className="public-plan-task-table">
                  <div className="public-plan-task-heading"><span>Task</span><span className="public-plan-status-column">Status</span></div>
                  {TASKS.map((task) => (
                    <div key={task.id} className="public-plan-task-row" data-selected={task.id === taskId}>
                      <PlanTaskButton task={task} selected={task.id === taskId} onSelect={() => setTaskId(task.id)} />
                      <span className="public-plan-status-column"><Status value={task.status} /></span>
                    </div>
                  ))}
                </div>
                <div className="public-plan-schedule">
                  <div className="public-plan-calendar" aria-hidden="true">{WEEK_DATES.map((date) => <span key={date}>{date}</span>)}</div>
                  <div className="public-plan-bars">
                    {TASKS.map((task) => (
                      <div key={task.id} className="public-plan-bar-row" data-selected={task.id === taskId}
                        style={{ '--start': task.start - 1, '--days': task.end - task.start + 1, '--bar-tone': `var(--studio-${task.tone})` } as CSSProperties}>
                        <Button variant="ghost" className="public-timeline-bar" aria-label={`${task.title}, June ${task.start} to ${task.end}, ${task.status}`} aria-pressed={task.id === taskId} onClick={() => setTaskId(task.id)} />
                      </div>
                    ))}
                    <svg className="public-plan-connectors" viewBox="0 0 350 216" preserveAspectRatio="none" aria-hidden="true">
                      <defs><marker id={markerId} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M1 1L4 2.5L1 4" fill="none" stroke="currentColor" /></marker></defs>
                      {THREADS.map(([from, to]) => {
                        const a = TASKS[from].end * 10;
                        const b = (TASKS[to].start - 1) * 10;
                        return <path key={`${from}-${to}`} d={`M${a} ${from * 36 + 18} h4 v${(to - from) * 36} H${b}`} markerEnd={`url(#${markerId})`} />;
                      })}
                    </svg>
                    <div className="public-plan-date-marker" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </TabsContent>
            <TabsContent value="kanban" className="public-plan-kanban">
              {STATUSES.map((status) => (
                <section key={status}>
                  <h3><Status value={status} /></h3>
                  {TASKS.filter((task) => task.status === status).map((task) => <PlanTaskButton key={task.id} task={task} selected={task.id === taskId} onSelect={() => setTaskId(task.id)} />)}
                </section>
              ))}
            </TabsContent>
            <TabsContent value="dependencies" className="public-plan-dependencies">
              {THREADS.map(([from, to]) => (
                <div key={`${from}-${to}`}>
                  <PlanTaskButton task={TASKS[from]} selected={TASKS[from].id === taskId} onSelect={() => setTaskId(TASKS[from].id)} />
                  <ArrowRight size={14} aria-label="blocks" />
                  <PlanTaskButton task={TASKS[to]} selected={TASKS[to].id === taskId} onSelect={() => setTaskId(TASKS[to].id)} />
                </div>
              ))}
            </TabsContent>
            <TabsContent value="table" className="public-plan-list">
              <table>
                <thead><tr><th scope="col">Task</th><th scope="col">Status</th><th scope="col">June dates</th></tr></thead>
                <tbody>{TASKS.map((task) => (
                  <tr key={task.id} data-selected={task.id === taskId}>
                    <td><PlanTaskButton task={task} selected={task.id === taskId} onSelect={() => setTaskId(task.id)} /></td>
                    <td><Status value={task.status} /></td>
                    <td className="tabular-nums">{task.start}–{task.end}</td>
                  </tr>
                ))}</tbody>
              </table>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

const DEMO_TITLES = {
  sketch: 'Checkout wireframe',
  workshop: 'Sprint retrospective',
  architect: 'Checkout architecture',
  frame: 'Checkout prototype',
  flow: 'Order fulfillment',
  atlas: 'Launch research',
  deck: 'Website launch review',
} satisfies Record<Exclude<SubAppId, 'plan'>, string>;

function TracePreview() {
  const [annotate, setAnnotate] = useState(false);
  const [revision, setRevision] = useState(0);
  return (
    <div className="public-demo">
      <div className="public-demo-controls">
        <Button size="sm" variant="secondary" aria-pressed={annotate} onClick={() => setAnnotate(!annotate)}>{annotate ? 'Hide annotations' : 'Show annotations'}</Button>
        <Button size="sm" variant="ghost" onClick={() => setRevision((value) => value + 1)}>Replay sketch</Button>
      </div>
      <div className="public-trace-canvas">
        <svg key={revision} role="img" aria-label="Rough sketch of a checkout page with cart, payment details, and order summary" viewBox="0 0 710 286">
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path pathLength="1" d="M96 39L604 36 606 249 95 252Z M96 67L605 64 M113 52h57 M552 50h32" />
            <path pathLength="1" d="M119 92L403 91 401 226 117 223Z M419 92L582 94 583 225 418 226Z" />
            <path pathLength="1" d="M136 136h58v32h-58z M207 145h152 M207 160h102 M136 186h58v26h-58z M207 192h145 M207 207h105 M438 142h119 M438 164h119 M437 192h127v17H437Z" />
          </g>
          <g fill="currentColor" fontSize="15"><text x="136" y="120">Your cart</text><text x="437" y="120">Order summary</text></g>
          {annotate && <g className="public-ink-notes" fill="var(--velum-accent-brand)" fontSize="16"><text x="26" y="21">Keep the cart visible</text><text x="508" y="278">Confirm total here</text><path pathLength="1" d="M179 19q36 4 40 56m-8-7 8 7 5-10M591 265q-30-5-34-34m-6 9 6-9 8 7" stroke="var(--velum-accent-brand)" fill="none" /></g>}
        </svg>
      </div>
    </div>
  );
}

const RETRO = [
  { title: 'Keep', prompt: 'Pair on tricky reviews', tone: 'plan' },
  { title: 'Change', prompt: 'Make handoffs explicit', tone: 'trace' },
  { title: 'Try', prompt: 'Share a weekly demo', tone: 'frame' },
] as const;

function HuddlePreview() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="public-demo">
      <div className="public-demo-controls"><p>Vote on the notes you want to discuss.</p></div>
      <div className="public-demo-lanes">
        {RETRO.map(({ title, prompt, tone }) => (
          <section key={title} style={{ '--demo-tint': `var(--studio-${tone}-soft)` } as CSSProperties}>
            <h3>{title}</h3><p>{prompt}</p>
            <Button variant="secondary" aria-pressed={selected.includes(title)} onClick={() => setSelected((value) => value.includes(title) ? value.filter((item) => item !== title) : [...value, title])}>
              {selected.includes(title) && <Check size={14} />}{selected.includes(title) ? 'Voted' : 'Vote'}
            </Button>
          </section>
        ))}
      </div>
    </div>
  );
}

function SchemaPreview() {
  return (
    <Tabs defaultValue="diagram" className="public-demo">
      <TabsList className="public-preview-mode-tabs" aria-label="Schema preview views"><TabsTrigger value="diagram">Diagram</TabsTrigger><TabsTrigger value="source">Mermaid source</TabsTrigger></TabsList>
      <TabsContent value="diagram" className="public-map-canvas">
        <div className="public-demo-process" aria-label="Checkout architecture"><span>Web storefront</span><ArrowRight size={18} /><span>Checkout API</span><ArrowRight size={18} /><span>Orders database</span></div>
      </TabsContent>
      <TabsContent value="source" className="public-demo-code"><pre>{'flowchart LR\n  storefront[Web storefront] --> checkout[Checkout API]\n  checkout --> orders[(Orders database)]'}</pre></TabsContent>
    </Tabs>
  );
}

const FRAME_STEPS = ['Cart', 'Delivery', 'Confirmation'];

function FramePreview() {
  const [screen, setScreen] = useState(0);
  return (
    <div className="public-demo">
      <div className="public-demo-controls"><p className="tabular-nums" aria-live="polite">Screen {screen + 1} of {FRAME_STEPS.length}</p></div>
      <div className="public-frame-artboards">
        {FRAME_STEPS.map((title, index) => (
          <section key={title} data-selected={index === screen}>
            <h3>{title}</h3>
            <p>{['Review items in your order.', 'Choose a delivery option.', 'Your order is ready.'][index]}</p>
            <Button variant={index === screen ? 'primary' : 'secondary'} aria-label={index === screen ? undefined : `Preview ${title}`}
              onClick={() => setScreen(index === screen ? (screen + 1) % FRAME_STEPS.length : index)}>
              {index !== screen ? 'Preview' : index === 2 ? 'Back to cart' : 'Continue'} <ArrowRight size={14} />
            </Button>
          </section>
        ))}
      </div>
    </div>
  );
}

function FlowPreview() {
  const [step, setStep] = useState(0);
  const [inStock, setInStock] = useState(true);
  const steps = ['Receive order', 'Check inventory', inStock ? 'Pack shipment' : 'Request replenishment', 'Notify customer'];
  return (
    <div className="public-demo">
      <div className="public-demo-controls">
        <Button size="sm" variant="secondary" onClick={() => setStep((step + 1) % steps.length)}>{step === steps.length - 1 ? 'Restart simulation' : 'Run next step'}</Button>
        <Button size="sm" variant="ghost" aria-pressed={inStock} onClick={() => { setInStock(!inStock); setStep(1); }}>In stock</Button>
      </div>
      <div className="public-process-board" aria-label="Order fulfilment process">
        <div className="public-process-lanes" aria-hidden="true"><span>Orders</span><span>Warehouse</span></div>
        <ol className="public-demo-flow public-process-route">
          {steps.map((title, index) => (
            <li key={index} aria-current={step === index ? 'step' : undefined} data-complete={index < step} data-step={index}>
              {index < step ? <CircleCheck size={16} /> : <Circle size={16} />}<span>{title}</span>
            </li>
          ))}
        </ol>
      </div>
      <span className="sr-only" aria-live="polite">{steps[step]}</span>
    </div>
  );
}

const ATLAS_BRANCHES = {
  Audience: ['Existing customers', 'New visitors', 'Support team'],
  Messaging: ['Positioning statement', 'Launch announcement', 'Product tour'],
  Channels: ['Website', 'Email', 'Customer community'],
};

function AtlasPreview() {
  const [branch, setBranch] = useState<keyof typeof ATLAS_BRANCHES>('Audience');
  return (
    <div className="public-demo">
      <div className="public-demo-controls"><p>Choose a branch to explore.</p></div>
      <div className="public-atlas-tree">
        <strong>Launch research</strong><GitBranch size={20} aria-hidden="true" />
        <div>{(Object.keys(ATLAS_BRANCHES) as (keyof typeof ATLAS_BRANCHES)[]).map((item) => <Button key={item} variant="secondary" aria-pressed={branch === item} onClick={() => setBranch(item)}>{item}</Button>)}</div>
        <ul aria-label={`${branch} topics`}>{ATLAS_BRANCHES[branch].map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
    </div>
  );
}

const DECK_SLIDES = [
  { title: 'Website launch', copy: 'A clearer path from first visit to checkout.' },
  { title: 'What we changed', copy: 'Simplified navigation and a shorter checkout flow.' },
  { title: 'What comes next', copy: 'Review feedback and prioritize the next release.' },
];

function DeckPreview() {
  const [slide, setSlide] = useState(0);
  return (
    <div className="public-demo">
      <div className="public-demo-controls">
        <Button size="icon" variant="ghost" aria-label="Previous slide" disabled={slide === 0} onClick={() => setSlide(slide - 1)}><ArrowLeft size={16} /></Button>
        <p className="tabular-nums" aria-live="polite">{slide + 1} / {DECK_SLIDES.length}</p>
        <Button size="icon" variant="ghost" aria-label="Next slide" disabled={slide === DECK_SLIDES.length - 1} onClick={() => setSlide(slide + 1)}><ArrowRight size={16} /></Button>
      </div>
      <div className="public-deck-demo-stage">
        <nav aria-label="Example slides">
          {DECK_SLIDES.map(({title}, index) => (
            <button type="button" key={title} aria-current={slide === index ? 'page' : undefined} onClick={() => setSlide(index)}>
              <span>{index + 1}</span>{title}
            </button>
          ))}
        </nav>
        <div key={slide} className="public-deck-slide" aria-live="polite" data-slide={slide}>
          <div><h3>{DECK_SLIDES[slide].title}</h3><p>{DECK_SLIDES[slide].copy}</p></div>
          <svg aria-hidden="true" viewBox="0 0 300 260" fill="none">
            <path d="M0 192 187 6h112v67L111 260H0z" fill="currentColor" opacity=".64" />
            <path d="M84 260 300 44v86L168 260z" fill="currentColor" opacity=".3" />
            <path d="m155 260 145-145v145z" fill="currentColor" opacity=".16" />
          </svg>
        </div>
      </div>
    </div>
  );
}

const DEMOS = {
  sketch: TracePreview, workshop: HuddlePreview, architect: SchemaPreview, frame: FramePreview,
  flow: FlowPreview, atlas: AtlasPreview, deck: DeckPreview,
};

export function PublicStudioPreview({ studio }: { studio: SubAppId }) {
  const name = SUB_APP_DEFINITIONS[studio].name;
  if (studio === 'plan') {
    return <div className="public-preview-window" data-testid="suite-preview-plan"><PlanPreview /></div>;
  }
  const Demo = DEMOS[studio];
  return (
    <div className="public-preview-window" data-testid={`suite-preview-${studio}`}>
      <div className="public-preview-breadcrumb">
        <StudioSymbol studio={studio} size={18} /> {name} <ChevronRight size={13} aria-hidden="true" /> {DEMO_TITLES[studio]}
      </div>
      <Demo />
    </div>
  );
}
