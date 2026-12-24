import * as React from 'react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '../../utils/cn';

/**
 * Adapted from ReUI's free open-source Stepper primitive (`@reui/stepper`).
 * Uses `@radix-ui/react-slot` and semantic Calque tokens with full keyboard navigation.
 */
type StepperContextValue = {
  activeStep: number;
  setActiveStep: (step: number) => void;
  orientation: 'horizontal' | 'vertical';
  registerTrigger: (node: HTMLButtonElement | null) => void;
  triggerNodes: HTMLButtonElement[];
};

type StepItemContextValue = {
  step: number;
  state: 'active' | 'completed' | 'inactive' | 'loading';
  isDisabled: boolean;
  isLoading: boolean;
};

const StepperContext = createContext<StepperContextValue | undefined>(undefined);
const StepItemContext = createContext<StepItemContextValue | undefined>(undefined);

function useStepper() {
  const ctx = useContext(StepperContext);
  if (!ctx) throw new Error('useStepper must be used within a Stepper');
  return ctx;
}

function useStepItem() {
  const ctx = useContext(StepItemContext);
  if (!ctx) throw new Error('useStepItem must be used within a StepperItem');
  return ctx;
}

interface StepperProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultValue?: number;
  value?: number;
  onValueChange?: (value: number) => void;
  orientation?: 'horizontal' | 'vertical';
}

function Stepper({
  defaultValue = 1,
  value,
  onValueChange,
  orientation = 'horizontal',
  className,
  children,
  ...props
}: StepperProps) {
  const [activeStep, setInternalStep] = useState(defaultValue);
  const triggerNodesRef = useRef<HTMLButtonElement[]>([]);

  const registerTrigger = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return;
    if (!triggerNodesRef.current.includes(node)) {
      triggerNodesRef.current.push(node);
    }
  }, []);

  const currentStep = value ?? activeStep;
  const setActiveStep = useCallback(
    (step: number) => {
      if (value === undefined) setInternalStep(step);
      onValueChange?.(step);
    },
    [value, onValueChange]
  );

  const ctxValue = useMemo(
    () => ({
      activeStep: currentStep,
      setActiveStep,
      orientation,
      registerTrigger,
      triggerNodes: triggerNodesRef.current,
    }),
    [currentStep, setActiveStep, orientation, registerTrigger]
  );

  return (
    <StepperContext.Provider value={ctxValue}>
      <div
        role="tablist"
        aria-orientation={orientation}
        data-slot="stepper"
        data-orientation={orientation}
        className={cn('w-full', className)}
        {...props}
      >
        {children}
      </div>
    </StepperContext.Provider>
  );
}

interface StepperItemProps extends React.HTMLAttributes<HTMLDivElement> {
  step: number;
  completed?: boolean;
  disabled?: boolean;
  loading?: boolean;
}

function StepperItem({
  step,
  completed = false,
  disabled = false,
  loading = false,
  className,
  children,
  ...props
}: StepperItemProps) {
  const { activeStep } = useStepper();
  const state: StepItemContextValue['state'] =
    completed || step < activeStep
      ? 'completed'
      : activeStep === step
      ? 'active'
      : 'inactive';
  const isLoading = loading && step === activeStep;

  return (
    <StepItemContext.Provider value={{ step, state, isDisabled: disabled, isLoading }}>
      <div
        data-slot="stepper-item"
        data-state={state}
        className={cn(
          'group/step flex items-center justify-center gap-2 group-data-[orientation=horizontal]/stepper-nav:flex-row group-data-[orientation=vertical]/stepper-nav:flex-col',
          className
        )}
        {...props}
      >
        {children}
      </div>
    </StepItemContext.Provider>
  );
}

interface StepperTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
}

function StepperTrigger({
  asChild = false,
  className,
  children,
  tabIndex,
  ...props
}: StepperTriggerProps) {
  const { state, isLoading, step, isDisabled } = useStepItem();
  const { setActiveStep, activeStep, registerTrigger, triggerNodes } = useStepper();
  const btnRef = useRef<HTMLButtonElement>(null);
  const isSelected = activeStep === step;

  const setButton = (node: HTMLButtonElement | null) => {
    btnRef.current = node;
    if (node) registerTrigger(node);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActiveStep(step);
      return;
    }
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key) && btnRef.current) {
      const idx = triggerNodes.indexOf(btnRef.current);
      if (idx === -1) return;
      const nextIdx =
        e.key === 'ArrowRight' || e.key === 'ArrowDown'
          ? (idx + 1) % triggerNodes.length
          : (idx - 1 + triggerNodes.length) % triggerNodes.length;
      e.preventDefault();
      triggerNodes[nextIdx]?.focus();
    }
  };

  const Comp = asChild ? Slot : 'button';

  return (
    <Comp
      ref={setButton}
      role="tab"
      aria-selected={isSelected}
      tabIndex={typeof tabIndex === 'number' ? tabIndex : isSelected ? 0 : -1}
      data-slot="stepper-trigger"
      data-state={state}
      data-loading={isLoading || undefined}
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 rounded-full outline-none disabled:pointer-events-none disabled:opacity-50',
        className
      )}
      onClick={() => setActiveStep(step)}
      onKeyDown={handleKeyDown}
      disabled={isDisabled}
      {...props}
    >
      {children}
    </Comp>
  );
}

function StepperIndicator({ children, className }: React.ComponentProps<'div'>) {
  const { state } = useStepItem();
  return (
    <div
      data-slot="stepper-indicator"
      data-state={state}
      className={cn(
        'relative flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors',
        'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]',
        'data-[state=active]:border-[var(--velum-accent-brand)] data-[state=active]:bg-[var(--velum-accent-brand)] data-[state=active]:text-white',
        'data-[state=completed]:border-[var(--velum-accent-brand)] data-[state=completed]:bg-[var(--velum-accent-brand)] data-[state=completed]:text-white',
        className
      )}
    >
      {children}
    </div>
  );
}

function StepperSeparator({ className }: React.ComponentProps<'div'>) {
  const { state } = useStepItem();
  return (
    <div
      data-slot="stepper-separator"
      data-state={state}
      className={cn(
        'rounded-full bg-[var(--velum-border)] data-[state=completed]:bg-[var(--velum-accent-brand)] group-data-[orientation=horizontal]/stepper-nav:h-0.5 group-data-[orientation=horizontal]/stepper-nav:flex-1 group-data-[orientation=vertical]/stepper-nav:h-8 group-data-[orientation=vertical]/stepper-nav:w-0.5',
        className
      )}
    />
  );
}

function StepperTitle({ children, className }: React.ComponentProps<'h3'>) {
  const { state } = useStepItem();
  return (
    <h3
      data-slot="stepper-title"
      data-state={state}
      className={cn('text-[12.5px] leading-none font-medium text-[var(--velum-ink)]', className)}
    >
      {children}
    </h3>
  );
}

function StepperDescription({ children, className }: React.ComponentProps<'div'>) {
  const { state } = useStepItem();
  return (
    <div
      data-slot="stepper-description"
      data-state={state}
      className={cn('text-[11.5px] text-[var(--velum-ink-muted)]', className)}
    >
      {children}
    </div>
  );
}

function StepperNav({ children, className }: React.ComponentProps<'nav'>) {
  const { activeStep, orientation } = useStepper();
  return (
    <nav
      data-slot="stepper-nav"
      data-state={activeStep}
      data-orientation={orientation}
      className={cn(
        'group/stepper-nav inline-flex data-[orientation=horizontal]:w-full data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col',
        className
      )}
    >
      {children}
    </nav>
  );
}

function StepperPanel({ children, className }: React.ComponentProps<'div'>) {
  const { activeStep } = useStepper();
  return (
    <div data-slot="stepper-panel" data-state={activeStep} className={cn('w-full', className)}>
      {children}
    </div>
  );
}

interface StepperContentProps extends React.ComponentProps<'div'> {
  value: number;
  forceMount?: boolean;
}

function StepperContent({ value, forceMount, children, className }: StepperContentProps) {
  const { activeStep } = useStepper();
  const isActive = value === activeStep;
  if (!forceMount && !isActive) return null;
  return (
    <div
      data-slot="stepper-content"
      data-state={activeStep}
      className={cn('w-full', className, !isActive && forceMount && 'hidden')}
      hidden={!isActive && forceMount}
    >
      {children}
    </div>
  );
}

export {
  useStepper,
  useStepItem,
  Stepper,
  StepperItem,
  StepperTrigger,
  StepperIndicator,
  StepperSeparator,
  StepperTitle,
  StepperDescription,
  StepperPanel,
  StepperContent,
  StepperNav,
  type StepperProps,
  type StepperItemProps,
  type StepperTriggerProps,
  type StepperContentProps,
};
