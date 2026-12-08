import React from 'react';
import LegalPageLayout from '../components/LegalPageLayout';
import { buildPrivacySections, LEGAL_LAST_UPDATED } from '../utils/legalContent';

export default function PrivacyPage() {
  return (
    <LegalPageLayout
      documentTitle="Privacy Policy • UniX"
      heading="Privacy Policy"
      subtitle="What information UniX collects, who can see it, and how to contact us about your data."
      lastUpdated={LEGAL_LAST_UPDATED}
      sections={buildPrivacySections()}
      siblingLink={{ to: '/terms', label: 'Terms' }}
    />
  );
}
