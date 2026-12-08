import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { UniXLogoMark } from './Navbar';
import Footer from './Footer';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../utils/support';

/**
 * Shared accessible layout for public legal and policy pages (/terms, /privacy).
 */
export default function LegalPageLayout({
  documentTitle,
  heading,
  subtitle,
  lastUpdated,
  sections,
  footerNote,
  siblingLink,
}) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = documentTitle;
    return () => {
      document.title = prevTitle;
    };
  }, [documentTitle]);

  return (
    <div className="min-h-screen flex flex-col bg-brand-bg text-ink-primary">
      <header className="sticky top-0 z-30 bg-brand-bg/95 backdrop-blur-md border-b border-brand-secondary/20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-ink-primary hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-lg"
          >
            <UniXLogoMark className="w-8 h-8 flex-shrink-0" />
            <span className="text-base font-bold tracking-tight">
              Uni<span className="text-brand-secondary">X</span>
            </span>
          </Link>

          <nav aria-label="Legal navigation" className="flex items-center gap-3 text-xs font-medium">
            {siblingLink && (
              <Link
                to={siblingLink.to}
                className="text-brand-secondary hover:text-brand-primary underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded"
              >
                {siblingLink.label}
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-brand-secondary/25 text-ink-primary hover:bg-brand-primary/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to UniX</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="bg-white rounded-2xl border border-brand-secondary/20 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="border-b border-brand-secondary/15 pb-5 space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink-primary">
              {heading}
            </h1>
            <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
              {subtitle}
            </p>
            <p className="text-[11px] font-mono text-ink-secondary">
              Last updated: {lastUpdated}
            </p>
          </div>

          <div className="space-y-6">
            {sections.map((section) => (
              <section key={section.id} aria-labelledby={`section-${section.id}`} className="space-y-2">
                <h2
                  id={`section-${section.id}`}
                  className="text-sm sm:text-base font-semibold text-ink-primary"
                >
                  {section.title}
                </h2>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-ink-primary/85 leading-relaxed">
                  {section.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="pt-4 border-t border-brand-secondary/15 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-ink-secondary">
            <span>
              Questions or reports:{' '}
              <a
                href={SUPPORT_MAILTO}
                className="font-medium text-brand-primary underline underline-offset-2 hover:text-brand-secondary"
              >
                {SUPPORT_EMAIL}
              </a>
            </span>
            {footerNote && <span className="italic">{footerNote}</span>}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
