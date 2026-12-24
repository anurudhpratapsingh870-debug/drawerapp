import * as React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Button } from './Button';

export interface ModuleErrorBoundaryProps {
  moduleName: string;
  resetKey?: string;
  onReturnHome?: () => void;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Scoped error boundary for lazy-loaded studios, workspace pages, and modals.
 * Ensures a runtime fault inside one module never blanks the entire app shell,
 * offering a crisp Retry action and Return Home escape hatch.
 */
export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  state: ModuleErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: unknown): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error || 'Unexpected error'),
    };
  }

  componentDidUpdate(prevProps: ModuleErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ModuleErrorBoundary:${this.props.moduleName}]`, error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-[320px] w-full flex items-center justify-center p-6 bg-[var(--velum-bg)] text-[var(--velum-ink)]"
      >
        <div className="w-full max-w-md rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 shadow-[var(--shadow-l2)] space-y-4">
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-[9px] bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] flex items-center justify-center shrink-0">
              <AlertTriangle className="size-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)]">
                {this.props.moduleName} couldn&apos;t load
              </h2>
              <p className="text-[12.5px] leading-snug text-[var(--velum-ink-muted)]">
                Your saved workspace data is safe. Retry loading this view or return to Workspace Home.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <details className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] px-3 py-2 text-[11.5px] text-[var(--velum-ink-secondary)]">
              <summary className="cursor-pointer font-medium select-none">
                Technical details
              </summary>
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[11px] text-[var(--velum-ink-muted)]">
                {this.state.errorMessage}
              </pre>
            </details>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button variant="primary" size="sm" onClick={this.handleRetry}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
            {this.props.onReturnHome && (
              <Button variant="secondary" size="sm" onClick={this.props.onReturnHome}>
                <Home className="size-3.5" aria-hidden="true" />
                <span>Workspace Home</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
