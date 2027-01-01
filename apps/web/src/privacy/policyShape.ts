export const SECTION_IDS = [
  'who',
  'collected',
  'visible',
  'why',
  'recipients',
  'retention',
  'delete-account',
  'usage-statistics',
  'feedback',
  'reports',
  'rights',
  'age',
  'changes',
  'legal-notice',
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

type Block = string | readonly string[];

export interface Policy {
  title: string;
  updated: string;
  home: string;
  otherLanguage: string;
  intro: string;
  sections: Record<SectionId, { title: string; blocks: readonly Block[] }>;
}
