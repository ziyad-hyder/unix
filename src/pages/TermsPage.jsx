import React from 'react';
import LegalPageLayout from '../components/LegalPageLayout';
import {
  buildTermsSections,
  LEGAL_LAST_UPDATED,
  TERMS_COMMUNITY_NOTE,
} from '../utils/legalContent';

export default function TermsPage() {
  return (
    <LegalPageLayout
      documentTitle="Terms & Community Guidelines • UniX"
      heading="Terms & Community Guidelines"
      subtitle="Clear rules for buying, selling, renting, and swapping equipment on UniX at KITSW."
      lastUpdated={LEGAL_LAST_UPDATED}
      sections={buildTermsSections()}
      footerNote={TERMS_COMMUNITY_NOTE}
      siblingLink={{ to: '/privacy', label: 'Privacy Policy' }}
    />
  );
}
