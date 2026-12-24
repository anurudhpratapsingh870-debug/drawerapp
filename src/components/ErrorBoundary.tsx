import React from 'react';
import { Button, ErrorState } from '@/src/components/ui';
import { VelumBrandMark } from './icons/VelumIcons';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Calque Studio ErrorBoundary caught:', error);
  }

  private handleTryAgain = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReloadApp = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          data-testid="calque-error-boundary"
          className="min-h-screen w-full flex items-center justify-center bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-6 overflow-x-hidden"
        >
          <div className="max-w-lg w-full min-w-0 space-y-4">
            <div className="flex items-center gap-2.5 px-1">
              <VelumBrandMark size={24} />
              <span className="font-display text-[15px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)]">
                Calque Studio
              </span>
            </div>

            <ErrorState
              testId="error-boundary-fallback"
              title="Studio canvas hit an unexpected state"
              message={
                this.state.errorMessage.slice(0, 260) ||
                'Your local vault changes are preserved. Try recovering this view or reload the app.'
              }
              retryLabel="Try again"
              onRetry={this.handleTryAgain}
              secondarySlot={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={this.handleReloadApp}
                >
                  Reload app
                </Button>
              }
            />
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
