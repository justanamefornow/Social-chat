import React from 'react';

const GREEK: Record<string, string> = {
  '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ',
  '\\epsilon': 'ε', '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ',
  '\\pi': 'π', '\\sigma': 'σ', '\\phi': 'φ', '\\omega': 'ω',
  '\\Delta': 'Δ', '\\Sigma': 'Σ', '\\Omega': 'Ω', '\\Pi': 'Π',
  '\\infty': '∞', '\\pm': '±', '\\times': '×', '\\cdot': '·',
  '\\div': '÷', '\\neq': '≠', '\\leq': '≤', '\\geq': '≥',
  '\\approx': '≈', '\\rightarrow': '→', '\\leftarrow': '←',
  '\\Rightarrow': '⇒', '\\sum': '∑', '\\prod': '∏', '\\int': '∫',
  '\\partial': '∂', '\\nabla': '∇', '\\forall': '∀', '\\exists': '∃',
  '\\in': '∈', '\\quad': '  ', '\\qquad': '    ',
};

/**
 * 100% offline zero-CDN LaTeX-to-Unicode/HTML formatter for math blocks and inline equations.
 */
export function formatLatexOffline(latex: string): string {
  let out = latex
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // \text{...}
  out = out.replace(/\\text\{([^}]*)\}/g, '<span class="font-sans not-italic">$1</span>');
  // \frac{a}{b}
  out = out.replace(
    /\\frac\{([^}]*)\}\{([^}]*)\}/g,
    '<span class="inline-flex flex-col items-center align-middle mx-1 leading-tight text-[0.9em]"><span class="border-b border-current px-1 pb-0.5">$1</span><span class="px-1 pt-0.5">$2</span></span>'
  );
  // \sqrt{x}
  out = out.replace(/\\sqrt\{([^}]*)\}/g, '√<span class="border-t border-current px-0.5">$1</span>');
  // ^{...} and _{...}
  out = out.replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>');
  out = out.replace(/_\{([^}]*)\}/g, '<sub>$1</sub>');
  out = out.replace(/\^([a-zA-Z0-9])/g, '<sup>$1</sup>');
  out = out.replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>');

  for (const [cmd, sym] of Object.entries(GREEK)) {
    out = out.split(cmd).join(sym);
  }

  return out;
}

export const MathDisplay: React.FC<{ expression: string; inline?: boolean }> = ({
  expression,
  inline = false,
}) => {
  const html = formatLatexOffline(expression || 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');
  if (inline) {
    return (
      <span
        className="font-serif italic px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return (
    <div
      className="font-serif italic text-lg tracking-wide text-center text-neutral-900 dark:text-[#ECECEF] py-2 overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
