import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Dices,
  Focus,
  LayoutGrid,
  Mic,
  RefreshCw,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  BreakoutGroup,
  RandomIdeaPickResult,
  generateBalancedBreakoutGroups,
  pickRandomWorkshopIdea,
} from '../../utils/workshopPhase1Engine';
import { WORKSHOP_STICKY_PALETTE } from '../../utils/workspaceModeEngine';

interface WorkshopRandomizerPopoverProps {
  theme: 'light' | 'dark';
  elements: ExcalidrawElement[];
  activePeerNames: string[];
  onFocusElement: (el: ExcalidrawElement) => void;
  onSpawnBreakoutGroups: (groups: BreakoutGroup[], promptTitle: string) => void;
  onLaunchBreakoutRooms?: (groups: BreakoutGroup[], promptTitle: string, durationMin: number) => void;
  onClose: () => void;
}

export const WorkshopRandomizerPopover: React.FC<WorkshopRandomizerPopoverProps> = ({
  theme,
  elements,
  activePeerNames,
  onFocusElement,
  onSpawnBreakoutGroups,
  onLaunchBreakoutRooms,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'idea' | 'groups'>('idea');
  const [breakoutDurationMin, setBreakoutDurationMin] = useState(10);
  const [spokenNames, setSpokenNames] = useState<string[]>([]);
  const [currentSpeaker, setCurrentSpeaker] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // Random Idea Picker state
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [avoidRepeats, setAvoidRepeats] = useState(true);
  const [pickedHistory, setPickedHistory] = useState<RandomIdeaPickResult[]>([]);
  const [lastPick, setLastPick] = useState<RandomIdeaPickResult | null>(null);
  const [emptyPickNotice, setEmptyPickNotice] = useState<string | null>(null);

  // Breakout Group Generator state
  const initialParticipants = useMemo(() => {
    const sampleTeam = ['Maya Chen', 'Alex Rivera', 'Priya Patel', 'Liam Brooks', 'Sofia Rossi', 'Kenji Sato'];
    const base =
      activePeerNames.length >= 2
        ? activePeerNames
        : [...activePeerNames, ...sampleTeam].slice(0, 6);
    return Array.from(new Set(base)).join('\n');
  }, [activePeerNames]);

  const [participantText, setParticipantText] = useState(initialParticipants);
  const [groupCount, setGroupCount] = useState(3);
  const [promptTitle, setPromptTitle] = useState('Breakout Ideation');
  const [generatedGroups, setGeneratedGroups] = useState<BreakoutGroup[]>(() =>
    generateBalancedBreakoutGroups(
      initialParticipants.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean),
      3
    )
  );

  const participantList = useMemo(
    () =>
      participantText
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean),
    [participantText]
  );

  const stickyPoolCount = useMemo(() => {
    const active = elements.filter((e) => !e.isDeleted && !e.isHidden && (e.type === 'sticky' || (e.type === 'rectangle' && e.text?.trim())));
    if (colorFilter === 'all') return active.length;
    return active.filter((e) => (e.backgroundColor || '').toUpperCase() === colorFilter.toUpperCase()).length;
  }, [elements, colorFilter]);

  const handlePickRandomIdea = () => {
    setEmptyPickNotice(null);
    const excludeIds = avoidRepeats ? pickedHistory.map((p) => p.element.id) : [];
    const result = pickRandomWorkshopIdea(elements, {
      colorHex: colorFilter === 'all' ? undefined : colorFilter,
      excludeIds,
    });
    if (!result) {
      setEmptyPickNotice('Add sticky notes or text cards to the board first.');
      return;
    }
    setLastPick(result);
    setPickedHistory((prev) => [result, ...prev.filter((p) => p.element.id !== result.element.id)].slice(0, 6));
    onFocusElement(result.element);
  };

  const handleShuffleGroups = (nextCount = groupCount) => {
    const groups = generateBalancedBreakoutGroups(participantList, nextCount);
    setGeneratedGroups(groups);
  };

  const remainingSpeakers = useMemo(
    () => participantList.filter((name) => !spokenNames.includes(name)),
    [participantList, spokenNames]
  );

  const handlePickNextSpeaker = () => {
    if (remainingSpeakers.length === 0) return;
    const picked = remainingSpeakers[Math.floor(Math.random() * remainingSpeakers.length)];
    setCurrentSpeaker(picked);
    setSpokenNames((prev) => (prev.includes(picked) ? prev : [...prev, picked]));
  };

  const handleResetSpeakerRound = () => {
    setSpokenNames([]);
    setCurrentSpeaker(null);
  };

  return (
    <div
      data-testid="workshop-randomizer-popover"
      className="absolute right-0 top-full mt-2 w-[336px] velum-menu-surface p-3.5 z-[110] text-left"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--velum-ink-muted)]">
          <Dices className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
          <span>Workshop Randomizer</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Randomizer"
          className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Segmented Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] mb-3">
        <button
          type="button"
          data-testid="randomizer-tab-idea"
          onClick={() => setActiveTab('idea')}
          className={`h-7 rounded-[8px] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            activeTab === 'idea'
              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-sm'
              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
          }`}
        >
          <Sparkles className="w-3 h-3" />
          <span>Random Idea</span>
        </button>
        <button
          type="button"
          data-testid="randomizer-tab-groups"
          onClick={() => setActiveTab('groups')}
          className={`h-7 rounded-[8px] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            activeTab === 'groups'
              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-sm'
              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
          }`}
        >
          <Users className="w-3 h-3" />
          <span>Breakout Groups</span>
        </button>
      </div>

      {activeTab === 'idea' ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <label htmlFor="randomizer-color-filter" className="text-[var(--velum-ink-muted)] font-medium">
              Sticky Color
            </label>
            <select
              id="randomizer-color-filter"
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              className="h-7 px-2 rounded-[8px] text-[11px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] outline-none"
            >
              <option value="all">All Colors ({stickyPoolCount})</option>
              {WORKSHOP_STICKY_PALETTE.map((swatch) => {
                const bg = theme === 'dark' ? swatch.darkBg : swatch.lightBg;
                return (
                  <option key={swatch.id} value={bg}>
                    {swatch.label}
                  </option>
                );
              })}
            </select>
          </div>

          <label className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] cursor-pointer select-none">
            <span>Avoid repeating picked cards</span>
            <input
              type="checkbox"
              checked={avoidRepeats}
              onChange={(e) => setAvoidRepeats(e.target.checked)}
              className="accent-[var(--velum-accent)] w-3.5 h-3.5"
            />
          </label>

          <button
            type="button"
            data-testid="randomizer-pick-idea-btn"
            onClick={handlePickRandomIdea}
            className="w-full h-9 rounded-[8px] bg-[var(--velum-accent)] text-white dark:text-[#0b0b0c] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Pick Random Idea</span>
          </button>

          {emptyPickNotice && (
            <div className="text-[11px] text-[var(--velum-ink-muted)] px-2.5 py-2 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
              {emptyPickNotice}
            </div>
          )}

          {lastPick && (
            <div
              data-testid="randomizer-picked-card"
              className="p-2.5 rounded-[8px] border border-[var(--velum-accent)]/40 bg-[var(--velum-surface-muted)] space-y-1.5"
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                <span>Selected Spotlight · Pool {lastPick.poolSize}</span>
                <button
                  type="button"
                  onClick={() => onFocusElement(lastPick.element)}
                  className="inline-flex items-center gap-1 text-[var(--velum-accent)] hover:underline"
                >
                  <Focus className="w-3 h-3" />
                  <span>Jump</span>
                </button>
              </div>
              <p className="text-[12px] font-medium text-[var(--velum-ink)] line-clamp-3 leading-snug">
                {lastPick.element.text || 'Untitled card'}
              </p>
              {lastPick.element.authorName && (
                <div className="text-[10px] text-[var(--velum-ink-muted)]">
                  By {lastPick.element.authorName}
                </div>
              )}
            </div>
          )}

          {pickedHistory.length > 1 && (
            <div className="pt-1 border-t border-[var(--velum-border)]">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-1">
                <span>Recent Picks ({pickedHistory.length})</span>
                <button
                  type="button"
                  onClick={() => {
                    setPickedHistory([]);
                    setLastPick(null);
                  }}
                  className="hover:text-[var(--velum-ink)]"
                >
                  Clear
                </button>
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {pickedHistory.slice(1).map((item) => (
                  <button
                    key={item.element.id}
                    type="button"
                    onClick={() => onFocusElement(item.element)}
                    className="w-full text-left px-2 py-1 rounded-[6px] text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] truncate"
                  >
                    {(item.element.text || 'Untitled').split('\n')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <label htmlFor="breakout-participants-input" className="text-[var(--velum-ink-muted)] font-medium">
                Participants (one per line or comma)
              </label>
              <span className="text-[10px] font-mono tabular-nums text-[var(--velum-ink-muted)]">
                {participantList.length} people
              </span>
            </div>
            <textarea
              id="breakout-participants-input"
              data-testid="breakout-participants-input"
              rows={3}
              value={participantText}
              onChange={(e) => setParticipantText(e.target.value)}
              className="w-full rounded-[8px] px-2.5 py-1.5 text-[11px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)] resize-none"
              placeholder="Maya, Alex, Priya, Liam..."
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="breakout-group-count" className="block text-[10px] font-medium text-[var(--velum-ink-muted)] mb-1">
                Number of Groups
              </label>
              <select
                id="breakout-group-count"
                data-testid="breakout-group-count"
                value={groupCount}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setGroupCount(next);
                  handleShuffleGroups(next);
                }}
                className="w-full h-8 px-2 rounded-[8px] text-[11px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] outline-none tabular-nums"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} Breakout Groups
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="breakout-prompt-title" className="block text-[10px] font-medium text-[var(--velum-ink-muted)] mb-1">
                Activity Title
              </label>
              <input
                id="breakout-prompt-title"
                type="text"
                value={promptTitle}
                onChange={(e) => setPromptTitle(e.target.value)}
                className="w-full h-8 px-2 rounded-[8px] text-[11px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
              />
            </div>
          </div>

          {/* Round-Robin Speaker Queue */}
          <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-[var(--velum-ink-secondary)] inline-flex items-center gap-1">
                <Mic className="w-3 h-3 text-[var(--velum-accent)]" />
                Round-Robin ({remainingSpeakers.length} left)
              </span>
              <div className="flex items-center gap-1">
                {spokenNames.length > 0 && (
                  <button
                    type="button"
                    data-testid="randomizer-reset-speakers-btn"
                    onClick={handleResetSpeakerRound}
                    className="h-5.5 px-1.5 rounded text-[10px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  data-testid="randomizer-next-speaker-btn"
                  disabled={remainingSpeakers.length === 0}
                  onClick={handlePickNextSpeaker}
                  className="h-5.5 px-2 rounded-[5px] bg-[var(--velum-accent)] disabled:opacity-40 text-white dark:text-[#0b0b0c] text-[10px] font-semibold cursor-pointer"
                >
                  {remainingSpeakers.length === 0 ? 'Done' : 'Next Speaker'}
                </button>
              </div>
            </div>
            {currentSpeaker && (
              <div className="text-[11px] font-semibold text-[var(--velum-ink)] px-2 py-1 rounded bg-[var(--velum-surface)] border border-[var(--velum-accent)]/40">
                Up now: {currentSpeaker}
              </div>
            )}
            {participantList.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {participantList.map((name) => {
                  const done = spokenNames.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() =>
                        setSpokenNames((prev) =>
                          prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
                        )
                      }
                      className={`h-5 px-1.5 rounded-[5px] text-[10px] inline-flex items-center gap-1 border cursor-pointer ${
                        done
                          ? 'border-[var(--velum-accent)]/35 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] line-through opacity-80'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {done && <Check className="w-2.5 h-2.5" />}
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="max-h-28 overflow-y-auto space-y-1.5 pr-0.5">
            {generatedGroups.map((grp) => (
              <div
                key={grp.id}
                className="px-2.5 py-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--velum-ink)]">
                  <span>{grp.name}</span>
                  <span className="text-[10px] font-mono tabular-nums text-[var(--velum-ink-muted)]">
                    {grp.members.length}
                  </span>
                </div>
                <div className="text-[10.5px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                  {grp.members.join(', ')}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
            <span className="text-[var(--velum-ink-muted)] font-medium">Room Timebox</span>
            <div className="flex items-center gap-1">
              {[5, 10, 15].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setBreakoutDurationMin(min)}
                  className={`h-6 px-2 rounded-[6px] text-[10.5px] font-mono-tabular font-semibold border cursor-pointer ${
                    breakoutDurationMin === min
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              data-testid="breakout-shuffle-btn"
              onClick={() => handleShuffleGroups(groupCount)}
              className="h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] font-semibold text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              data-testid="breakout-spawn-btn"
              onClick={() => {
                const groupsToSpawn =
                  generatedGroups.length > 0
                    ? generatedGroups
                    : generateBalancedBreakoutGroups(participantList, groupCount);
                onSpawnBreakoutGroups(groupsToSpawn, promptTitle.trim() || 'Breakout Ideation');
                onClose();
              }}
              className="h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:border-[var(--velum-accent)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Sections</span>
            </button>
            {onLaunchBreakoutRooms && (
              <button
                type="button"
                data-testid="breakout-launch-rooms-btn"
                onClick={() => {
                  const groupsToSpawn =
                    generatedGroups.length > 0
                      ? generatedGroups
                      : generateBalancedBreakoutGroups(participantList, groupCount);
                  onLaunchBreakoutRooms(
                    groupsToSpawn,
                    promptTitle.trim() || 'Breakout Ideation',
                    breakoutDurationMin
                  );
                  onClose();
                }}
                className="flex-1 h-8 px-2.5 rounded-[8px] bg-[var(--velum-accent)] text-white dark:text-[#0b0b0c] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Launch Rooms</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
