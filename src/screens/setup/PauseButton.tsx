/** 44px pause and play button for the moving pictures on screens 08 and 09. It stops animation only. */
export function PauseButton({ paused, onToggle }: { paused: boolean; onToggle(): void }) {
  return (
    <button
      type="button"
      className="import-screen__pause"
      aria-label={paused ? "Play background motion" : "Pause background motion"}
      aria-pressed={paused}
      onClick={onToggle}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {paused ? <path d="M8 5l11 7-11 7z" /> : <path d="M9 5v14M15 5v14" />}
      </svg>
    </button>
  );
}
