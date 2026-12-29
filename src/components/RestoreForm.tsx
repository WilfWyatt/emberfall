import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { decodeSaveCode } from '../game/backup';
import type { GameState } from '../game/types';

interface Props {
  onRestored: (state: GameState) => void;
  onCancel: () => void;
}

export default function RestoreForm({ onRestored, onCancel }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const state = await decodeSaveCode(code);
      if (!mounted.current) return;
      onRestored(state);
    } catch (e) {
      if (!mounted.current) return;
      setError(e instanceof Error ? e.message : 'That save code could not be read.');
      setBusy(false);
    }
  };

  return (
    <div className="restore-form">
      <p className="restore-warning">Restoring a backup replaces the journey saved in this browser.</p>
      <label className="restore-label" htmlFor="restore-code">Save code</label>
      <textarea
        id="restore-code"
        className="restore-input"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Paste your Emberfall save code here"
        rows={3}
        spellCheck={false}
        autoComplete="off"
      />
      {error && <p className="restore-error" role="alert">{error}</p>}
      <div className="menu-button-row">
        <button className="btn btn-primary" onClick={restore} disabled={busy || !code.trim()}>
          <RotateCcw size={16} /> {busy ? 'Restoring…' : 'Restore Journey'}
        </button>
        <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </div>
  );
}
