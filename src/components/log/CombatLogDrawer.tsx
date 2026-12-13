import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { LogEntry } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';

function LogItem({ entry }: { entry: LogEntry }) {
  return (
    <div className="flex items-start gap-2 leading-snug">
      <span className="text-gray-500 flex-shrink-0">[{entry.timestamp}]</span>
      <div className="flex-1 min-w-0 break-words">
        {entry.kind === 'roll' && entry.roll ? (
          <div>
            Rolled <strong className="text-white">{entry.roll.expression}</strong>{' '}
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
                  {line.roll} {line.bonus >= 0 ? `+ ${line.bonus}` : `- ${Math.abs(line.bonus)}`}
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
  const isCompendiumOpen = useTrackerStore((s) => s.isCompendiumOpen);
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
  }, [logs, isLogOpen]);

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

  return (
    <section
      aria-label="Combat Log"
      className={`fixed left-0 z-30 flex flex-col items-center transition-[bottom,right] duration-300 ease-in-out ${
        isLogOpen ? 'bottom-0' : '-bottom-[200px]'
      } ${isCompendiumOpen ? 'right-[340px]' : 'right-0'}`}
    >
      {/* Handle */}
      <button
        type="button"
        onClick={toggleLog}
        aria-expanded={isLogOpen}
        className="w-40 h-10 bg-gray-700 hover:bg-gray-800 rounded-t-2xl flex items-center justify-center shadow-lg cursor-pointer transition-colors"
      >
        <span className="text-white font-bold uppercase tracking-widest text-sm">
          Log
        </span>
      </button>

      {/* Log Body */}
      <div className="w-full h-[200px] bg-gray-900 border-t border-gray-600 flex flex-col">
        <div
          ref={scrollRef}
          data-testid="log-display"
          className="flex-1 overflow-y-auto p-3 text-white font-mono text-sm space-y-1.5 log-scrollbar select-text"
        >
          {logs.map((entry) => (
            <LogItem key={entry.id} entry={entry} />
          ))}
        </div>

        <div className="border-t border-gray-700 flex">
          <input
            type="text"
            aria-label="Combat log input"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setHistoryIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a note or /roll 2d20kh1 + 5 and press Enter..."
            className="flex-1 bg-gray-800 text-white font-mono text-sm px-4 py-2.5 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={onTriggerD20}
            className="flex-shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 text-sm transition-colors cursor-pointer"
          >
            d20 (R)
          </button>
        </div>
      </div>
    </section>
  );
}
