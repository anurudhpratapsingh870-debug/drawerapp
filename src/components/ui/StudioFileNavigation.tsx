import { useEffect, useState } from 'react';
import { ChevronDown, PanelLeft, Search, X } from 'lucide-react';
import type { SceneDocument, SubAppId } from '../../types/excalidraw';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { StudioSymbol } from '../icons/StudioSymbol';
import { Button, Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from './index';
import './StudioFileNavigation.css';

const studios: { id: SubAppId; label: string }[] = [
  { id: 'sketch', label: 'Trace' }, { id: 'workshop', label: 'Huddle' },
  { id: 'architect', label: 'Schema' }, { id: 'plan', label: 'Plan' },
  { id: 'frame', label: 'Frame' }, { id: 'flow', label: 'Flow' },
  { id: 'atlas', label: 'Atlas' }, { id: 'deck', label: 'Deck' },
];

export function StudioFileNavigation({ current, scenes, onSwitchScene, onHome, open: controlledOpen, onOpenChange, onCreate, onInbox, onSettings, onTheme, onStudio }: {
  current: SceneDocument;
  scenes: SceneDocument[];
  onSwitchScene: (id: string) => void;
  onHome: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCreate?: () => void;
  onInbox?: () => void;
  onSettings?: () => void;
  onTheme?: () => void;
  onStudio?: (studio: SubAppId) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<SubAppId[]>([resolveSceneSubApp(current)]);
  const currentStudio = resolveSceneSubApp(current);
  useEffect(() => {
    setExpanded(previous => previous.includes(currentStudio) ? previous : [...previous, currentStudio]);
  }, [currentStudio]);
  const visible = scenes.filter(scene => !scene.isTrashed && (scene.title || 'Untitled').toLowerCase().includes(query.trim().toLowerCase()));
  return <Drawer open={open} onOpenChange={setOpen}>
    <DrawerTrigger asChild>
      <Button variant="ghost" size="icon" aria-label="Open workspace navigation" title="Open workspace navigation">
        <PanelLeft size={17}/>
      </Button>
    </DrawerTrigger>
    <DrawerContent side="left" hideCloseButton className="studio-file-navigation" aria-describedby={undefined}>
      <div className="studio-files-heading">
        <DrawerTitle>Workspace</DrawerTitle>
        <Button variant="ghost" size="icon" aria-label="Close workspace navigation" onClick={() => setOpen(false)}><X size={17}/></Button>
      </div>
      <Button variant="secondary" onClick={() => { setOpen(false); onHome(); }}>Workspace home</Button>
      {onCreate && <Button variant="ghost" onClick={() => { setOpen(false); onCreate(); }}>New Plan board</Button>}
      {onInbox && <Button variant="ghost" data-testid="plan-triage-open-btn" onClick={() => { setOpen(false); onInbox(); }}>Plan inbox</Button>}
      <label className="studio-files-search"><Search size={16}/><input type="search" placeholder="Find a file" aria-label="Find a file" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <div className="studio-files-list">
        {studios.map(studio => {
          const files = visible.filter(scene => resolveSceneSubApp(scene) === studio.id);
          const isExpanded = expanded.includes(studio.id) || Boolean(query);
          return <section key={studio.id}>
            <button type="button" className="studio-files-group" aria-expanded={isExpanded} disabled={Boolean(query)}
              onClick={() => setExpanded(previous => previous.includes(studio.id) ? previous.filter(id => id !== studio.id) : [...previous, studio.id])}>
              <ChevronDown size={14}/><StudioSymbol studio={studio.id} size={18}/><span>{studio.label}</span><span className="tabular-nums">{files.length}</span>
            </button>
            {isExpanded && <div className="studio-files-children">
              {files.map(scene => <button type="button" key={scene.id} aria-current={scene.id === current.id ? 'page' : undefined}
                onClick={() => { setOpen(false); if (scene.id !== current.id) onSwitchScene(scene.id); }}>
                <span className="truncate">{scene.title || 'Untitled'}</span>
              </button>)}
              {!files.length && <p>No files{query ? ' match your search' : ' yet'}.</p>}
              {!files.length && !query && onStudio && <Button variant="ghost" size="sm" onClick={() => { setOpen(false); onStudio(studio.id); }}>Open {studio.label}</Button>}
            </div>}
          </section>;
        })}
      </div>
      {onSettings && <Button variant="ghost" onClick={() => { setOpen(false); onSettings(); }}>Settings</Button>}
      {onTheme && <Button variant="ghost" onClick={onTheme}>Switch theme</Button>}
    </DrawerContent>
  </Drawer>;
}
