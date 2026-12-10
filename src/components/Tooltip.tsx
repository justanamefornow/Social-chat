import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface TooltipProps {
  text: string;
  label?: string;
}

export const InfoTooltip: React.FC<TooltipProps> = ({ text, label = 'More information' }) => {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle ml-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 w-60 p-2.5 text-xs leading-relaxed font-normal text-left rounded-lg bg-neutral-900 text-neutral-100 dark:bg-[#232329] dark:text-[#ECECEF] border border-neutral-700 shadow-lg pointer-events-none whitespace-normal"
        >
          {text}
        </span>
      )}
    </span>
  );
};
