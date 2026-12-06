import React, { useEffect, useId, useRef } from 'react';
import { HelpCircle, X, Lightbulb } from 'lucide-react';
import useModalA11y from '../hooks/useModalA11y';
import { getOnboardingTopic } from '../utils/onboarding';
import { trackEvent } from '../utils/analytics';

function ItemBody({ item }) {
  return (
    <div className="min-w-0">
      <p className="text-xs sm:text-sm font-semibold text-ink-primary">{item.heading}</p>
      <p className="text-xs text-ink-secondary leading-relaxed mt-0.5">{item.text}</p>
      {item.subItems && (
        <ul className="mt-1.5 space-y-1 list-disc pl-4 text-xs text-ink-secondary leading-relaxed">
          {item.subItems.map((sub) => (
            <li key={sub}>{sub}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function OnboardingModal({ topicId, auto = false, onClose }) {
  const topic = topicId ? getOnboardingTopic(topicId) : null;
  const isOpen = Boolean(topic);
  const titleId = useId();
  const ctaRef = useRef(null);
  const modalRef = useModalA11y(isOpen, onClose, { initialFocusRef: ctaRef });

  useEffect(() => {
    if (isOpen) {
      trackEvent('onboarding_view', { topic_id: topicId, trigger: auto ? 'auto' : 'manual' });
    }
  }, [isOpen, topicId, auto]);

  if (!topic) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 overflow-y-auto bg-brand-primary/40 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-white w-full max-w-lg rounded-2xl shadow-lg border border-brand-secondary/25 overflow-hidden relative animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-brand-secondary/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-primary/10 text-brand-primary flex items-center justify-center">
              <HelpCircle className="w-4 h-4" />
            </div>
            <h2 id={titleId} className="text-base font-bold text-ink-primary">{topic.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-brand-primary/5 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {topic.intro && (
            <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">{topic.intro}</p>
          )}

          {topic.groups.map((group, gi) => (
            <section key={group.label || gi} aria-label={group.label}>
              {group.label && (
                <h3 className="mb-2.5 text-[10px] font-semibold text-ink-secondary uppercase tracking-wider">
                  {group.label}
                </h3>
              )}

              {group.numbered ? (
                <ol className="space-y-4">
                  {group.items.map((item, i) => (
                    <li key={item.heading} className="flex items-start gap-3">
                      <span className="w-6 h-6 shrink-0 rounded-full bg-brand-primary/10 text-brand-primary text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <ItemBody item={item} />
                    </li>
                  ))}
                </ol>
              ) : (
                <ul className="space-y-3">
                  {group.items.map((item) => (
                    <li key={item.heading}>
                      <ItemBody item={item} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {topic.tips?.length > 0 && (
            <div className="p-3 rounded-control bg-brand-bg border border-brand-secondary/20 flex items-start gap-2 text-xs text-ink-secondary leading-relaxed">
              <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-brand-secondary" aria-hidden="true" />
              {topic.tips.length === 1 ? (
                <span>{topic.tips[0]}</span>
              ) : (
                <ul className="space-y-1.5 list-disc pl-3.5 marker:text-brand-secondary/60">
                  {topic.tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-brand-secondary/15 flex items-center justify-end">
          <button
            ref={ctaRef}
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center px-4 py-2 rounded-control text-xs font-semibold text-white bg-brand-primary hover:bg-brand-secondary active:bg-brand-primary transition-colors cursor-pointer"
          >
            {topic.cta || 'Got it'}
          </button>
        </div>
      </div>
    </div>
  );
}
