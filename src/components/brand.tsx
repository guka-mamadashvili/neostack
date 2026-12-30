export function Mark({className}: {className?: string}) {
  return <svg className={className} width="38" height="42" viewBox="0 0 72 80" fill="none" aria-hidden="true">
    <path d="M32 3.9a8 8 0 0 1 8 0l25 14.4a8 8 0 0 1 4 7v29.4a8 8 0 0 1-4 7L40 76.1a8 8 0 0 1-8 0L7 61.7a8 8 0 0 1-4-7V25.3a8 8 0 0 1 4-7Z" stroke="currentColor" strokeWidth="3.5"/>
    <path d="m15 47 21 12.2L57 47v6.6L36 66 15 53.6Zm0-10 21 12.2L57 37v6.6L36 56 15 43.6ZM14 30l22-12.7L58 30 36 42.7Z" fill="currentColor"/>
  </svg>;
}

export function Brand() {
  return <span className="brand"><Mark/><span>NEOSTACK</span></span>;
}
