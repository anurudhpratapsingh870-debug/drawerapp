import React, { useMemo, useState } from 'react';
import { FileText, Sparkles, Upload } from 'lucide-react';
import { createDeckCanvasElement, type DeckSlide } from '../../utils/deckEngine';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
  Textarea,
} from '../ui';

interface OutlineDraft {
  id: string;
  include: boolean;
  title: string;
  bullets: string[];
}

const STYLE_DIRECTIONS = [
  { id: 'executive', label: 'Executive Light', bg: '#ffffff', ink: '#181a1f', accent: '#3b4be0', font: 'DM Sans' },
  { id: 'editorial', label: 'Editorial Warm', bg: '#fdfbf5', ink: '#1f1c18', accent: '#b45309', font: 'Instrument Serif' },
  { id: 'obsidian', label: 'Keynote Dark', bg: '#0f1117', ink: '#f8fafc', accent: '#8090ff', font: 'DM Sans' },
] as const;

function parseDocumentToOutline(raw: string): OutlineDraft[] {
  const clean = raw.trim();
  if (!clean) return [];
  const blocks = clean.split(/\n(?=#+ |\d+\.\s+[A-Z]|---+\n)/).map((b) => b.trim()).filter(Boolean);
  if (blocks.length === 0) return [];
  return blocks.slice(0, 16).map((block, idx) => {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.replace(/^---+\s*$/, '').trim())
      .filter(Boolean);
    const first = (lines[0] || `Section ${idx + 1}`).replace(/^#+\s*/, '').replace(/^\d+\.\s*/, '').trim();
    const bullets = lines
      .slice(1)
      .map((l) => l.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 5);
    return {
      id: `doc_sl_${idx}`,
      include: true,
      title: first.slice(0, 96) || `Slide ${idx + 1}`,
      bullets,
    };
  });
}

interface DeckDocToDeckModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerateSlides: (slides: DeckSlide[], mode: 'append' | 'replace') => void;
}

export function DeckDocToDeckModal({ open, onOpenChange, onGenerateSlides }: DeckDocToDeckModalProps) {
  const [step, setStep] = useState<'source' | 'outline'>('source');
  const [docText, setDocText] = useState(
    `# Q4 Product Strategy\n- Unify docs, diagrams, and interactive slides\n- Cut presentation prep time by 50%\n\n# Key Metrics\n- 14,820 active workspaces (+28% QoQ)\n- 68% weekly team retention\n- 99.9% reliability target\n\n# Next Quarter Priorities\n- Ship real-time canvas co-editing\n- Launch 40+ curated industry templates`
  );
  const [outline, setOutline] = useState<OutlineDraft[]>([]);
  const [styleId, setStyleId] = useState<(typeof STYLE_DIRECTIONS)[number]['id']>('executive');
  const [insertMode, setInsertMode] = useState<'append' | 'replace'>('append');

  const activeStyle = useMemo(
    () => STYLE_DIRECTIONS.find((s) => s.id === styleId) || STYLE_DIRECTIONS[0],
    [styleId]
  );

  const handleBuildOutline = () => {
    const parsed = parseDocumentToOutline(docText);
    if (!parsed.length) return;
    setOutline(parsed);
    setStep('outline');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setDocText(text.slice(0, 24000));
  };

  const handleGenerate = () => {
    const chosen = outline.filter((s) => s.include);
    if (!chosen.length) return;
    const stamp = Date.now().toString(36);
    const slides: DeckSlide[] = chosen.map((draft, idx) => {
      const elements = [
        createDeckCanvasElement('text', {
          x: 72, y: 56, width: 320, height: 28,
          text: `${String(idx + 1).padStart(2, '0')} / ${String(chosen.length).padStart(2, '0')}`,
          fontSize: 13, fontWeight: 700, letterSpacing: 0.1, color: activeStyle.accent, role: 'kicker',
        }),
        createDeckCanvasElement('text', {
          x: 72, y: idx === 0 ? 186 : 112, width: 1080, height: idx === 0 ? 120 : 84,
          text: draft.title,
          fontSize: idx === 0 ? 64 : 46,
          fontWeight: activeStyle.font === 'Instrument Serif' ? 400 : 700,
          fontFamily: activeStyle.font,
          color: activeStyle.ink,
          role: 'display',
        }),
        ...draft.bullets.slice(0, 4).map((b, bi) =>
          createDeckCanvasElement('text', {
            x: 72, y: (idx === 0 ? 336 : 244) + bi * 74, width: 1020, height: 56,
            text: `• ${b}`,
            fontSize: 22, fontWeight: 400, color: activeStyle.ink, opacity: 84, role: 'body',
          })
        ),
      ];
      return {
        id: `doc_${stamp}_${idx}`,
        layout: idx === 0 ? 'title' : 'split',
        surface: activeStyle.id === 'obsidian' ? 'ink' : 'paper',
        backgroundColor: activeStyle.bg,
        transition: 'fade',
        sceneDurationSec: 5,
        kicker: `Document · ${idx + 1}`,
        title: draft.title,
        subtitle: draft.bullets[0] || '',
        bullets: draft.bullets,
        metrics: [],
        speakerNotes: draft.bullets.join('\n'),
        stepBuildEnabled: true,
        elements,
      };
    });
    onGenerateSlides(slides, insertMode);
    setStep('source');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setStep('source'); onOpenChange(o); }}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--velum-accent-brand)]" />
            <span>Document to Deck</span>
          </DialogTitle>
          <DialogDescription>
            {step === 'source'
              ? 'Paste notes or upload a Markdown/text brief to review an editable slide outline before generating.'
              : 'Review each slide title, choose a visual direction, and generate editable slides.'}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {step === 'source' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--velum-ink-muted)]">
                  Use `# Headings` to separate slides and `- bullets` for key points.
                </span>
                <label className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border-strong)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--velum-surface-muted)]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .md / .txt</span>
                  <input type="file" accept=".md,.markdown,.txt" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
              <Field label="Source document">
                <Textarea
                  rows={10}
                  value={docText}
                  onChange={(e) => setDocText(e.target.value)}
                  className="font-mono text-[12px]"
                />
              </Field>
            </>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {STYLE_DIRECTIONS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStyleId(st.id)}
                    className={`rounded-[9px] border p-2.5 text-left cursor-pointer transition-colors ${
                      styleId === st.id
                        ? 'border-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-accent-brand)]'
                        : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: st.bg }} />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: st.accent }} />
                      <span className="text-[12.5px] font-semibold">{st.label}</span>
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)]">{st.font}</div>
                  </button>
                ))}
              </div>
              <div className="max-h-64 overflow-y-auto velum-thin-scroll space-y-2 pr-1">
                {outline.map((item, idx) => (
                  <div key={item.id} className="rounded-[8px] border border-[var(--velum-border)] p-2.5 flex items-start gap-2.5 bg-[var(--velum-bg)]/40">
                    <input
                      type="checkbox"
                      checked={item.include}
                      aria-label={`Include slide ${idx + 1}`}
                      onChange={(e) =>
                        setOutline((prev) => prev.map((x) => (x.id === item.id ? { ...x, include: e.target.checked } : x)))
                      }
                      className="mt-2 accent-[var(--velum-accent-brand)]"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <Input
                        value={item.title}
                        onChange={(e) =>
                          setOutline((prev) => prev.map((x) => (x.id === item.id ? { ...x, title: e.target.value } : x)))
                        }
                        className="h-8 min-h-[32px] text-[12.5px] font-medium"
                      />
                      <div className="text-[11px] text-[var(--velum-ink-muted)] truncate tabular-nums">
                        {item.bullets.length} {item.bullets.length === 1 ? 'bullet' : 'bullets'}
                        {item.bullets[0] ? ` · ${item.bullets[0]}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 text-[12px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={insertMode === 'append'} onChange={() => setInsertMode('append')} className="accent-[var(--velum-accent-brand)]" />
                  <span>Append after current slides</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={insertMode === 'replace'} onChange={() => setInsertMode('replace')} className="accent-[var(--velum-accent-brand)]" />
                  <span>Replace deck (⌘Z to undo)</span>
                </label>
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          {step === 'outline' ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setStep('source')}>
                Back
              </Button>
              <Button
                variant="primary"
                size="sm"
                data-testid="deck-doc-generate-btn"
                disabled={outline.filter((x) => x.include).length === 0}
                onClick={handleGenerate}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate {outline.filter((x) => x.include).length} slides</span>
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                data-testid="deck-doc-outline-btn"
                disabled={!docText.trim()}
                onClick={handleBuildOutline}
              >
                Review outline
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
