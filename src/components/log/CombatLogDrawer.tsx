import { X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { LogEntry } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';
import { QuickDiceTrayWidget } from '../../theme/widgets/QuickDiceTrayWidget';

function LogItem({ entry }: { entry: LogEntry }) {
  return (
    <div className="flex items-start gap-2 leading-snug">
      <span className="text-gray-500 flex-shrink-0">[{entry.timestamp}]</span>
      <div className="flex-1 min-w-0 break-words">
        {entry.kind === 'roll' && entry.roll ? (
          <div>
            {entry.roll.label ? (
              <>
                <strong className="text-indigo-300">{entry.roll.label}</strong>{' '}
                <span className="text-gray-400">({entry.roll.expression})</span>
              </>
            ) : (
              <>
                Rolled <strong className="text-white">{entry.roll.expression}</strong>
              </>
            )}{' '}
            &rarr;{' '}
            <strong className="text-lg text-yellow-300">{entry.roll.total}</strong>
            {entry.roll.breakdown && (
              <div className="text-gray-400 text-xs">{entry.roll.breakdown}</div>
            )}
          </div>
        ) : entry.kind === 'initiative' && entry.initiativeLines ? (
          <div>
            <strong className="text-indigo-300">--- Initiative Rolls ---</strong>
            <ul className="pl-3 space-y-0.5 mt-0.5">
              {entry.initiativeLines.map((line, i) => (
                <li key={`${line.name}-${i}`}>
                  <strong>{line.name}</strong> rolled{' '}
                  <span className="text-yellow-300 font-bold">{line.total}</span> (d20:{' '}
                  {line.roll}{' '}
                  {line.bonus >= 0 ? `+ ${line.bonus}` : `- ${Math.abs(line.bonus)}`}
                  )
                </li>
              ))}
            </ul>
            {entry.tieNote && (
              <div className="text-gray-400 text-xs mt-0.5">
                (Ties were resolved randomly.)
              </div>
            )}
          </div>
        ) : entry.kind === 'error' ? (
          <span className="text-red-400">{entry.message}</span>
        ) : (
          <span className="text-gray-100">{entry.message}</span>
        )}
      </div>
    </div>
  );
}

export function CombatLogDrawer({ onTriggerD20 }: { onTriggerD20: () => void }) {
  const isLogOpen = useTrackerStore((s) => s.isLogOpen);
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);
  const toggleLog = useTrackerStore((s) => s.toggleLog);
  const logs = useTrackerStore((s) => s.logs);
  const addLog = useTrackerStore((s) => s.addLog);
  const executeRollExpression = useTrackerStore((s) => s.executeRollExpression);

  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [draftBeforeHistory, setDraftBeforeHistory] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, isLogOpen, mobileActiveTab]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      if (historyIndex === -1) {
        setDraftBeforeHistory(input);
        setHistoryIndex(0);
        setInput(history[history.length - 1]);
      } else if (historyIndex < history.length - 1) {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setInput(history[history.length - 1 - nextIdx]);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      if (historyIndex === 0) {
        setHistoryIndex(-1);
        setInput(draftBeforeHistory);
      } else {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setInput(history[history.length - 1 - nextIdx]);
      }
      return;
    }

    if (e.key === 'Enter' && input.trim() !== '') {
      e.preventDefault();
      const text = input.trim();

      setHistory((prev) => {
        if (prev[prev.length - 1] === text) return prev;
        return [...prev, text].slice(-25);
      });
      setHistoryIndex(-1);
      setDraftBeforeHistory('');
      setInput('');

      if (/^\/roll\s+/i.test(text)) {
        const expr = text.replace(/^\/roll\s+/i, '').trim();
        executeRollExpression(expr, true);
      } else {
        addLog({ kind: 'text', message: text });
      }
    }
  };

  const containerVisibilityClass = `${mobileActiveTab === 'log' ? 'flex' : 'hidden'} ${
    isLogOpen ? 'lg:flex' : 'lg:hidden'
  }`;

  return (
    <section
      aria-label="Combat Log"
      className={`${containerVisibilityClass} flex-col w-full h-full lg:h-[210px] flex-shrink-0 bg-gray-900 border-t border-gray-700 z-20 pb-16 lg:pb-0`}
    >
      {/* Compact Header */}
      <div className="px-3 py-1.5 bg-gray-800 border-b border-gray-700 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-gray-300 flex-shrink-0">
            Combat Log
          </span>
          <QuickDiceTrayWidget />
        </div>
        <button
          type="button"
          aria-label="Close Combat Log"
          onClick={toggleLog}
          className="hidden lg:inline-flex items-center justify-center w-6 h-6 rounded text-gray-400 hover:text-white hover:bg-gray-700 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Entries */}
      <div
        ref={scrollRef}
        data-testid="log-display"
        className="flex-1 overflow-y-auto p-3 text-white font-mono text-sm space-y-1.5 log-scrollbar select-text"
      >
        {logs.map((entry) => (
          <LogItem key={entry.id} entry={entry} />
        ))}
      </div>

      {/* Input & d20 */}
      <div className="border-t border-gray-700 flex flex-shrink-0">
        <input
          type="text"
          aria-label="Combat log input"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setHistoryIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Type a note or /roll 2d20kh1 + 5..."
          className="flex-1 min-w-0 bg-gray-800 text-white font-mono text-sm px-3 sm:px-4 py-2.5 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={onTriggerD20}
          className="flex-shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 text-sm transition-colors cursor-pointer"
        >
          d20
        </button>
      </div>
    </section>
  );
}
