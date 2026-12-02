import { PageSection } from './models/page-section.model';

/** The facts the privacy page states that aren't in the code: change them here, and the date with them. */
export const PRIVACY_POLICY = {
  /** When the policy last changed (shown as "Last updated"). */
  updated: '2026-12-02',
  /** Where privacy requests go, and account deletions from people who can't sign in. */
  contact: 'privacy@hectorvalverde.dev',
  /** How long an e-mailed deletion request may take. */
  deletionDays: 30,
  /** Who Lavrel is for: Spain's age to consent to online services. */
  minimumAge: 14,
} as const;

/** The page's sections, in order. `delete-account` is the address Google Play's Data safety form links to. */
export const PRIVACY_SECTIONS: readonly PageSection[] = [
  { id: 'short', label: 'The short version' },
  { id: 'keep', label: 'What Lavrel keeps' },
  { id: 'public', label: 'What others can see' },
  { id: 'ai', label: 'The AI assistant' },
  { id: 'device', label: 'On your device' },
  { id: 'partners', label: 'Who helps run Lavrel' },
  { id: 'delete-account', label: 'Delete your account' },
  { id: 'rights', label: 'Your rights' },
];
