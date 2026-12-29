import React from 'react';
import { PanelRightOpen } from 'lucide-react';
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from './Drawer';
import { Button } from './Button';

/** Keep the selected object visible on phones until its details are requested. */
export function StudioSidePanel({ label, children, initialWidth = 328 }: {
  label: string;
  children: React.ReactNode;
  initialWidth?: number;
}) {
  const [width, setWidth] = React.useState(initialWidth);
  const [compact, setCompact] = React.useState(() => typeof window !== 'undefined' && window.innerWidth < 1024);
  const drag = React.useRef<{ x: number; width: number } | null>(null);
  React.useEffect(() => {
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setCompact(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  if (compact) return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button className="suite-panel-trigger" variant="secondary" size="sm">
          <PanelRightOpen size={16} aria-hidden />{label}
        </Button>
      </DrawerTrigger>
      <DrawerContent side="bottom" aria-describedby={undefined}>
        <DrawerTitle className="px-4 py-3">{label}</DrawerTitle>
        <div className="suite-panel-mobile">{children}</div>
      </DrawerContent>
    </Drawer>
  );
  const resize = (value: number) => setWidth(Math.max(288, Math.min(480, value)));
  return (
    <div className="suite-panel" style={{ width }}>
      <div role="separator" aria-orientation="vertical" aria-label={`Resize ${label}`}
        aria-valuenow={width} aria-valuemin={288} aria-valuemax={480} tabIndex={0}
        className="suite-panel-grip"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, width };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current) resize(drag.current.width + drag.current.x - e.clientX);
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onDoubleClick={() => resize(initialWidth)}
        onKeyDown={(e) => {
          const next = { ArrowLeft: width + 16, ArrowRight: width - 16, Home: 288, End: 480 }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          e.stopPropagation();
          resize(next);
        }}
      />
      {children}
    </div>
  );
}
