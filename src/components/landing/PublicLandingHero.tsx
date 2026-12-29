import { useState, type ReactNode } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, CornerDownRight } from 'lucide-react';
import type { SubAppId } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import { playTactileSound } from '../../utils/tactileSound';
import { StudioSymbol } from '../icons/StudioSymbol';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '../ui';
import { FoldedPreviewArt, PublicStudioPreview } from './PublicStudioPreview';
import planDesignReference from '../../../docs/design/calque-concepts/v2/Plan.png?url';
import { LaunchFilm } from './LaunchFilm';
import { ConnectedCanvasHero } from './ConnectedCanvasHero';
import '../../styles/launch-film.css';

interface SuiteHeroProps {
  onOpenWorkspace: () => void;
  onExplore: (studio: SubAppId) => void;
  onLaunch: (studio: SubAppId) => void;
}

const journey = [
  { id: 'sketch', title: 'Sketch an idea', note: 'Draw rough concepts, annotate them and see how the pieces fit.', handoff: 'Bring the sketch into a workshop.' },
  { id: 'workshop', title: 'Find the strongest direction', note: 'Cluster ideas and give the group a simple way to vote.', handoff: 'Turn the ideas with the most votes into tasks.' },
  { id: 'plan', title: 'Turn ideas into a roadmap', note: 'Give the work a sequence, a deadline and a clear path to delivery.', handoff: 'Open Frame when it’s time to design the interface.' },
  { id: 'frame', title: 'Design the experience', note: 'Build responsive screens and test how they behave as a prototype.', handoff: 'Map the operational process behind the screens.' },
  { id: 'flow', title: 'Model the process', note: 'Trace who does what, test decision paths and find bottlenecks.', handoff: 'Promote process steps into an architecture diagram.' },
  { id: 'architect', title: 'See the system behind it', note: 'Map services and their relationships in a shared technical diagram.', handoff: 'Carry the system into Atlas to explore its relationships.' },
  { id: 'atlas', title: 'Connect what you’ve learned', note: 'Explore relationships and attach context to each branch as you go.', handoff: 'Embed the board in a presentation.' },
  { id: 'deck', title: 'Present the work', note: 'Build the story around live boards so people can explore the evidence.', handoff: 'Return to the sketch and start a new iteration.' },
] as const;

export function PublicSuiteHero({ onOpenWorkspace, onExplore, onLaunch }: SuiteHeroProps) {
  const [studio, setStudio] = useState<SubAppId>('sketch');
  const index = journey.findIndex((step) => step.id === studio);
  const step = journey[index];
  const previous = journey[(index + journey.length - 1) % journey.length];
  const next = journey[(index + 1) % journey.length];

  return (
    <section className="public-suite-hero suite-journey" aria-labelledby="public-suite-heading">
      <ConnectedCanvasHero onOpenWorkspace={onOpenWorkspace} onExplore={setStudio} />
      <Tabs id="studio-playground" className="suite-journey-body" value={studio} onValueChange={(value) => setStudio(value as SubAppId)} data-testid="suite-hero-stage">
        <TabsList className="suite-journey-tabs" aria-label="Project workflow studios">
          {journey.map(({id}, position) => (
            <TabsTrigger value={id} key={id} data-testid={`suite-hero-tab-${id}`} data-completed={position < index}>
              <StudioSymbol studio={id} size={22} />
              <span>{SUB_APP_DEFINITIONS[id].name}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {journey.map(({id}) => (
          <TabsContent value={id} key={id} className="suite-journey-stage" data-studio={id} aria-label={`${SUB_APP_DEFINITIONS[id].name} interactive example`}>
            {studio === id && (
              <div className="suite-journey-frame">
                <aside className="suite-journey-context">
                  <div className="suite-journey-counter"><span>Explore the workflow</span><span>{String(index + 1).padStart(2,'0')} / 08</span></div>
                  <div className="suite-journey-copy">
                    <StudioSymbol studio={id} size={32} />
                    <h2>{step.title}</h2>
                    <p>{step.note}</p>
                    <Button variant="ghost" onClick={() => onExplore(id)}>Explore {SUB_APP_DEFINITIONS[id].name} <ArrowDownRight size={16} aria-hidden="true" /></Button>
                  </div>
                  <div className="suite-journey-handoff">
                    <CornerDownRight size={21} aria-hidden="true" />
                    <div>
                      <span>Next · {SUB_APP_DEFINITIONS[next.id].name}</span>
                      <p>{step.handoff}</p>
                    </div>
                  </div>
                </aside>
                <div className="suite-journey-preview">
                  <div className="suite-journey-demo"><PublicStudioPreview studio={id} /></div>
                  <div className="suite-journey-controls">
                    <Button size="sm" variant="secondary" data-testid="suite-hero-stage-launch" onClick={() => onLaunch(id)}>Open {SUB_APP_DEFINITIONS[id].name}</Button>
                    <div>
                      <Button size="icon" variant="ghost" aria-label={`Previous studio · ${SUB_APP_DEFINITIONS[previous.id].name}`} onClick={() => setStudio(previous.id)}><ArrowLeft size={17} /></Button>
                      <Button size="sm" variant="secondary" className="suite-journey-next" onClick={() => setStudio(next.id)}>{SUB_APP_DEFINITIONS[next.id].name}<ArrowRight size={16} aria-hidden="true" /></Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
      <section className="suite-plan-gallery" aria-labelledby="suite-plan-gallery-title">
        <div className="suite-plan-gallery-copy">
          <StudioSymbol studio="plan" size={34} />
          <h2 id="suite-plan-gallery-title">See the whole project move.</h2>
          <p>Group the work, see where tasks depend on each other and give the roadmap your full screen when the schedule needs attention.</p>
          <Button variant="secondary" onClick={() => onExplore('plan')}>Explore Plan <ArrowRight size={16} aria-hidden="true" /></Button>
        </div>
        <figure>
          <img src={planDesignReference} loading="lazy" decoding="async" width="1568" height="1003" alt="Calque Plan design reference with a collapsible studio sidebar, grouped roadmap and task dependencies" />
          <figcaption>Calque Plan · Website launch design reference</figcaption>
        </figure>
      </section>
    </section>
  );
}

interface ProductHeroProps {
  studio: SubAppId;
  headline: string;
  description: string;
  primary: { label: string; testId: string; action: () => void };
  secondary?: { label: string; testId: string; action: () => void };
  children?: ReactNode;
}

export function PublicProductHero({
  studio, headline, description, primary, secondary, children,
}: ProductHeroProps) {
  return (
    <section className="public-product-hero" data-studio={studio} aria-labelledby="public-product-heading">
      <div className="public-suite-heading">
        <div className="public-product-lockup">
          <StudioSymbol studio={studio} size={24} />
          {SUB_APP_DEFINITIONS[studio].fullName}
        </div>
        <h1 id="public-product-heading">{headline}</h1>
        <p>{description}</p>
        <div className="public-hero-actions">
          <Button className="public-hero-action" variant="primary" data-testid={primary.testId} onClick={() => {
            playTactileSound('pop');
            primary.action();
          }}>{primary.label} <ArrowRight size={17} aria-hidden="true" /></Button>
          {secondary && (
            <Button className="public-hero-action" variant="secondary" data-testid={secondary.testId} onClick={() => {
              playTactileSound('click');
              secondary.action();
            }}>{secondary.label}</Button>
          )}
        </div>
      </div>
      <div className="public-preview-stage">
        <FoldedPreviewArt />
        {children ?? <PublicStudioPreview studio={studio} key={studio} />}
      </div>
      <LaunchFilm studio={studio} />
      {studio === 'plan' && (
        <figure className="public-plan-reference">
          <img src={planDesignReference} loading="lazy" decoding="async" width="1568" height="1003" alt="A Plan project with grouped roadmap rows, milestones and dependency links" />
          <figcaption>Website launch · Plan design reference</figcaption>
        </figure>
      )}
    </section>
  );
}
