import type { ReactNode } from 'react';
import { tokenizeRollText } from '../dice/tokenizer';

interface ClickableRollTextProps {
  text: string;
  onRoll: (expression: string) => void;
}

export function ClickableRollText({ text, onRoll }: ClickableRollTextProps) {
  if (!text) return null;
  const paragraphs = text.split(/\n+/);

  return (
    <>
      {paragraphs.map((paragraph, pIdx) => {
        const segments = tokenizeRollText(paragraph);
        return (
          <span key={pIdx} className={pIdx > 0 ? 'block mt-1.5' : ''}>
            {segments.map((seg, sIdx) =>
              seg.type === 'text' ? (
                <span key={sIdx}>{seg.text}</span>
              ) : (
                <button
                  key={sIdx}
                  type="button"
                  onClick={() => onRoll(seg.expression)}
                  title={`Click to roll ${seg.expression}`}
                  className="text-blue-600 hover:text-blue-800 underline font-semibold cursor-pointer px-0.5 rounded hover:bg-blue-50 transition-colors"
                >
                  {seg.display}
                </button>
              ),
            )}
          </span>
        );
      })}
    </>
  );
}

export function RollChip({
  label,
  expression,
  onRoll,
  className = '',
}: {
  label: ReactNode;
  expression: string;
  onRoll: (expr: string) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onRoll(expression)}
      title={`Click to roll ${expression}`}
      className={`inline-flex items-center px-1.5 py-0.5 rounded font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition-colors ${className}`}
    >
      {label}
    </button>
  );
}
