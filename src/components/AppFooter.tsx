import Link from 'next/link';

export function AppFooter() {
  return (
    <footer className="app-footer">
      <nav className="app-footer__links" aria-label="Footer">
        <Link href="/about">About</Link>
        <span aria-hidden="true">&middot;</span>
        <Link href="/download">Desktop</Link>
        <span aria-hidden="true">&middot;</span>
        <Link href="/privacy">Privacy</Link>
        <span aria-hidden="true">&middot;</span>
        <Link href="/licenses">Licenses</Link>
      </nav>
      <div className="app-footer__credit">
        Built with <span className="app-footer__heart" aria-label="love">&hearts;</span> by{' '}
        <a
          href="https://github.com/Shivvam"
          target="_blank"
          rel="noopener noreferrer"
        >
          Shivvam
        </a>
      </div>
    </footer>
  );
}
