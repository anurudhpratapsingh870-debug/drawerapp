import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  sanitizeDeckLinkUrl,
  type DeckCanvasElement,
  type DeckRichTextSpan,
} from '../../utils/deckCanvas';
import {
  applyStyleToRange,
  computeAutoFitFontSize,
  formatListMarker,
  indentListSelection,
  normalizeRichSpans,
  richSpansToPlainText,
  sanitizeRichSpanLinks,
  toggleListOnSelection,
  type DeckListKind,
} from '../../utils/deckRichText';
import { ensureDeckFontLoaded, getDeckFontCss } from '../../utils/deckFonts';

export interface DeckRichTextEditorHandle {
  applyFormatPatch: (patch: Partial<DeckRichTextSpan>, action?: string) => boolean;
  getSelectionRange: () => { start: number; end: number } | null;
  focus: () => void;
}

export interface DeckRichTextEditorProps {
  element: DeckCanvasElement;
  autoFocus?: boolean;
  showOverflowBadge?: boolean;
  onChange?: (text: string, richSpans: DeckRichTextSpan[]) => void;
  onCommitTextAndSpans: (text: string, richSpans: DeckRichTextSpan[]) => void;
  onExit: () => void;
}

interface ParsedParagraph {
  listKind?: DeckListKind;
  indent: number;
  segments: DeckRichTextSpan[];
}

function splitSpansIntoParagraphs(spans: DeckRichTextSpan[]): ParsedParagraph[] {
  const normalized = normalizeRichSpans(spans);
  if (normalized.length === 0) {
    return [{ indent: 0, segments: [] }];
  }

  const paragraphs: ParsedParagraph[] = [{ indent: 0, segments: [] }];

  for (const span of normalized) {
    const parts = span.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) {
        paragraphs.push({ indent: 0, segments: [] });
      }
      const part = parts[i];
      const currentPara = paragraphs[paragraphs.length - 1];
      if (span.listKind && span.listKind !== 'none' && !currentPara.listKind) {
        currentPara.listKind = span.listKind;
        currentPara.indent = span.indent ?? 0;
      }
      if (part.length > 0) {
        currentPara.segments.push({ ...span, text: part });
      }
    }
  }

  return paragraphs;
}

function computeParagraphListMarkers(paragraphs: ParsedParagraph[]): string[] {
  const counters = new Map<string, number>();
  return paragraphs.map((para) => {
    const kind = para.listKind;
    if (!kind || kind === 'none') {
      counters.clear();
      return '';
    }
    const key = `${kind}:${para.indent}`;
    const idx = counters.get(key) ?? 0;
    counters.set(key, idx + 1);
    return formatListMarker(kind, idx, para.indent);
  });
}

function isRangeInside(node: Node | null, container: HTMLElement): boolean {
  if (!node) return false;
  return node === container || container.contains(node);
}

function isMarkerNode(node: Node): boolean {
  return (
    node.nodeType === Node.ELEMENT_NODE &&
    (node as HTMLElement).getAttribute('data-list-marker') === 'true'
  );
}

function getSelectionOffsetsInEditor(
  container: HTMLElement
): { start: number; end: number; range: Range } | null {
  if (typeof window === 'undefined') return null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!isRangeInside(range.startContainer, container) || !isRangeInside(range.endContainer, container)) {
    return null;
  }

  const measureOffset = (targetNode: Node, targetOffset: number): number => {
    let total = 0;
    let found = false;
    const paraEls = Array.from(container.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c.hasAttribute('data-deck-para')
    );

    if (paraEls.length === 0) {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let curr = walker.nextNode();
      while (curr) {
        if (curr === targetNode) {
          return total + Math.min(targetOffset, (curr.textContent || '').length);
        }
        total += (curr.textContent || '').length;
        curr = walker.nextNode();
      }
      return total;
    }

    for (let pIdx = 0; pIdx < paraEls.length; pIdx++) {
      if (pIdx > 0) total += 1; // newline between paragraphs
      const pEl = paraEls[pIdx];
      if (targetNode === pEl) {
        const childNodes = Array.from(pEl.childNodes);
        for (let ci = 0; ci < Math.min(targetOffset, childNodes.length); ci++) {
          const ch = childNodes[ci];
          if (!isMarkerNode(ch)) {
            total += (ch.textContent || '').length;
          }
        }
        return total;
      }

      const walk = (node: Node) => {
        if (found) return;
        if (isMarkerNode(node)) return;
        if (node === targetNode) {
          if (node.nodeType === Node.TEXT_NODE) {
            total += Math.min(targetOffset, (node.textContent || '').length);
          } else {
            const children = Array.from(node.childNodes);
            for (let i = 0; i < Math.min(targetOffset, children.length); i++) {
              if (!isMarkerNode(children[i])) {
                total += (children[i].textContent || '').length;
              }
            }
          }
          found = true;
          return;
        }
        if (node.nodeType === Node.TEXT_NODE) {
          total += (node.textContent || '').length;
          return;
        }
        for (const child of Array.from(node.childNodes)) {
          if (found) return;
          walk(child);
        }
      };

      walk(pEl);
      if (found) return total;
    }

    return total;
  };

  const a = measureOffset(range.startContainer, range.startOffset);
  const b = measureOffset(range.endContainer, range.endOffset);
  return {
    start: Math.min(a, b),
    end: Math.max(a, b),
    range: range.cloneRange(),
  };
}

function restoreSelectionOffsetsInEditor(
  container: HTMLElement,
  start: number,
  end: number
): Range | null {
  if (typeof window === 'undefined') return null;
  const sel = window.getSelection();
  if (!sel) return null;

  const paraEls = Array.from(container.children).filter(
    (c): c is HTMLElement => c instanceof HTMLElement && c.hasAttribute('data-deck-para')
  );

  const locate = (targetChar: number): { node: Node; offset: number } => {
    let cursor = 0;
    for (let pIdx = 0; pIdx < paraEls.length; pIdx++) {
      if (pIdx > 0) {
        if (targetChar <= cursor) {
          // End of previous paragraph
          const prevPara = paraEls[pIdx - 1];
          return { node: prevPara, offset: prevPara.childNodes.length };
        }
        cursor += 1;
      }
      const pEl = paraEls[pIdx];
      const textNodes: Text[] = [];
      const collectText = (n: Node) => {
        if (isMarkerNode(n)) return;
        if (n.nodeType === Node.TEXT_NODE) {
          textNodes.push(n as Text);
        } else {
          n.childNodes.forEach(collectText);
        }
      };
      collectText(pEl);

      if (textNodes.length === 0) {
        if (targetChar <= cursor) {
          const offset = pEl.firstChild && isMarkerNode(pEl.firstChild) ? 1 : 0;
          return { node: pEl, offset: Math.min(offset, pEl.childNodes.length) };
        }
        continue;
      }

      for (const tn of textNodes) {
        const len = tn.data.length;
        if (targetChar <= cursor + len) {
          return { node: tn, offset: Math.max(0, targetChar - cursor) };
        }
        cursor += len;
      }
    }

    const lastPara = paraEls[paraEls.length - 1];
    if (lastPara) {
      return { node: lastPara, offset: lastPara.childNodes.length };
    }
    return { node: container, offset: container.childNodes.length };
  };

  const s = locate(Math.max(0, start));
  const e = locate(Math.max(start, end));
  const range = document.createRange();
  try {
    range.setStart(s.node, s.offset);
    range.setEnd(e.node, e.offset);
    sel.removeAllRanges();
    sel.addRange(range);
    return range.cloneRange();
  } catch {
    return null;
  }
}

function renderSpansToEditorDom(
  container: HTMLElement,
  spans: DeckRichTextSpan[],
  element: DeckCanvasElement,
  effectiveFontSize: number
): void {
  const paragraphs = splitSpansIntoParagraphs(spans);
  const markers = computeParagraphListMarkers(paragraphs);
  const baseFontSize = effectiveFontSize || element.fontSize || 36;
  const pSpacing = Math.max(0, element.paragraphSpacing ?? 0);

  container.innerHTML = '';

  paragraphs.forEach((para, pIdx) => {
    const pDiv = document.createElement('div');
    pDiv.setAttribute('data-deck-para', String(pIdx));
    if (para.listKind && para.listKind !== 'none') {
      pDiv.setAttribute('data-list-kind', para.listKind);
      pDiv.setAttribute('data-indent', String(para.indent || 0));
      pDiv.style.paddingLeft = `${(para.indent || 0) * 1.25}em`;
    }
    if (pIdx < paragraphs.length - 1 && pSpacing > 0) {
      pDiv.style.marginBottom = `${pSpacing}px`;
    }

    if (para.listKind && para.listKind !== 'none' && markers[pIdx]) {
      const markerSpan = document.createElement('span');
      markerSpan.setAttribute('contenteditable', 'false');
      markerSpan.setAttribute('data-list-marker', 'true');
      markerSpan.textContent = markers[pIdx];
      markerSpan.style.display = 'inline-block';
      markerSpan.style.minWidth = '1.35em';
      markerSpan.style.marginRight = '0.3em';
      markerSpan.style.userSelect = 'none';
      markerSpan.style.opacity = '0.82';
      pDiv.appendChild(markerSpan);
    }

    if (para.segments.length === 0) {
      pDiv.appendChild(document.createElement('br'));
    } else {
      for (const seg of para.segments) {
        const cleanLink = sanitizeDeckLinkUrl(seg.link);
        const node = document.createElement(cleanLink ? 'a' : 'span');
        node.setAttribute('data-deck-span', '1');
        if (seg.bold) {
          node.setAttribute('data-bold', '1');
          node.style.fontWeight = '700';
        }
        if (seg.italic) {
          node.setAttribute('data-italic', '1');
          node.style.fontStyle = 'italic';
        }
        if (seg.underline) {
          node.setAttribute('data-underline', '1');
        }
        if (seg.strikethrough) {
          node.setAttribute('data-strike', '1');
        }
        if (seg.underline || seg.strikethrough) {
          node.style.textDecoration = [
            seg.underline ? 'underline' : '',
            seg.strikethrough ? 'line-through' : '',
          ]
            .filter(Boolean)
            .join(' ');
        }
        if (seg.color) {
          node.setAttribute('data-color', seg.color);
          node.style.color = seg.color;
        }
        if (seg.bgFill) {
          node.setAttribute('data-bg', seg.bgFill);
          node.style.backgroundColor = seg.bgFill;
          if (element.pillHighlight) {
            node.style.borderRadius = '6px';
            node.style.padding = '1px 6px';
            (node.style as CSSStyleDeclaration & { boxDecorationBreak?: string }).boxDecorationBreak = 'clone';
          }
        }
        if (seg.fontSize && seg.fontSize !== baseFontSize) {
          node.setAttribute('data-fs', String(seg.fontSize));
          node.style.fontSize = `${seg.fontSize}px`;
        }
        if (cleanLink && node instanceof HTMLAnchorElement) {
          node.href = cleanLink;
          node.setAttribute('data-link', cleanLink);
          node.style.textDecoration = [
            'underline',
            seg.strikethrough ? 'line-through' : '',
          ]
            .filter(Boolean)
            .join(' ');
        }
        node.textContent = seg.text;
        pDiv.appendChild(node);
      }
    }

    container.appendChild(pDiv);
  });
}

function parseEditorDomToSpans(
  container: HTMLElement
): { text: string; spans: DeckRichTextSpan[] } {
  const spans: DeckRichTextSpan[] = [];

  const readMetaFromAncestors = (
    node: Node,
    stopAt: Node
  ): Omit<DeckRichTextSpan, 'text'> => {
    const meta: Omit<DeckRichTextSpan, 'text'> = {};
    let cur: Node | null = node;
    while (cur && cur !== stopAt) {
      if (cur.nodeType === Node.ELEMENT_NODE) {
        const el = cur as HTMLElement;
        const tag = el.tagName.toLowerCase();
        if (el.getAttribute('data-bold') === '1' || tag === 'b' || tag === 'strong') meta.bold = true;
        if (el.getAttribute('data-italic') === '1' || tag === 'i' || tag === 'em') meta.italic = true;
        if (el.getAttribute('data-underline') === '1' || tag === 'u') meta.underline = true;
        if (el.getAttribute('data-strike') === '1' || tag === 's' || tag === 'strike') meta.strikethrough = true;

        const c = el.getAttribute('data-color');
        if (c && !meta.color) meta.color = c;
        const bg = el.getAttribute('data-bg');
        if (bg && !meta.bgFill) meta.bgFill = bg;
        const fs = el.getAttribute('data-fs');
        if (fs && !meta.fontSize) {
          const parsed = Number(fs);
          if (Number.isFinite(parsed) && parsed > 0) meta.fontSize = parsed;
        }
        const rawLink = el.getAttribute('data-link') || (tag === 'a' ? el.getAttribute('href') : null);
        if (rawLink && !meta.link) {
          const clean = sanitizeDeckLinkUrl(rawLink);
          if (clean) meta.link = clean;
        }
        const listKind = el.getAttribute('data-list-kind') as DeckListKind | null;
        if (listKind && listKind !== 'none' && !meta.listKind) {
          meta.listKind = listKind;
          const indentAttr = Number(el.getAttribute('data-indent') || '0');
          meta.indent = Number.isFinite(indentAttr) ? indentAttr : 0;
        }
      }
      cur = cur.parentNode;
    }
    return meta;
  };

  const blocks = Array.from(container.childNodes);
  if (blocks.length === 0) {
    return { text: '', spans: [] };
  }

  let hasBlockChildren = blocks.some(
    (b) =>
      b.nodeType === Node.ELEMENT_NODE &&
      ['div', 'p', 'li'].includes((b as HTMLElement).tagName.toLowerCase())
  );

  if (!hasBlockChildren) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let curr = walker.nextNode();
    while (curr) {
      if (!isMarkerNode(curr.parentNode || curr)) {
        const val = curr.textContent || '';
        if (val) {
          spans.push({ text: val, ...readMetaFromAncestors(curr, container) });
        }
      }
      curr = walker.nextNode();
    }
  } else {
    blocks.forEach((block, bIdx) => {
      if (bIdx > 0) {
        spans.push({ text: '\n' });
      }
      if (block.nodeType === Node.TEXT_NODE) {
        const val = block.textContent || '';
        if (val) spans.push({ text: val });
        return;
      }
      if (block.nodeType === Node.ELEMENT_NODE) {
        const blockEl = block as HTMLElement;
        if (isMarkerNode(blockEl)) return;
        const walkText = (n: Node) => {
          if (isMarkerNode(n)) return;
          if (n.nodeType === Node.TEXT_NODE) {
            const val = n.textContent || '';
            if (val) {
              spans.push({ text: val, ...readMetaFromAncestors(n, container) });
            }
            return;
          }
          for (const ch of Array.from(n.childNodes)) {
            walkText(ch);
          }
        };
        walkText(blockEl);
      }
    });
  }

  const normalized = sanitizeRichSpanLinks(normalizeRichSpans(spans));
  const plain = richSpansToPlainText(normalized);
  return { text: plain, spans: normalized };
}

function getEffectiveTextProps(element: DeckCanvasElement, plainText: string) {
  const baseFontSize = element.fontSize || 36;
  const lineHeight = element.lineHeight ?? 1.15;
  if (element.autoFitText) {
    const fit = computeAutoFitFontSize(
      plainText,
      element.width,
      element.height,
      baseFontSize,
      lineHeight,
      10
    );
    return { fontSize: fit.fontSize, autoFitOverflows: fit.overflows };
  }
  const check = computeAutoFitFontSize(
    plainText,
    element.width,
    element.height,
    baseFontSize,
    lineHeight,
    baseFontSize
  );
  return { fontSize: baseFontSize, autoFitOverflows: check.overflows };
}

function buildSharedTextStyles(
  element: DeckCanvasElement,
  fontSize: number
): React.CSSProperties {
  const eff = element.textEffects;
  const textGrad = eff?.textGradient;
  const shadowStr = eff?.glow
    ? `0 0 22px ${eff.glowColor || element.color || '#3b4be0'}`
    : eff?.echo
      ? `6px 6px 0 rgba(24,26,31,0.22)`
      : eff?.lift
        ? `0 10px 24px rgba(15,23,42,0.34)`
        : eff?.shadow
          ? `0 6px 18px ${eff.shadowColor || 'rgba(15,23,42,0.28)'}`
          : undefined;

  if (element.fontFamily) {
    ensureDeckFontLoaded(element.fontFamily);
  }

  return {
    fontFamily: getDeckFontCss(element.fontFamily),
    fontSize: `${fontSize}px`,
    fontWeight: element.fontWeight || 400,
    fontStyle: element.italic ? 'italic' : 'normal',
    textDecoration:
      [element.underline ? 'underline' : '', element.strikethrough ? 'line-through' : '']
        .filter(Boolean)
        .join(' ') || 'none',
    textTransform: eff?.uppercase ? 'uppercase' : undefined,
    color: eff?.hollow ? 'transparent' : textGrad ? 'transparent' : element.color || '#181a1f',
    backgroundImage:
      !eff?.hollow && textGrad
        ? `linear-gradient(${textGrad.angle}deg, ${textGrad.from}, ${textGrad.to})`
        : undefined,
    WebkitBackgroundClip: !eff?.hollow && textGrad ? 'text' : undefined,
    backgroundClip: !eff?.hollow && textGrad ? 'text' : undefined,
    WebkitTextStroke: eff?.hollow
      ? `${Math.max(2, Math.round(fontSize * 0.035))}px ${element.color || '#181a1f'}`
      : eff?.outlineWidth
        ? `${eff.outlineWidth}px ${eff.outlineColor || '#181a1f'}`
        : undefined,
    textShadow: shadowStr,
    textAlign: element.align || 'left',
    lineHeight: element.lineHeight ?? 1.15,
    letterSpacing: element.letterSpacing !== undefined ? `${element.letterSpacing}em` : undefined,
    backgroundColor: !textGrad && !element.pillHighlight ? element.bgFill || 'transparent' : undefined,
    paddingInline: '2px',
    boxSizing: 'border-box',
  };
}

export const DeckRichTextEditor = React.forwardRef<
  DeckRichTextEditorHandle,
  DeckRichTextEditorProps
>(function DeckRichTextEditor(
  { element, autoFocus = true, showOverflowBadge = true, onChange, onCommitTextAndSpans, onExit },
  ref
) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const savedOffsetsRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const savedRangeRef = useRef<Range | null>(null);
  const lastRenderedKeyRef = useRef<string>('');
  const [domOverflows, setDomOverflows] = useState(false);

  const initialSpans = useMemo(
    () =>
      sanitizeRichSpanLinks(
        normalizeRichSpans(element.richSpans, element.text || '')
      ),
    [element.richSpans, element.text]
  );

  const spansRef = useRef<DeckRichTextSpan[]>(initialSpans);
  const plainText = useMemo(() => richSpansToPlainText(initialSpans), [initialSpans]);
  const { fontSize: effectiveFontSize, autoFitOverflows } = useMemo(
    () => getEffectiveTextProps(element, plainText),
    [element, plainText]
  );

  const measureOverflow = useCallback(() => {
    const wrapper = wrapperRef.current;
    const ed = editorRef.current;
    if (!wrapper || !ed) return;
    setDomOverflows(ed.scrollHeight > wrapper.clientHeight + 2);
  }, []);

  const syncDomFromSpans = useCallback(
    (spans: DeckRichTextSpan[], restoreRange?: { start: number; end: number } | null) => {
      const ed = editorRef.current;
      if (!ed) return;
      spansRef.current = spans;
      renderSpansToEditorDom(ed, spans, element, effectiveFontSize);
      if (restoreRange) {
        const nextRange = restoreSelectionOffsetsInEditor(ed, restoreRange.start, restoreRange.end);
        savedOffsetsRef.current = restoreRange;
        savedRangeRef.current = nextRange;
      }
      measureOverflow();
    },
    [element, effectiveFontSize, measureOverflow]
  );

  useLayoutEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    const externalKey = `${element.id}:${JSON.stringify(initialSpans)}:${effectiveFontSize}:${element.paragraphSpacing ?? 0}:${Boolean(element.pillHighlight)}`;
    const currentParsed = parseEditorDomToSpans(ed);
    const matchesCurrentDom =
      currentParsed.text === plainText &&
      JSON.stringify(currentParsed.spans) === JSON.stringify(initialSpans);

    if (lastRenderedKeyRef.current !== externalKey && !matchesCurrentDom) {
      const prevSel = getSelectionOffsetsInEditor(ed);
      syncDomFromSpans(
        initialSpans,
        prevSel ? { start: prevSel.start, end: prevSel.end } : null
      );
    } else if (lastRenderedKeyRef.current === '') {
      syncDomFromSpans(initialSpans, null);
    }
    lastRenderedKeyRef.current = externalKey;
  }, [element.id, element.paragraphSpacing, element.pillHighlight, effectiveFontSize, initialSpans, plainText, syncDomFromSpans]);

  useEffect(() => {
    const ed = editorRef.current;
    if (!ed || !autoFocus) return;
    ed.focus();
    const len = richSpansToPlainText(spansRef.current).length;
    const range = restoreSelectionOffsetsInEditor(ed, 0, len);
    savedOffsetsRef.current = { start: 0, end: len };
    savedRangeRef.current = range;
  }, [autoFocus, element.id]);

  const captureSelection = useCallback(() => {
    const ed = editorRef.current;
    if (!ed) return;
    const info = getSelectionOffsetsInEditor(ed);
    if (info) {
      savedOffsetsRef.current = { start: info.start, end: info.end };
      savedRangeRef.current = info.range;
    }
  }, []);

  useEffect(() => {
    const onSelectionChange = () => captureSelection();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [captureSelection]);

  const emitCurrent = useCallback(
    (commit: boolean) => {
      const ed = editorRef.current;
      if (!ed) return;
      const { text, spans } = parseEditorDomToSpans(ed);
      spansRef.current = spans;
      measureOverflow();
      if (commit) {
        onCommitTextAndSpans(text, spans);
      } else {
        onChange?.(text, spans);
      }
    },
    [measureOverflow, onChange, onCommitTextAndSpans]
  );

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        editorRef.current?.focus();
      },
      getSelectionRange: () => {
        const ed = editorRef.current;
        if (!ed) return savedOffsetsRef.current;
        const live = getSelectionOffsetsInEditor(ed);
        if (live) return { start: live.start, end: live.end };
        return savedOffsetsRef.current;
      },
      applyFormatPatch: (patch: Partial<DeckRichTextSpan>, action?: string) => {
        const ed = editorRef.current;
        if (!ed) return false;
        const parsed = parseEditorDomToSpans(ed);
        const totalLen = parsed.text.length;
        const live = getSelectionOffsetsInEditor(ed);
        const sel = live
          ? { start: live.start, end: live.end }
          : savedOffsetsRef.current;

        let start = Math.max(0, Math.min(sel.start, totalLen));
        let end = Math.max(0, Math.min(sel.end, totalLen));
        if (start > end) [start, end] = [end, start];

        let nextSpans: DeckRichTextSpan[] = parsed.spans;

        if (action === 'toggle-list') {
          nextSpans = toggleListOnSelection(parsed.spans, start, end, patch.listKind || 'bullet');
        } else if (action === 'indent') {
          nextSpans = indentListSelection(parsed.spans, start, end, 1);
        } else if (action === 'outdent') {
          nextSpans = indentListSelection(parsed.spans, start, end, -1);
        } else {
          const effStart = start === end ? 0 : start;
          const effEnd = start === end ? totalLen : end;

          const resolvedPatch: Partial<DeckRichTextSpan> = { ...patch };
          if ('link' in resolvedPatch) {
            const clean = sanitizeDeckLinkUrl(resolvedPatch.link);
            if (clean) resolvedPatch.link = clean;
            else delete resolvedPatch.link;
          }

          if (action === 'toggle-bold' || action === 'toggle-italic' || action === 'toggle-underline' || action === 'toggle-strikethrough') {
            const key =
              action === 'toggle-bold'
                ? 'bold'
                : action === 'toggle-italic'
                  ? 'italic'
                  : action === 'toggle-underline'
                    ? 'underline'
                    : 'strikethrough';
            let cursor = 0;
            let anyInRange = false;
            let allSet = true;
            for (const sp of parsed.spans) {
              const s0 = cursor;
              const s1 = cursor + sp.text.length;
              cursor = s1;
              if (s1 > effStart && s0 < effEnd) {
                anyInRange = true;
                if (!sp[key]) allSet = false;
              }
            }
            resolvedPatch[key] = !(anyInRange && allSet);
          }

          nextSpans = applyStyleToRange(parsed.spans, effStart, effEnd, resolvedPatch);
        }

        const nextPlain = richSpansToPlainText(nextSpans);
        syncDomFromSpans(nextSpans, { start, end });
        ed.focus();
        lastRenderedKeyRef.current = `${element.id}:${JSON.stringify(nextSpans)}:${effectiveFontSize}:${element.paragraphSpacing ?? 0}:${Boolean(element.pillHighlight)}`;
        onChange?.(nextPlain, nextSpans);
        onCommitTextAndSpans(nextPlain, nextSpans);
        return true;
      },
    }),
    [effectiveFontSize, element.id, element.paragraphSpacing, element.pillHighlight, onChange, onCommitTextAndSpans, syncDomFromSpans]
  );

  const sharedStyle = useMemo(
    () => buildSharedTextStyles(element, effectiveFontSize),
    [element, effectiveFontSize]
  );

  const justifyClass =
    element.verticalAlign === 'middle'
      ? 'justify-center'
      : element.verticalAlign === 'bottom'
        ? 'justify-end'
        : 'justify-start';

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full h-full flex flex-col ${justifyClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Edit rich text"
        dir={element.direction || 'ltr'}
        data-testid={`deck-el-richtext-${element.id}`}
        onInput={() => {
          captureSelection();
          emitCurrent(false);
        }}
        onMouseUp={captureSelection}
        onKeyUp={captureSelection}
        onPaste={(e) => {
          e.preventDefault();
          const plain = e.clipboardData?.getData('text/plain') || '';
          if (!plain) return;
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            const textNode = document.createTextNode(plain);
            range.insertNode(textNode);
            range.setStartAfter(textNode);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
          }
          captureSelection();
          emitCurrent(false);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            e.preventDefault();
            emitCurrent(true);
            onExit();
            return;
          }
          if (e.key === 'Tab') {
            e.preventDefault();
            const ed = editorRef.current;
            if (!ed) return;
            const parsed = parseEditorDomToSpans(ed);
            const live = getSelectionOffsetsInEditor(ed);
            const sel = live ? { start: live.start, end: live.end } : savedOffsetsRef.current;
            const nextSpans = indentListSelection(
              parsed.spans,
              sel.start,
              sel.end,
              e.shiftKey ? -1 : 1
            );
            const nextPlain = richSpansToPlainText(nextSpans);
            syncDomFromSpans(nextSpans, sel);
            onChange?.(nextPlain, nextSpans);
            onCommitTextAndSpans(nextPlain, nextSpans);
          }
        }}
        onBlur={() => {
          emitCurrent(true);
          onExit();
        }}
        className="w-full max-h-full outline-none whitespace-pre-wrap break-words overflow-y-auto velum-thin-scroll"
        style={{
          ...sharedStyle,
          color: element.color || '#181a1f',
          WebkitBackgroundClip: undefined,
          backgroundImage: undefined,
        }}
      />

      {showOverflowBadge && !element.autoFitText && (domOverflows || autoFitOverflows) && (
        <div
          data-testid={`deck-text-overflow-badge-${element.id}`}
          title="Text overflows box height — resize box or enable Auto-Fit"
          className="pointer-events-none absolute -bottom-5 right-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-brass)]/40 bg-[var(--velum-surface)] text-[var(--velum-brass)] text-[10px] font-medium tabular-nums shadow-xs"
        >
          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
          <span>Overflow</span>
        </div>
      )}
    </div>
  );
});

export function DeckRichTextRenderer({
  element,
  motionPlayheadSec = null,
  showOverflowBadge = false,
  compact = false,
}: {
  element: DeckCanvasElement;
  motionPlayheadSec?: number | null;
  showOverflowBadge?: boolean;
  compact?: boolean;
}) {
  const spans = useMemo(
    () =>
      sanitizeRichSpanLinks(
        normalizeRichSpans(
          element.richSpans,
          element.text || (compact ? '' : 'Double-click to type')
        )
      ),
    [compact, element.richSpans, element.text]
  );

  const rawText = useMemo(() => richSpansToPlainText(spans), [spans]);

  const { fontSize: effectiveFontSize, autoFitOverflows } = useMemo(
    () => getEffectiveTextProps(element, rawText),
    [element, rawText]
  );

  const sharedStyle = useMemo(
    () => buildSharedTextStyles(element, effectiveFontSize),
    [element, effectiveFontSize]
  );

  // Curved text SVG path support
  const curveVal = element.textEffects?.curve || 0;
  if (Math.abs(curveVal) >= 5) {
    const midX = element.width / 2;
    const midY = element.height / 2;
    const bend = (curveVal / 100) * Math.max(40, element.width * 0.42);
    const pathD = `M 16 ${midY} Q ${midX} ${midY - bend} ${Math.max(32, element.width - 16)} ${midY}`;
    const pathId = `curve_${compact ? 't_' : ''}${element.id}`;
    const eff = element.textEffects;
    return (
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${Math.max(40, element.width)} ${Math.max(40, element.height)}`}>
        <defs>
          <path id={pathId} d={pathD} fill="none" />
        </defs>
        <text
          fill={eff?.hollow ? 'transparent' : element.color || '#181a1f'}
          stroke={eff?.hollow ? element.color || '#181a1f' : eff?.outlineWidth ? eff.outlineColor || '#181a1f' : undefined}
          strokeWidth={eff?.hollow ? 1.5 : eff?.outlineWidth || 0}
          fontFamily={getDeckFontCss(element.fontFamily)}
          fontSize={effectiveFontSize}
          fontWeight={element.fontWeight || 400}
          fontStyle={element.italic ? 'italic' : 'normal'}
          direction={element.direction || 'ltr'}
          textAnchor={element.align === 'left' ? 'start' : element.align === 'right' ? 'end' : 'middle'}
        >
          <textPath
            href={`#${pathId}`}
            startOffset={element.align === 'left' ? '0%' : element.align === 'right' ? '100%' : '50%'}
          >
            {rawText.replace(/\n+/g, ' ')}
          </textPath>
        </text>
      </svg>
    );
  }

  // Typewriter playback truncation
  let visibleCharLimit: number | null = null;
  if (motionPlayheadSec !== null && element.animation?.enter === 'typewriter') {
    const startS = element.animation.startSec ?? 0;
    const durS = Math.max(0.25, (element.animation.durationMs || 900) / 1000);
    const progress = Math.max(0, Math.min(1, (motionPlayheadSec - startS) / durS));
    visibleCharLimit = Math.round(rawText.length * progress);
  }

  const paragraphs = splitSpansIntoParagraphs(spans);
  const markers = computeParagraphListMarkers(paragraphs);
  const pSpacing = Math.max(0, element.paragraphSpacing ?? 0);

  const justifyClass =
    element.verticalAlign === 'middle'
      ? 'justify-center'
      : element.verticalAlign === 'bottom'
        ? 'justify-end'
        : 'justify-start';

  let charsRemaining = visibleCharLimit ?? Infinity;

  return (
    <div
      dir={element.direction || 'ltr'}
      className={`relative w-full h-full flex flex-col ${justifyClass} overflow-visible whitespace-pre-wrap break-words`}
      style={sharedStyle}
    >
      <div>
        {paragraphs.map((para, pIdx) => {
          if (pIdx > 0 && charsRemaining <= 0) return null;
          const marker = markers[pIdx];
          if (pIdx > 0) charsRemaining = Math.max(0, charsRemaining - 1);

          return (
            <div
              key={pIdx}
              style={{
                paddingLeft: para.listKind && para.listKind !== 'none' ? `${(para.indent || 0) * 1.25}em` : undefined,
                marginBottom: pIdx < paragraphs.length - 1 && pSpacing > 0 ? `${pSpacing}px` : undefined,
              }}
            >
              {para.listKind && para.listKind !== 'none' && marker && (
                <span className="inline-block min-w-[1.35em] mr-[0.3em] opacity-80 select-none">
                  {marker}
                </span>
              )}
              {para.segments.length === 0 ? (
                <span>{'\u200B'}</span>
              ) : (
                para.segments.map((seg, sIdx) => {
                  if (charsRemaining <= 0) return null;
                  const sliceText =
                    charsRemaining === Infinity
                      ? seg.text
                      : seg.text.slice(0, charsRemaining);
                  charsRemaining = Math.max(0, charsRemaining - sliceText.length);
                  if (!sliceText) return null;

                  const cleanLink = sanitizeDeckLinkUrl(seg.link);
                  const segBg =
                    seg.bgFill ||
                    (element.pillHighlight ? element.bgFill || 'rgba(59,75,224,0.12)' : undefined);
                  const segStyle: React.CSSProperties = {
                    fontWeight: seg.bold ? 700 : undefined,
                    fontStyle: seg.italic ? 'italic' : undefined,
                    textDecoration:
                      [
                        seg.underline || cleanLink ? 'underline' : '',
                        seg.strikethrough ? 'line-through' : '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined,
                    color: seg.color || undefined,
                    backgroundColor: segBg,
                    fontSize: seg.fontSize ? `${seg.fontSize}px` : undefined,
                    ...(element.pillHighlight && segBg
                      ? {
                          borderRadius: '6px',
                          padding: '1px 6px',
                          boxDecorationBreak: 'clone' as const,
                          WebkitBoxDecorationBreak: 'clone' as const,
                        }
                      : {}),
                  };

                  if (cleanLink) {
                    return (
                      <a
                        key={sIdx}
                        href={cleanLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={segStyle}
                        className="hover:opacity-80"
                      >
                        {sliceText}
                      </a>
                    );
                  }

                  return (
                    <span key={sIdx} style={segStyle}>
                      {sliceText}
                    </span>
                  );
                })
              )}
            </div>
          );
        })}
      </div>

      {showOverflowBadge && !element.autoFitText && autoFitOverflows && (
        <div
          data-testid={`deck-text-overflow-badge-${element.id}`}
          title="Text overflows box height — double-click to edit or enable Auto-Fit"
          className="pointer-events-none absolute -bottom-5 right-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-brass)]/40 bg-[var(--velum-surface)] text-[var(--velum-brass)] text-[10px] font-medium tabular-nums shadow-xs"
        >
          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
          <span>Overflow</span>
        </div>
      )}
    </div>
  );
}
