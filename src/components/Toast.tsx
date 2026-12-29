import type { GameState } from '../game/types';

export default function Toast({ notice }: { notice: GameState['notice'] }) {
  if (!notice) return null;
  return (
    <div className={`toast toast-${notice.tone}`} role="status" aria-live="polite">
      <span className="toast-mark" />
      {notice.text}
    </div>
  );
}
