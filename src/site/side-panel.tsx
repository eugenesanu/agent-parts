'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

const LEAVE_MS = 250;

/**
 * A panel that slides in from the right over a dimmed page, for reading beside what is on screen.
 * Escape, the cross and a press outside close it; the keyboard stays inside while it is open.
 */
export function SidePanel({
  open,
  onClose,
  title,
  sub,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub?: string;
  children: ReactNode;
}) {
  const node = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const dialog = node.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  // It leaves first, and only then is it closed.
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => {
      node.current?.close();
      setLeaving(false);
      onClose();
    }, LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, onClose]);

  return (
    <dialog
      ref={node}
      className="site-panel"
      data-leaving={leaving}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        setLeaving(true);
      }}
      onClick={(event) => {
        if (event.target === node.current) setLeaving(true);
      }}
    >
      <div className="site-panel-box">
        <button type="button" className="site-panel-close" aria-label="Close" onClick={() => setLeaving(true)}>
          <X aria-hidden />
        </button>
        <div className="site-panel-head">
          <h2 className="text-[18px] font-bold leading-7 tracking-[-0.01em] text-ink">{title}</h2>
          {sub && <p className="mt-1 text-sm leading-6 text-soft">{sub}</p>}
        </div>
        <div className="site-panel-body site-scroll">{children}</div>
      </div>
    </dialog>
  );
}
