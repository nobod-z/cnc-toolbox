export type Tone = 'info' | 'warning' | 'danger';

/** Status text with a shape per tone, so it never relies on color alone. */
export function StatusMessage({ tone, children }: { tone: Tone; children: string }) {
  return (
    <p className={`ctr-status ctr-status-${tone}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {tone === 'warning' && <path d="M12 3 22 21H2zM12 10v5M12 17v2" />}
        {tone === 'danger' && <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8zM8 8l8 8M16 8l-8 8" />}
        {tone === 'info' && <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 11v6M12 7v2" />}
      </svg>
      <span>{children}</span>
    </p>
  );
}
