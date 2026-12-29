import React from 'react';
import { ChevronDown, House, Inbox, Search, Settings, Star } from 'lucide-react';
import type { SceneDocument, SubAppId } from '../../types/excalidraw';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { CalqueBrandMark } from '../icons/VelumIcons';
import { StudioSymbol } from '../icons/StudioSymbol';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui';

const studios = [
  ['sketch', 'Trace'],
  ['workshop', 'Huddle'],
  ['architect', 'Schema'],
  ['plan', 'Plan'],
  ['frame', 'Frame'],
  ['flow', 'Flow'],
  ['atlas', 'Atlas'],
  ['deck', 'Deck'],
] as const;

interface PlanNavigationProps {
  current: SceneDocument;
  scenes: SceneDocument[];
  inboxCount: number;
  inboxWarning: boolean;
  onHome: () => void;
  onSearch: () => void;
  onInbox: () => void;
  onOverview: () => void;
  onTheme: () => void;
  onSettings?: () => void;
  onStudio?: (studio: SubAppId) => void;
  onScene: (id: string) => void;
}

export function PlanNavigation({
  current,
  scenes,
  inboxCount,
  inboxWarning,
  onHome,
  onSearch,
  onInbox,
  onOverview,
  onTheme,
  onSettings,
  onStudio,
  onScene,
}: PlanNavigationProps) {
  const liveScenes = scenes.filter((scene) => !scene.isTrashed);
  const [query, setQuery] = React.useState('');
  const [favorites, setFavorites] = React.useState(false);
  const [projectsOpen, setProjectsOpen] = React.useState(true);
  const [recentOpen, setRecentOpen] = React.useState(true);
  const recent = liveScenes.filter(scene => scene.id !== current.id && resolveSceneSubApp(scene) !== 'plan').slice(0, 5);
  const projects = [current, ...liveScenes.filter(scene => scene.id !== current.id && resolveSceneSubApp(scene) === 'plan')];
  const matches = projects.filter(scene => (!favorites || scene.isFavorite) && scene.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <nav className="plan-navigation" aria-label="Calque workspace">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="plan-nav-row plan-nav-brand" aria-label="Calque menu" title="Calque menu">
            <CalqueBrandMark size={28} monochrome />
            <span className="plan-nav-label">Calque</span>
            <ChevronDown size={14} className="plan-nav-meta" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={onHome}>Workspace</DropdownMenuItem>
          <DropdownMenuItem onSelect={onOverview}>Calque Plan overview</DropdownMenuItem>
          <DropdownMenuItem onSelect={onTheme}>Switch theme</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button variant="secondary" className="plan-nav-row plan-nav-search" onClick={onSearch} aria-label="Search" title="Search">
        <Search size={17} strokeWidth={1.75} aria-hidden="true" />
        <span className="plan-nav-label">Search</span>
        <kbd className="plan-nav-meta">{typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
      </Button>

      <div className="plan-nav-group">
        <Button variant="ghost" className="plan-nav-row" onClick={onHome} data-testid="plan-back-workspace" aria-label="Home" title="Home">
          <House size={17} strokeWidth={1.75} aria-hidden="true" />
          <span className="plan-nav-label">Home</span>
        </Button>
        <Button variant="ghost" className="plan-nav-row" onClick={onInbox} data-testid="plan-triage-open-btn" aria-label="Inbox" title="Open triage inbox (T)">
          <Inbox size={17} strokeWidth={1.75} aria-hidden="true" />
          <span className="plan-nav-label">Inbox</span>
          {inboxCount > 0 && <span className="plan-nav-meta tabular-nums" data-warning={inboxWarning || undefined}>{inboxCount}</span>}
        </Button>
      </div>

      <div className="plan-nav-group plan-nav-studios" aria-label="Studios">
        <span className="plan-nav-heading">Studios</span>
        {studios.map(([id, label]) => {
          const target = liveScenes.find((scene) => resolveSceneSubApp(scene) === id);
          const active = id === 'plan';
          return (
            <Button
              key={id}
              variant="ghost"
              className="plan-nav-row"
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              title={label}
              disabled={!active && !target && !onStudio}
              onClick={() => {
                if (active) { onOverview(); return; }
                if (target) onScene(target.id);
                else onStudio?.(id);
              }}
            >
              <StudioSymbol studio={id} size={19} />
              <span className="plan-nav-label">{label}</span>
            </Button>
          );
        })}
      </div>

      <div className="plan-nav-group plan-nav-recent">
        <div className="plan-tree-heading">
          <Button variant="ghost" size="sm" aria-expanded={projectsOpen} onClick={()=>setProjectsOpen(!projectsOpen)}>
            <ChevronDown size={14}/> Projects <span className="tabular-nums">{projects.length}</span>
          </Button>
          <Button size="icon" variant="ghost" title="Favorite projects" aria-label="Favorite projects" aria-pressed={favorites}
            onClick={()=>{setFavorites(!favorites);setProjectsOpen(true)}}>
            <Star size={15} fill={favorites?'currentColor':'none'}/>
          </Button>
        </div>
        {projectsOpen && <>
          {projects.length > 3 && <label className="plan-project-search"><Search size={14}/><input type="search" aria-label="Filter Plan projects" placeholder="Find a project" value={query} onChange={event=>setQuery(event.target.value)}/></label>}
          {matches.map(project=>
            <Button key={project.id} variant="ghost" className="plan-nav-row" title={project.title}
              aria-current={project.id===current.id?'location':undefined}
              onClick={()=>{if(project.id!==current.id) onScene(project.id);else document.querySelector<HTMLInputElement>('.plan-title-input')?.select()}}>
              <StudioSymbol studio="plan" size={16}/><span className="plan-nav-label truncate">{project.title || 'Untitled Plan'}</span>
              {project.isFavorite && <Star size={12} className="plan-nav-meta" fill="currentColor"/>}
            </Button>)}
          {!matches.length && <Button size="sm" variant="ghost" onClick={()=>{setFavorites(false);setQuery('')}}>Show all projects</Button>}
        </>}
        {!!recent.length && <div className="plan-tree-heading">
          <Button variant="ghost" size="sm" aria-expanded={recentOpen} onClick={()=>setRecentOpen(!recentOpen)}>
            <ChevronDown size={14}/> Other studios
          </Button>
        </div>}
        {recentOpen && recent.map((scene) => (
          <Button
            key={scene.id}
            variant="ghost"
            className="plan-nav-row"
            aria-current={scene.id === current.id ? 'location' : undefined}
            title={scene.title}
            aria-label={scene.title}
            onClick={() => { if (scene.id !== current.id) onScene(scene.id); }}
          >
            <StudioSymbol studio={resolveSceneSubApp(scene)} size={16} />
            <span className="plan-nav-label truncate">{scene.title}</span>
          </Button>
        ))}
      </div>

      {onSettings && (
        <Button variant="ghost" className="plan-nav-row plan-nav-settings" onClick={onSettings} aria-label="Settings" title="Settings">
          <Settings size={17} strokeWidth={1.75} aria-hidden="true" />
          <span className="plan-nav-label">Settings</span>
        </Button>
      )}
    </nav>
  );
}
