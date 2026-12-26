export type AuditCheckId =
  | 'aspect_916'
  | 'no_collisions'
  | 'cross_platform_safe'
  | 'hook_3s_checked'
  | 'cover_guides_checked'
  | 'wcag_contrast';

export interface AuditCheckItem {
  id: AuditCheckId;
  ok: boolean;
  weight: number;
  detail: string;
}

export interface PrePublishAuditReport {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  items: AuditCheckItem[];
}

export interface PrePublishAuditInput {
  isVertical916: boolean;
  activeCollisionsOk: boolean;
  crossPlatformSafeOk: boolean;
  hook3sChecked: boolean;
  coverGuidesChecked: boolean;
  contrastOk: boolean;
  boxCount: number;
}

function gradeForScore(score: number): PrePublishAuditReport['grade'] {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  return 'D';
}

export function computePrePublishAudit(input: PrePublishAuditInput): PrePublishAuditReport {
  const boxLabel =
    input.boxCount === 0
      ? 'No placement boxes added yet.'
      : `${input.boxCount} placement box${input.boxCount === 1 ? '' : 'es'} checked.`;

  const items: AuditCheckItem[] = [
    {
      id: 'aspect_916',
      ok: input.isVertical916,
      weight: 15,
      detail: input.isVertical916
        ? 'Media matches vertical 9:16 framing.'
        : 'Media is not vertical 9:16; platforms may crop or letterbox edges.',
    },
    {
      id: 'no_collisions',
      ok: input.activeCollisionsOk,
      weight: 30,
      detail: input.activeCollisionsOk
        ? `No danger-zone collisions on active platform. ${boxLabel}`
        : `One or more overlays collide with active platform UI. ${boxLabel}`,
    },
    {
      id: 'cross_platform_safe',
      ok: input.crossPlatformSafeOk,
      weight: 20,
      detail: input.crossPlatformSafeOk
        ? `Safe across all selected target platforms. ${boxLabel}`
        : 'Overlay clips UI on at least one secondary target platform.',
    },
    {
      id: 'hook_3s_checked',
      ok: input.hook3sChecked,
      weight: 10,
      detail: input.hook3sChecked
        ? 'First 3-second hook frame inspected.'
        : 'Scrub or verify the opening 3 seconds for early-frame UI overlaps.',
    },
    {
      id: 'cover_guides_checked',
      ok: input.coverGuidesChecked,
      weight: 10,
      detail: input.coverGuidesChecked
        ? '4:5 feed and 3:4 profile grid crop guides reviewed.'
        : 'Enable 4:5 or 3:4 cover guides to confirm thumbnail framing.',
    },
    {
      id: 'wcag_contrast',
      ok: input.contrastOk,
      weight: 15,
      detail: input.contrastOk
        ? 'Text regions meet readable WCAG contrast targets.'
        : 'Low text contrast or busy background detected; add a backdrop or shadow.',
    },
  ];

  const score = items.reduce((sum, item) => (item.ok ? sum + item.weight : sum), 0);

  return {
    score,
    grade: gradeForScore(score),
    items,
  };
}
