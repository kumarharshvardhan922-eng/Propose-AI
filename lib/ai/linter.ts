import type { ProposalData } from '@/lib/schema/proposal';

export const BANNED_FILLER_WORDS = [
  'delve',
  'synergy',
  'cutting-edge',
  'transformative',
  'leverage',
  'game-changer',
  'seamless',
] as const;

const BANNED_WORD_REGEX =
  /\b(delve|synerg(?:y|ies)|cutting-edge|transformative|leverage(?:d|s|ing)?|game-changer|seamless(?:ly)?)\b/gi;

const VERIFY_PLACEHOLDER_REGEX = /\[VERIFY:[^\]]*\]/gi;

export interface ProposalLintResult {
  warnings: string[];
  verifyPlaceholders: string[];
  bannedTermsFound: string[];
}

function collectProposalTextSegments(proposal: ProposalData): string[] {
  const segments: string[] = [
    proposal.proposalTitle,
    proposal.executiveSummary,
    proposal.projectScope?.overview,
    ...(proposal.projectScope?.deliverables || []),
    ...(proposal.projectScope?.exclusions || []),
    ...(proposal.milestones || []).flatMap((m) => [m.phase, m.duration, ...(m.deliverables || [])]),
    ...(proposal.lineItems || []).flatMap((item) => [item.title, item.description]),
    ...(proposal.termsAndConditions || []),
    proposal.roiPitch,
    proposal.callToAction,
  ].filter((s): s is string => typeof s === 'string' && s.trim().length > 0);

  return segments;
}

/**
 * Scans a generated or edited proposal for `[VERIFY: ...]` placeholders
 * and banned AI filler clichés, returning structured warnings for the UI.
 */
export function lintProposal(proposal: ProposalData): ProposalLintResult {
  const segments = collectProposalTextSegments(proposal);
  const fullText = segments.join('\n');

  const verifyMatches = fullText.match(VERIFY_PLACEHOLDER_REGEX) || [];
  const verifyPlaceholders = Array.from(new Set(verifyMatches.map((m) => m.trim())));

  const bannedMatches = fullText.match(BANNED_WORD_REGEX) || [];
  const bannedTermsFound = Array.from(new Set(bannedMatches.map((m) => m.toLowerCase())));

  const warnings: string[] = [];

  for (const placeholder of verifyPlaceholders) {
    warnings.push(`Placeholder requires review: ${placeholder}`);
  }

  if (bannedTermsFound.length > 0) {
    warnings.push(
      `Generic AI phrasing detected (${bannedTermsFound.join(', ')}) — consider replacing with specific outcomes.`
    );
  }

  return {
    warnings,
    verifyPlaceholders,
    bannedTermsFound,
  };
}
