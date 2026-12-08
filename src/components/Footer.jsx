import React from 'react';
import { Link } from 'react-router-dom';
import { SUPPORT_MAILTO } from '../utils/support';

export default function Footer({ className = '', compact = false }) {
  const linkClass =
    'text-brand-primary font-medium underline underline-offset-2 hover:text-brand-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded';

  const builtBy = (
    <>
      Built by{' '}
      <a
        target="_blank"
        rel="noopener noreferrer"
        href="https://ziyadhyder.dev/"
        className={linkClass}
      >
        Ziyad Hyder
      </a>
    </>
  );

  const navLinks = (
    <nav aria-label="Footer links" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      <Link to="/terms" className={linkClass}>
        Terms
      </Link>
      <span aria-hidden="true" className="text-ink-secondary/40">·</span>
      <Link to="/privacy" className={linkClass}>
        Privacy
      </Link>
      <span aria-hidden="true" className="text-ink-secondary/40">·</span>
      <a href={SUPPORT_MAILTO} className={linkClass}>
        Support
      </a>
    </nav>
  );

  if (compact) {
    return (
      <footer className={`w-full py-4 text-center text-xs text-ink-primary/75 ${className}`}>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-2">
          <span>{builtBy}</span>
          <span aria-hidden="true" className="text-ink-secondary/40 hidden sm:inline">·</span>
          {navLinks}
        </div>
      </footer>
    );
  }

  return (
    <footer className={`w-full py-6 text-center border-t border-brand-secondary/15 text-xs text-ink-primary/75 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 space-y-2">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          <span>{builtBy}</span>
          <span aria-hidden="true" className="text-ink-secondary/40 hidden sm:inline">·</span>
          {navLinks}
        </div>
        <p className="font-mono text-[11px] text-ink-primary/75 tracking-wider">v{__APP_VERSION__}</p>
      </div>
    </footer>
  );
}
