import { useState, type ReactNode } from 'react';
import { InfoIcon } from './Icons.js';

interface PopoverInfoProps {
  label: string;
  title: string;
  body: string;
}

export function PopoverInfo({ label, title, body }: PopoverInfoProps): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <span className="envolve-i">
      <button
        type="button"
        className="i-botao"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <InfoIcon />
      </button>
      {open && (
        <div className="popover-box" role="note">
          <div className="popover-titulo">{title}</div>
          <div>{body}</div>
        </div>
      )}
    </span>
  );
}
