import { useEffect, useState, type KeyboardEvent } from 'react';
import { evaluateMathExpression } from '../dice/parser';

interface InlineStatNumberProps {
  value: number;
  ariaLabel: string;
  editable: boolean;
  formatDisplay?: (val: number) => string;
  className?: string;
  inputClassName?: string;
  onCommit: (next: number) => void;
}

export function InlineStatNumber({
  value,
  ariaLabel,
  editable,
  formatDisplay,
  className = '',
  inputClassName = 'w-14',
  onCommit,
}: InlineStatNumberProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  const display = formatDisplay ? formatDisplay(value) : String(value);

  if (!editable) {
    return <span className={className}>{display}</span>;
  }

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(String(value));
      return;
    }
    const evaluated = evaluateMathExpression(trimmed, value);
    setDraft(String(evaluated));
    if (evaluated !== value) {
      onCommit(evaluated);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditing(false);
      setDraft(String(value));
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        title="Click to edit inline"
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        className={`inline-block cursor-text rounded px-1 -mx-0.5 border-b border-dashed border-current/40 hover:bg-black/10 transition-colors ${className}`}
      >
        {display}
      </button>
    );
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      className={`${inputClassName} text-center font-mono text-sm px-1 py-0.5 rounded bg-white text-gray-900 border border-indigo-500 outline-none ring-2 ring-indigo-300/60 select-text`}
    />
  );
}

interface InlineStatTextProps {
  value: string;
  ariaLabel: string;
  editable: boolean;
  className?: string;
  onCommit: (next: string) => void;
}

export function InlineStatText({
  value,
  ariaLabel,
  editable,
  className = '',
  onCommit,
}: InlineStatTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  if (!editable) {
    return <span className={className}>{value}</span>;
  }

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onCommit(trimmed);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditing(false);
      setDraft(value);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        title="Click to edit inline"
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        className={`inline-block text-left cursor-text rounded px-1 -mx-0.5 border-b border-dashed border-current/40 hover:bg-black/10 transition-colors ${className}`}
      >
        {value || '—'}
      </button>
    );
  }

  return (
    <input
      type="text"
      aria-label={ariaLabel}
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      className="min-w-[120px] max-w-full text-sm px-1.5 py-0.5 rounded bg-white text-gray-900 border border-indigo-500 outline-none ring-2 ring-indigo-300/60 select-text"
    />
  );
}
