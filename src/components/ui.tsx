import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';


export function Modal({
  title,
  children,
  onClose,
  actions,
  className = '',
  labelledBy,
}: {
  title?: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  actions?: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <div className={`paper modal ${className}`}>
        {onClose && (
          <button className="icon-btn" style={{ float: 'right', marginLeft: 12 }} onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        )}
        {title && <h2 id={labelledBy}>{title}</h2>}
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

/** Ambient cloud layer for title/menu screens. */
export function Clouds() {
  const clouds = [
    { top: '8%', w: 520, h: 140, dur: 140, delay: -30 },
    { top: '22%', w: 380, h: 110, dur: 110, delay: -80 },
    { top: '64%', w: 600, h: 160, dur: 170, delay: -10 },
    { top: '78%', w: 300, h: 90, dur: 120, delay: -60 },
  ];
  return (
    <div className="clouds" aria-hidden>
      {clouds.map((c, i) => (
        <div
          key={i}
          className="cloud"
          style={{ top: c.top, width: c.w, height: c.h, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
        />
      ))}
    </div>
  );
}


export function Die({ value, rolling }: { value: number; rolling?: boolean }) {
  const layouts: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  return (
    <div className={`die ${rolling ? 'rolling' : ''}`} role="img" aria-label={`Die showing ${value}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={layouts[value]?.includes(i) ? 'pip' : ''} />
      ))}
    </div>
  );
}
