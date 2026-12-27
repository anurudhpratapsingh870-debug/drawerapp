/**
 * Calque Atelier v2.0 — The 6 First-Class Rich Canvas Object Card Components
 * plus matched Skeleton, Empty, and Recoverable Error states.
 *
 * Strictly zero hardcoded hex colors in TSX. Every color, radius, shadow, and
 * font resolves from `src/styles/calque-atelier.css`.
 */

import * as React from 'react';
import {
  AlertOctagon,
  Calendar,
  CheckCircle2,
  CircleDashed,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Target,
  User,
  X,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import {
  ATELIER_PRIORITY_META,
  ATELIER_STATUS_META,
  ATELIER_STATUS_ORDER,
  cycleAtelierTaskStatus,
  getPastelSwatchVars,
  sanitizeExternalUrl,
  type AtelierDocCardData,
  type AtelierDetailInspectorData,
  type AtelierLinkCardData,
  type AtelierMetricChartData,
  type AtelierPriority,
  type AtelierRoadmapMatrixData,
  type AtelierTaskCardData,
  type AtelierTaskStatus,
} from '../../utils/atelierObjectTypes';

/* ── Status Icon Helper (Lucide only — zero Unicode dots) ──────────────────── */

export function AtelierStatusIcon({
  status,
  className,
}: {
  status: AtelierTaskStatus;
  className?: string;
}) {
  switch (status) {
    case 'done':
      return <CheckCircle2 className={cn('w-3.5 h-3.5 shrink-0', className)} strokeWidth={1.85} />;
    case 'in_progress':
      return <Clock className={cn('w-3.5 h-3.5 shrink-0', className)} strokeWidth={1.85} />;
    case 'review':
      return <Target className={cn('w-3.5 h-3.5 shrink-0', className)} strokeWidth={1.85} />;
    case 'blocked':
      return <AlertOctagon className={cn('w-3.5 h-3.5 shrink-0', className)} strokeWidth={1.85} />;
    case 'todo':
    default:
      return <CircleDashed className={cn('w-3.5 h-3.5 shrink-0', className)} strokeWidth={1.85} />;
  }
}

export function AtelierStatusPill({
  status,
  onClick,
  busy,
}: {
  status: AtelierTaskStatus;
  onClick?: () => void;
  busy?: boolean;
}) {
  const meta = ATELIER_STATUS_META[status];
  const interactive = Boolean(onClick);
  const content = (
    <>
      {busy ? (
        <Loader2 className="w-3 h-3 animate-spin shrink-0" strokeWidth={2} />
      ) : (
        <AtelierStatusIcon status={status} className="w-3 h-3" />
      )}
      <span className="truncate">{meta.label}</span>
    </>
  );

  const style: React.CSSProperties = {
    backgroundColor: meta.bgVar,
    color: meta.inkVar,
    borderRadius: 'var(--at-r-sm)',
  };

  if (interactive) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        aria-label={`Status: ${meta.label}. Click to advance status.`}
        aria-busy={busy || undefined}
        style={style}
        className="inline-flex items-center gap-1 h-[22px] px-2 text-[11px] font-semibold tracking-[0.04em] leading-none whitespace-nowrap cursor-pointer transition-opacity duration-100 hover:opacity-85 at-focus-ring"
      >
        {content}
      </button>
    );
  }

  return (
    <span
      style={style}
      className="inline-flex items-center gap-1 h-[22px] px-2 text-[11px] font-semibold tracking-[0.04em] leading-none whitespace-nowrap"
    >
      {content}
    </span>
  );
}

/* ── Shared Async States (Matched Skeleton, Empty, Recoverable Error) ─────── */

export function AtelierCardSkeleton({
  variant = 'task',
  className,
}: {
  variant?: 'task' | 'doc' | 'chart' | 'link';
  className?: string;
}) {
  return (
    <div
      className={cn('at-card p-3.5 flex flex-col gap-2.5', className)}
      aria-busy="true"
      aria-label="Loading card"
    >
      {variant === 'doc' ? (
        <>
          <div className="at-skel h-4 w-3/4" />
          <div className="at-skel h-3 w-full" />
          <div className="at-skel h-3 w-11/12" />
          <div className="at-skel h-3 w-2/3" />
          <div className="mt-4 pt-2 border-t border-[var(--at-border)] flex items-center gap-2">
            <div className="at-skel h-5 w-5" />
            <div className="at-skel h-3 w-1/2" />
          </div>
        </>
      ) : variant === 'chart' ? (
        <>
          <div className="flex items-end gap-2 h-24 pt-2">
            <div className="at-skel flex-1 h-3/5" />
            <div className="at-skel flex-1 h-2/5" />
            <div className="at-skel flex-1 h-4/5" />
            <div className="at-skel flex-1 h-1/2" />
          </div>
          <div className="pt-2 border-t border-[var(--at-border)] flex flex-col gap-1.5">
            <div className="at-skel h-3.5 w-2/5" />
            <div className="at-skel h-3 w-1/3" />
          </div>
        </>
      ) : (
        <>
          <div className="at-skel h-3 w-28" />
          <div className="at-skel h-4 w-4/5" />
          <div className="flex items-center justify-between pt-1">
            <div className="at-skel h-[22px] w-24" />
            <div className="at-skel h-5 w-5 rounded-full" />
          </div>
        </>
      )}
    </div>
  );
}

export function AtelierCardEmpty({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'at-card p-4 flex flex-col items-start gap-2 border border-dashed border-[var(--at-border-strong)]',
        className
      )}
    >
      <p className="text-[13px] font-semibold text-[var(--at-ink)]">{title}</p>
      <p className="text-[12px] leading-[1.45] text-[var(--at-ink-muted)]">{description}</p>
      <button
        type="button"
        onClick={onAction}
        className="at-btn-primary at-focus-ring mt-1 inline-flex items-center gap-1.5 h-8 px-3 text-[12px]"
      >
        <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
        {actionLabel}
      </button>
    </div>
  );
}

export function AtelierCardError({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn('at-card p-3.5 flex flex-col gap-2', className)}
      style={{ borderColor: 'var(--at-danger)', borderWidth: 1, borderStyle: 'solid' }}
    >
      <p className="text-[12px] font-medium text-[var(--at-danger)] leading-[1.45]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="at-btn-ghost at-focus-ring self-start inline-flex items-center gap-1.5 h-7 px-2.5 text-[12px] border border-[var(--at-border-strong)]"
        >
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.7} />
          Retry
        </button>
      )}
    </div>
  );
}

/* ── 1. Task Card ─────────────────────────────────────────────────────────── */

export interface AtelierTaskCardProps {
  data: AtelierTaskCardData;
  selected?: boolean;
  busy?: boolean;
  onSelect?: () => void;
  onStatusChange?: (next: AtelierTaskStatus) => void;
  className?: string;
}

export function AtelierTaskCard({
  data,
  selected,
  busy,
  onSelect,
  onStatusChange,
  className,
}: AtelierTaskCardProps) {
  const priorityMeta = ATELIER_PRIORITY_META[data.priority];
  const avatarTone = getPastelSwatchVars(data.assignee?.tone ?? 'sky');

  return (
    <div
      role="article"
      tabIndex={0}
      aria-label={`Task card: ${data.title}`}
      aria-selected={selected || undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn(
        'at-card at-focus-ring p-3.5 flex flex-col gap-2 cursor-pointer select-none min-w-0',
        selected && 'at-card-selected',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[12px] font-medium text-[var(--at-ink-muted)] truncate min-w-0">
          {data.breadcrumb}
        </span>
        {data.externalKey && (
          <span
            className="text-[12px] font-medium text-[var(--at-ink-muted)] tabular-nums shrink-0"
            style={{ fontFamily: 'var(--at-font-mono)' }}
          >
            {data.externalKey}
          </span>
        )}
      </div>

      <h4 className="text-[14px] font-semibold leading-[1.35] tracking-[-0.015em] text-[var(--at-ink)] line-clamp-2 min-w-0">
        {data.title}
      </h4>

      <div className="flex items-center justify-between gap-2 pt-0.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <AtelierStatusPill
            status={data.status}
            busy={busy}
            onClick={
              onStatusChange
                ? () => onStatusChange(cycleAtelierTaskStatus(data.status))
                : undefined
            }
          />
          <span
            title={`Priority: ${priorityMeta.label}`}
            className="inline-flex items-center shrink-0"
            style={{ color: priorityMeta.colorVar }}
          >
            <Flag className="w-3.5 h-3.5" strokeWidth={1.85} />
          </span>
          {data.dueDate && (
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--at-ink-muted)] tabular-nums whitespace-nowrap">
              <Calendar className="w-3 h-3 shrink-0" strokeWidth={1.7} />
              {data.dueDate}
            </span>
          )}
        </div>

        {data.assignee ? (
          <span
            title={data.assignee.name}
            style={{ backgroundColor: avatarTone.bg, color: avatarTone.ink }}
            className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-semibold shrink-0 ring-1 ring-[var(--at-surface)]"
          >
            {data.assignee.initials}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ── 2. Doc Preview Card ──────────────────────────────────────────────────── */

export interface AtelierDocPreviewCardProps {
  data: AtelierDocCardData;
  selected?: boolean;
  onSelect?: () => void;
  onOpenDoc?: () => void;
  className?: string;
}

export function AtelierDocPreviewCard({
  data,
  selected,
  onSelect,
  onOpenDoc,
  className,
}: AtelierDocPreviewCardProps) {
  const providerLabel =
    data.provider === 'google-docs'
      ? 'Google Docs'
      : data.provider === 'notion'
        ? 'Notion'
        : data.provider === 'confluence'
          ? 'Confluence'
          : 'Calque Doc';

  return (
    <div
      role="article"
      tabIndex={0}
      aria-label={`Document card: ${data.title}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn(
        'at-card at-focus-ring flex flex-col overflow-hidden cursor-pointer select-none min-w-0',
        selected && 'at-card-selected',
        className
      )}
    >
      <div className="p-4 flex-1 flex flex-col gap-2.5 bg-[var(--at-surface)] min-w-0">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <h4 className="text-[14px] font-semibold leading-[1.35] tracking-[-0.015em] text-[var(--at-ink)] underline-offset-4 min-w-0 truncate">
            {data.title}
          </h4>
        </div>

        <p className="text-[12px] leading-[1.5] text-[var(--at-ink-2)] line-clamp-3">
          {data.excerpt}
        </p>

        <div className="flex flex-col gap-2 pt-2 border-t border-[var(--at-border)]">
          {(data.previewLines ?? []).slice(0, 3).map((line, idx) => (
            <div key={idx} className="flex items-center gap-2 min-w-0">
              <span className="w-1 h-1 rounded-full bg-[var(--at-ink-muted)] opacity-60 shrink-0" />
              <span className="text-[12px] text-[var(--at-ink-muted)] truncate min-w-0">
                {line}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="px-3.5 py-2.5 bg-[var(--at-surface-sub)] border-t border-[var(--at-border)] flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-6 h-6 inline-flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--at-status-progress-bg)',
              color: 'var(--at-status-progress-ink)',
              borderRadius: 'var(--at-r-sm)',
            }}
          >
            <FileText className="w-3.5 h-3.5" strokeWidth={1.8} />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-[12px] font-semibold text-[var(--at-ink)] truncate leading-tight">
              {data.title}
            </span>
            <span className="text-[12px] text-[var(--at-ink-muted)] truncate leading-tight">
              {providerLabel} · {data.updatedLabel}
            </span>
          </div>
        </div>

        {onOpenDoc && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDoc();
            }}
            aria-label={`Open ${data.title}`}
            className="at-btn-ghost at-focus-ring w-7 h-7 inline-flex items-center justify-center shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.7} />
          </button>
        )}
      </div>
    </div>
  );
}

/* ── 3. Metric Chart Card (Inline SVG bar / line / area) ──────────────────── */

export interface AtelierMetricChartCardProps {
  data: AtelierMetricChartData;
  selected?: boolean;
  onSelect?: () => void;
  className?: string;
}

export function AtelierMetricChartCard({
  data,
  selected,
  onSelect,
  className,
}: AtelierMetricChartCardProps) {
  const allValues = data.series.flatMap((s) => s.values);
  const maxVal = Math.max(1, ...allValues);
  const width = 220;
  const height = 84;
  const padX = 6;
  const padY = 8;

  const renderChart = () => {
    if (data.chartType === 'bar') {
      const catCount = Math.max(1, ...data.series.map((s) => s.values.length));
      const groupWidth = (width - padX * 2) / catCount;
      const barWidth = Math.max(8, Math.min(26, groupWidth * 0.56));
      return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[92px]" aria-label={`${data.title} bar chart`}>
          <line
            x1={padX}
            y1={height - 6}
            x2={width - padX}
            y2={height - 6}
            style={{ stroke: 'var(--at-border-strong)' }}
            strokeWidth="1"
          />
          {Array.from({ length: catCount }).map((_, ci) => {
            const stackVals = data.series.map((s) => ({
              val: s.values[ci] ?? 0,
              colorVar: s.colorVar ?? '--at-chart-1',
            }));
            const stackSum = stackVals.reduce((acc, v) => acc + v.val, 0);
            const normMax = Math.max(maxVal * data.series.length * 0.72, stackSum, 1);
            let yCursor = height - 6;
            const x = padX + ci * groupWidth + (groupWidth - barWidth) / 2;
            return (
              <g key={ci}>
                {stackVals.map((seg, si) => {
                  const h = Math.max(4, ((seg.val / normMax) * (height - padY - 12)));
                  yCursor -= h;
                  return (
                    <rect
                      key={si}
                      x={x}
                      y={yCursor}
                      width={barWidth}
                      height={h}
                      rx={si === stackVals.length - 1 ? 3 : 0}
                      style={{ fill: `var(${seg.colorVar})` }}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      );
    }

    const pts = data.series[0]?.values ?? [];
    const stepX = pts.length > 1 ? (width - padX * 2) / (pts.length - 1) : 0;
    const coords = pts.map((v, i) => ({
      x: padX + i * stepX,
      y: height - 10 - (v / maxVal) * (height - padY - 14),
    }));
    const lineD = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD =
      coords.length > 1
        ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${height - 6} L ${coords[0].x.toFixed(1)} ${height - 6} Z`
        : '';
    const strokeVar = data.series[0]?.colorVar ?? '--at-chart-4';

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[92px]" aria-label={`${data.title} line chart`}>
        <line
          x1={padX}
          y1={height - 6}
          x2={width - padX}
          y2={height - 6}
          style={{ stroke: 'var(--at-border-strong)' }}
          strokeWidth="1"
        />
        {areaD && (
          <path d={areaD} style={{ fill: `var(${strokeVar})` }} opacity="0.12" />
        )}
        <path
          d={lineD}
          fill="none"
          style={{ stroke: `var(${strokeVar})` }}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="2.4"
            style={{ fill: 'var(--at-surface)', stroke: `var(${strokeVar})` }}
            strokeWidth="1.6"
          />
        ))}
      </svg>
    );
  };

  return (
    <div
      role="article"
      tabIndex={0}
      aria-label={`Metric chart: ${data.title}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn(
        'at-card at-focus-ring overflow-hidden flex flex-col cursor-pointer select-none min-w-0',
        selected && 'at-card-selected',
        className
      )}
    >
      <div className="px-3.5 pt-3 pb-1.5 bg-[var(--at-surface)]">{renderChart()}</div>
      <div className="px-3.5 py-2.5 bg-[var(--at-surface-sub)] border-t border-[var(--at-border)] flex items-center justify-between gap-2 min-w-0">
        <div className="flex flex-col min-w-0">
          <span className="text-[13px] font-semibold text-[var(--at-ink)] truncate leading-tight">
            {data.title}
          </span>
          <span className="text-[12px] text-[var(--at-ink-muted)] truncate leading-tight tabular-nums">
            {data.sourceDomain} · {data.updatedLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── 4. Link Embed Card ───────────────────────────────────────────────────── */

export interface AtelierLinkEmbedCardProps {
  data: AtelierLinkCardData;
  selected?: boolean;
  onSelect?: () => void;
  className?: string;
}

export function AtelierLinkEmbedCard({
  data,
  selected,
  onSelect,
  className,
}: AtelierLinkEmbedCardProps) {
  const safeHref = sanitizeExternalUrl(data.url);

  return (
    <div
      role="article"
      tabIndex={0}
      aria-label={`Link card: ${data.title}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn(
        'at-card at-focus-ring p-3.5 flex flex-col gap-2 cursor-pointer select-none min-w-0',
        selected && 'at-card-selected',
        className
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-7 h-7 inline-flex items-center justify-center shrink-0 text-[12px] font-semibold"
          style={{
            backgroundColor: 'var(--at-surface-sub)',
            color: 'var(--at-ink)',
            borderRadius: 'var(--at-r-sm)',
            border: '1px solid var(--at-border)',
          }}
        >
          {data.faviconText ? data.faviconText.slice(0, 2) : <Globe className="w-3.5 h-3.5" strokeWidth={1.7} />}
        </span>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-[12px] font-medium text-[var(--at-ink-muted)] truncate">
            {data.domain}
          </span>
          <span className="text-[14px] font-semibold text-[var(--at-ink)] truncate leading-tight">
            {data.title}
          </span>
        </div>
        {safeHref && (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Open ${data.domain} in new tab`}
            className="at-btn-ghost at-focus-ring w-7 h-7 inline-flex items-center justify-center shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.7} />
          </a>
        )}
      </div>
      <p className="text-[12px] leading-[1.45] text-[var(--at-ink-2)] line-clamp-2">
        {data.excerpt}
      </p>
    </div>
  );
}

/* ── 5. Roadmap Matrix ────────────────────────────────────────────────────── */

export interface AtelierRoadmapMatrixProps {
  data: AtelierRoadmapMatrixData;
  selected?: boolean;
  onSelect?: () => void;
  onAddItem?: (rowId: string, colIndex: number) => void;
  className?: string;
}

export function AtelierRoadmapMatrix({
  data,
  selected,
  onSelect,
  onAddItem,
  className,
}: AtelierRoadmapMatrixProps) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={`Roadmap matrix: ${data.title}`}
      onClick={onSelect}
      className={cn(
        'at-card at-focus-ring overflow-hidden min-w-0',
        selected && 'at-card-selected',
        className
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--at-border-strong)] bg-[var(--at-surface-sub)]">
              <th className="w-[116px] px-3 py-2 text-[12px] font-semibold text-[var(--at-ink-muted)] border-r border-[var(--at-border)]">
                {data.title}
              </th>
              {data.columns.map((col, idx) => (
                <th
                  key={idx}
                  className="px-3 py-2 text-[12px] font-semibold text-[var(--at-ink)] border-r last:border-r-0 border-[var(--at-border)]"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => {
              const rowTone = getPastelSwatchVars(row.tint);
              return (
                <tr key={row.id} className="border-b last:border-b-0 border-[var(--at-border)]">
                  <td
                    style={{ backgroundColor: rowTone.bg, color: rowTone.ink }}
                    className="px-3 py-2.5 text-[12px] font-semibold leading-[1.3] align-middle border-r border-[var(--at-border)]"
                  >
                    {row.label}
                  </td>
                  {data.columns.map((_, colIdx) => {
                    const cellItems = row.items[colIdx] ?? [];
                    return (
                      <td
                        key={colIdx}
                        className="p-2 align-top border-r last:border-r-0 border-[var(--at-border)] bg-[var(--at-surface)]"
                      >
                        <div className="flex flex-wrap gap-1.5">
                          {cellItems.map((item) => {
                            if (item.status) {
                              return (
                                <div
                                  key={item.id}
                                  className="px-2.5 py-2 bg-[var(--at-surface)] border border-[var(--at-border-strong)] flex flex-col gap-1.5 min-w-[128px] max-w-[180px]"
                                  style={{ borderRadius: 'var(--at-r-sm)' }}
                                >
                                  <span className="text-[12px] font-semibold text-[var(--at-ink)] leading-[1.3]">
                                    {item.text}
                                  </span>
                                  <div className="flex items-center flex-wrap gap-1.5">
                                    {item.tag && (
                                      <span
                                        className="px-1.5 py-0.5 text-[11px] font-medium bg-[var(--at-surface-sub)] text-[var(--at-ink-muted)]"
                                        style={{ borderRadius: 'var(--at-r-sm)', fontFamily: 'var(--at-font-mono)' }}
                                      >
                                        {item.tag}
                                      </span>
                                    )}
                                    <AtelierStatusPill status={item.status} />
                                    {item.dueDate && (
                                      <span className="text-[12px] text-[var(--at-ink-muted)] tabular-nums">
                                        {item.dueDate}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            }

                            const chipTone = getPastelSwatchVars(item.tint ?? 'butter');
                            return (
                              <span
                                key={item.id}
                                style={{
                                  backgroundColor: chipTone.bg,
                                  color: chipTone.ink,
                                  borderRadius: 'var(--at-r-sm)',
                                }}
                                className="px-2.5 py-2 text-[12px] font-medium leading-[1.3] max-w-[116px]"
                              >
                                {item.text}
                              </span>
                            );
                          })}
                          {onAddItem && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddItem(row.id, colIdx);
                              }}
                              aria-label={`Add item to ${row.label}, ${data.columns[colIdx]}`}
                              className="at-btn-ghost at-focus-ring h-7 px-2 inline-flex items-center gap-1 text-[12px] text-[var(--at-ink-muted)]"
                            >
                              <Plus className="w-3 h-3" strokeWidth={1.8} />
                              Add
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── 6. Structured Detail Inspector Card (Image 4: Product Revamp) ────────── */

export interface AtelierDetailInspectorProps {
  data: AtelierDetailInspectorData;
  onUpdate?: (patch: Partial<AtelierDetailInspectorData>) => void;
  onClose?: () => void;
  onPushToPlan?: () => void;
  pushBusy?: boolean;
  className?: string;
}

export function AtelierDetailInspectorCard({
  data,
  onUpdate,
  onClose,
  onPushToPlan,
  pushBusy,
  className,
}: AtelierDetailInspectorProps) {
  const avatarTone = getPastelSwatchVars(data.assignee?.tone ?? 'periwinkle');
  const priorityMeta = ATELIER_PRIORITY_META[data.priority];
  const priorities: readonly AtelierPriority[] = ['low', 'medium', 'high', 'urgent'];

  return (
    <div
      role="dialog"
      aria-label={`Inspector: ${data.title}`}
      className={cn(
        'at-card at-card-selected w-full max-w-[312px] p-4 flex flex-col gap-3',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          {onUpdate ? (
            <input
              type="text"
              aria-label="Object title"
              value={data.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="w-full bg-transparent text-[15px] font-semibold tracking-[-0.015em] text-[var(--at-ink)] at-focus-ring px-1 -mx-1"
              style={{ borderRadius: 'var(--at-r-sm)' }}
            />
          ) : (
            <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--at-ink)] truncate">
              {data.title}
            </h4>
          )}
          {data.externalKey && (
            <span
              className="text-[12px] text-[var(--at-ink-muted)] tabular-nums"
              style={{ fontFamily: 'var(--at-font-mono)' }}
            >
              {data.externalKey}
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="at-btn-ghost at-focus-ring w-7 h-7 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.7} />
          </button>
        )}
      </div>

      <div className="flex flex-col border-t border-[var(--at-border)] pt-2">
        <div className="h-9 flex items-center gap-2">
          <span className="w-[88px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-ink-muted)] shrink-0">
            <Target className="w-3.5 h-3.5" strokeWidth={1.7} />
            Status
          </span>
          <AtelierStatusPill
            status={data.status}
            onClick={
              onUpdate
                ? () => {
                    const idx = ATELIER_STATUS_ORDER.indexOf(data.status);
                    onUpdate({ status: ATELIER_STATUS_ORDER[(idx + 1) % ATELIER_STATUS_ORDER.length] });
                  }
                : undefined
            }
          />
        </div>

        <div className="h-9 flex items-center gap-2">
          <span className="w-[88px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-ink-muted)] shrink-0">
            <User className="w-3.5 h-3.5" strokeWidth={1.7} />
            Assignee
          </span>
          {data.assignee ? (
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--at-ink)] min-w-0">
              <span
                style={{ backgroundColor: avatarTone.bg, color: avatarTone.ink }}
                className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-semibold shrink-0"
              >
                {data.assignee.initials}
              </span>
              <span className="truncate">{data.assignee.name}</span>
            </span>
          ) : (
            <span className="text-[13px] text-[var(--at-ink-muted)]">Unassigned</span>
          )}
        </div>

        <div className="h-9 flex items-center gap-2">
          <span className="w-[88px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-ink-muted)] shrink-0">
            <Flag className="w-3.5 h-3.5" strokeWidth={1.7} />
            Priority
          </span>
          <button
            type="button"
            disabled={!onUpdate}
            onClick={() => {
              if (!onUpdate) return;
              const idx = priorities.indexOf(data.priority);
              onUpdate({ priority: priorities[(idx + 1) % priorities.length] });
            }}
            aria-label={`Priority: ${priorityMeta.label}. Click to cycle.`}
            className="at-btn-ghost at-focus-ring inline-flex items-center gap-1.5 h-7 px-2 -ml-2 text-[13px] font-medium text-[var(--at-ink)] disabled:opacity-100"
          >
            <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} style={{ color: priorityMeta.colorVar }} />
            {priorityMeta.label}
          </button>
        </div>

        {data.dueDate && (
          <div className="h-9 flex items-center gap-2">
            <span className="w-[88px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-ink-muted)] shrink-0">
              <Calendar className="w-3.5 h-3.5" strokeWidth={1.7} />
              Due date
            </span>
            <span className="text-[13px] font-medium text-[var(--at-ink)] tabular-nums">
              {data.dueDate}
            </span>
          </div>
        )}

        {data.linkedUrl && sanitizeExternalUrl(data.linkedUrl) && (
          <div className="h-9 flex items-center gap-2 min-w-0">
            <span className="w-[88px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-ink-muted)] shrink-0">
              <Link2 className="w-3.5 h-3.5" strokeWidth={1.7} />
              Link
            </span>
            <a
              href={sanitizeExternalUrl(data.linkedUrl)!}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-medium text-[var(--at-accent)] truncate hover:underline at-focus-ring"
            >
              Open reference
            </a>
          </div>
        )}
      </div>

      {onPushToPlan && (
        <div className="pt-2 border-t border-[var(--at-border)] flex items-center justify-end">
          <button
            type="button"
            disabled={pushBusy}
            aria-busy={pushBusy || undefined}
            onClick={onPushToPlan}
            className="at-btn-primary at-focus-ring h-8 px-3 inline-flex items-center gap-1.5 text-[12px]"
          >
            {pushBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />}
            Push to Plan
          </button>
        </div>
      )}
    </div>
  );
}
