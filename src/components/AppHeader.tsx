import Link from 'next/link';

export function AppHeader() {
  return (
    <header className="app-header">
      <Link href="/" className="brand">
        <span>OpenDocTTS</span>
        <span className="badge">Offline-first v0.1</span>
      </Link>
      <nav className="nav-links" aria-label="Primary">
        <Link href="/">Home</Link>
        <Link href="/help/">Help</Link>
        <Link href="/faq/">FAQ</Link>
        <Link href="/compare/">Compare</Link>
        <Link href="/download/">Download</Link>
        <Link href="/about/">About</Link>
        <Link href="/privacy/">Privacy</Link>
        <Link href="/licenses/">Licenses</Link>
        <a
          href="https://github.com/Shivvam/opendocsTTS"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
        </a>
      </nav>
    </header>
  );
}
