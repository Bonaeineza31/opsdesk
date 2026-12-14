import type { ReactNode } from 'react';

/** Dimmed overlay that closes when the backdrop itself is clicked. */
export function ModalBackdrop({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {children}
    </div>
  );
}
