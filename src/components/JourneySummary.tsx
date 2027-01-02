import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { journeySummary, type SummaryKind } from '../game/summary';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  kind: SummaryKind;
}

export default function JourneySummary({ state, kind }: Props) {
  const text = journeySummary(state, kind);
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    setStatus(ok ? 'copied' : 'failed');
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus('idle'), 2600);
  };

  return (
    <div className="journey-summary">
      <div className="journey-summary-head">
        <span className="journey-summary-title">Journey Summary</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
          {status === 'copied' ? <Check size={14} /> : <Copy size={14} />} {status === 'copied' ? 'Copied' : 'Copy Summary'}
        </button>
      </div>
      <p className="journey-summary-text">{text}</p>
      {status === 'copied' && <p className="journey-summary-msg">Journey summary copied to your clipboard.</p>}
      {status === 'failed' && <p className="journey-summary-msg fail">This browser could not copy the text. Select it above and copy it yourself.</p>}
    </div>
  );
}
