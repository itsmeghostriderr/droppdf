import type { ToolId } from '../../engine/types';

export interface ToolDocDetails {
  whatItDoes: string;
  whenToUse: [string, string, string];
  options: string;
  tips: string;
  webVsDesktop: string;
}

export interface LocalizedBigFileGuideRow {
  group: string;
  comfortable: string;
  strongWarn: string;
  hardLimit: string;
  notes: string;
}

export interface LocalizedFaqEntry {
  q: string;
  a: string;
  linkLabel?: string;
}

export interface LocaleDocsBundle {
  tools: Record<ToolId, ToolDocDetails>;
  bigFileRows: LocalizedBigFileGuideRow[];
  landingFaq: LocalizedFaqEntry[];
}
