import React from 'react';
import { VelumBrandMark } from './icons/VelumIcons';
import { VelumButton } from './ui/VelumPrimitives';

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

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--velum-bg)] p-6">
          <div className="max-w-md w-full bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] rounded-[16px] p-7 shadow-[var(--velum-shadow-lg)] text-center space-y-4">
            <div className="flex justify-center">
              <VelumBrandMark size={36} />
            </div>
            <div className="font-display text-lg font-bold text-[var(--velum-ink)]">
              Studio canvas hit an unexpected state
            </div>
            <p className="text-xs text-[var(--velum-ink-secondary)] break-words leading-relaxed">
              {this.state.errorMessage.slice(0, 260)}
            </p>
            <div className="pt-1">
              <VelumButton
                variant="primary"
                size="md"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.reload();
                }}
              >
                Reload Calque Studio
              </VelumButton>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
