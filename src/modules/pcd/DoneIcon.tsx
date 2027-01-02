/** Empty box, or a filled one with a check: readable without color. */
export function DoneIcon({ done }: { done: boolean }) {
  return (
    <svg
      className="pcd-done-icon"
      data-done={done || undefined}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      {done && <path d="M7 12.5L10.5 16L17 8.5" />}
    </svg>
  );
}
