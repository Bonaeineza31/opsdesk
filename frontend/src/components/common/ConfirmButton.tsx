import { useState, type ReactNode } from 'react';

interface ConfirmButtonProps {
  children: ReactNode;
  confirmLabel?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  onConfirm: () => void | Promise<void>;
}

/** Two-step button: the first click asks "Are you sure?", the second runs the action. */
export function ConfirmButton({ children, confirmLabel = 'Confirm delete', className = '', disabled, ariaLabel, onConfirm }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return <button type="button" className={className} disabled={disabled} aria-label={ariaLabel} onClick={() => setArmed(true)}>{children}</button>;
  }
  return (
    <span className="confirm-inline">
      <button type="button" className="confirm-yes" onClick={() => { setArmed(false); void onConfirm(); }}>{confirmLabel}</button>
      <button type="button" className="confirm-no" onClick={() => setArmed(false)}>Cancel</button>
    </span>
  );
}
