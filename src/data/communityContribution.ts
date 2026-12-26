import {
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  PlatformMode,
  type NormalizedRect,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';

export interface CommunityContributionPayload {
  jsonSnippet: string;
  summaryMarkdown: string;
  githubIssueUrl: string;
  includesMedia: false;
}

const GITHUB_ISSUES_NEW_URL = 'https://github.com/cnpstar/framesafe/issues/new';
const MAX_GITHUB_ISSUE_URL_LENGTH = 7000;
const MAX_NOTES_LENGTH = 500;
const MAX_LABEL_LENGTH = 80;

const SAFE_SLUG_PATTERN = /^[a-z0-9_-]+$/i;
const URI_PATTERN = /\b(?:blob|data|file|https?):[^\s)>"']*/gi;
const MEDIA_FILENAME_PATTERN =
  /\b[\w().-]+\.(?:mp4|mov|webm|m4v|avi|mkv|ogv|png|jpe?g|webp|gif|heic|heif|bmp|tiff?|svg)\b/gi;
const PATH_PATTERN = /(?:\/[A-Za-z0-9._-]+){2,}|[A-Za-z]:\\(?:[^\\\s]+\\?)+/g;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function roundRect(rect: NormalizedRect): NormalizedRect {
  return {
    left: round4(rect.left),
    top: round4(rect.top),
    right: round4(rect.right),
    bottom: round4(rect.bottom),
  };
}

function scrubSensitiveText(input: string, maxLength: number): string {
  return input
    .replace(URI_PATTERN, '[redacted-uri]')
    .replace(PATH_PATTERN, '[redacted-path]')
    .replace(MEDIA_FILENAME_PATTERN, '[redacted-media]')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

function sanitizeSlug(profile: SafeZoneProfile): string {
  if (profile.mode === PlatformMode.CUSTOM_PRESET) {
    return 'custom_preset';
  }
  const raw = typeof profile.slug === 'string' ? profile.slug.trim() : '';
  if (raw && SAFE_SLUG_PATTERN.test(raw) && !MEDIA_FILENAME_PATTERN.test(raw)) {
    MEDIA_FILENAME_PATTERN.lastIndex = 0;
    return raw.toLowerCase();
  }
  MEDIA_FILENAME_PATTERN.lastIndex = 0;
  return profile.mode.toLowerCase();
}

function sanitizeElementId(rawId: string | undefined, slug: string, index: number): string {
  if (rawId && SAFE_SLUG_PATTERN.test(rawId) && rawId.length <= 48) {
    return rawId;
  }
  return `${slug}_el_${index + 1}`;
}

function formatSignedPx(delta: number): string {
  if (delta > 0) return `+${delta} px`;
  if (delta < 0) return `${delta} px`;
  return '0 px';
}

function buildIssueUrl(title: string, body: string): string {
  const params = new URLSearchParams({
    title,
    body,
    labels: 'registry-update',
  });
  return `${GITHUB_ISSUES_NEW_URL}?${params.toString()}`;
}

export function buildAnonymizedProfileContribution(
  profile: SafeZoneProfile,
  baseProfile?: SafeZoneProfile,
  notes?: string,
): CommunityContributionPayload {
  const safeSlug = sanitizeSlug(profile);
  const safeRect = roundRect(profile.safeRect);
  const verifiedDate =
    typeof profile.verifiedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(profile.verifiedDate)
      ? profile.verifiedDate
      : new Date().toISOString().slice(0, 10);
  const safeVersion =
    typeof profile.version === 'string' && /^[0-9A-Za-z._-]{1,24}$/.test(profile.version.trim())
      ? profile.version.trim()
      : '2026.12.2';

  const cleanNotes = notes ? scrubSensitiveText(notes, MAX_NOTES_LENGTH) : '';

  // Strictly coordinate-only registry entry: never includes media URIs, filenames, preset IDs, or personal metadata.
  const sanitizedProfile = {
    mode: profile.mode,
    slug: safeSlug,
    version: safeVersion,
    verifiedDate,
    confidence: profile.confidence,
    defaultInCommon: Boolean(profile.defaultInCommon),
    safeRect,
    topDangerBottom: round4(profile.topDangerBottom),
    bottomDangerTop: round4(profile.bottomDangerTop),
    rightDangerLeft: round4(profile.rightDangerLeft),
    rightColumnTop: round4(profile.rightColumnTop),
    rightColumnBottom: round4(profile.rightColumnBottom),
    leftMarginRight: round4(profile.leftMarginRight),
    hasSponsoredCta: Boolean(profile.hasSponsoredCta),
    notes:
      cleanNotes ||
      `Anonymized safe-zone coordinate calibration submitted for ${profile.mode}.`,
    chromeElements: profile.chromeElements.map((el, idx) => ({
      id: sanitizeElementId(el.id, safeSlug, idx),
      kind: el.kind,
      ...(el.label ? { label: scrubSensitiveText(el.label, MAX_LABEL_LENGTH) } : {}),
      visible: el.visible !== false,
      rect: roundRect(el.rect),
    })),
  };

  const jsonSnippet = JSON.stringify(sanitizedProfile, null, 2);

  const topPx = Math.round(safeRect.top * EXPORT_HEIGHT);
  const bottomDangerPx = Math.round((1 - safeRect.bottom) * EXPORT_HEIGHT);
  const leftPx = Math.round(safeRect.left * EXPORT_WIDTH);
  const rightDangerPx = Math.round((1 - safeRect.right) * EXPORT_WIDTH);
  const rightColTopPx = Math.round(sanitizedProfile.rightColumnTop * EXPORT_HEIGHT);
  const safeWidthPx = Math.round((safeRect.right - safeRect.left) * EXPORT_WIDTH);
  const safeHeightPx = Math.round((safeRect.bottom - safeRect.top) * EXPORT_HEIGHT);

  const hasBase = Boolean(baseProfile);
  // Positive delta means the danger zone grew inward and reduced safe canvas area (matches profileSyncEngine.ts).
  const topDeltaPx = baseProfile
    ? Math.round((profile.topDangerBottom - baseProfile.topDangerBottom) * EXPORT_HEIGHT)
    : 0;
  const bottomDeltaPx = baseProfile
    ? Math.round((baseProfile.bottomDangerTop - profile.bottomDangerTop) * EXPORT_HEIGHT)
    : 0;
  const leftDeltaPx = baseProfile
    ? Math.round((profile.leftMarginRight - baseProfile.leftMarginRight) * EXPORT_WIDTH)
    : 0;
  const rightDeltaPx = baseProfile
    ? Math.round((baseProfile.rightDangerLeft - profile.rightDangerLeft) * EXPORT_WIDTH)
    : 0;
  const rightColDeltaPx = baseProfile
    ? Math.round((profile.rightColumnTop - baseProfile.rightColumnTop) * EXPORT_HEIGHT)
    : 0;

  const headerLines = [
    `### Safe-Zone Registry Calibration: \`${profile.mode}\``,
    '',
    '- **Includes media / filenames / personal info:** No (coordinates only)',
    `- **Reference canvas:** ${EXPORT_WIDTH} × ${EXPORT_HEIGHT} px (9:16)`,
    `- **Safe area:** ${safeWidthPx} × ${safeHeightPx} px`,
    `- **Sponsored CTA:** ${sanitizedProfile.hasSponsoredCta ? 'Yes' : 'No'}`,
    `- **Chrome elements:** ${sanitizedProfile.chromeElements.length}`,
    `- **Verified date:** ${verifiedDate}`,
  ];

  if (baseProfile) {
    headerLines.push(
      '',
      '#### Edge Coordinates & Pixel Deltas vs Base',
      '',
      '| Edge | Normalized | Pixels (1080×1920) | Delta vs Base (+ = stricter) |',
      '| --- | --- | --- | --- |',
      `| Top danger bottom | ${sanitizedProfile.topDangerBottom.toFixed(4)} | ${topPx} px | ${formatSignedPx(topDeltaPx)} |`,
      `| Bottom danger top | ${sanitizedProfile.bottomDangerTop.toFixed(4)} | ${bottomDangerPx} px from bottom | ${formatSignedPx(bottomDeltaPx)} |`,
      `| Left margin right | ${sanitizedProfile.leftMarginRight.toFixed(4)} | ${leftPx} px | ${formatSignedPx(leftDeltaPx)} |`,
      `| Right danger left | ${sanitizedProfile.rightDangerLeft.toFixed(4)} | ${rightDangerPx} px from right | ${formatSignedPx(rightDeltaPx)} |`,
      `| Right rail top | ${sanitizedProfile.rightColumnTop.toFixed(4)} | ${rightColTopPx} px | ${formatSignedPx(rightColDeltaPx)} |`,
    );
  } else {
    headerLines.push(
      '',
      '#### Edge Coordinates',
      '',
      '| Edge | Normalized | Pixels (1080×1920) |',
      '| --- | --- | --- |',
      `| Top danger bottom | ${sanitizedProfile.topDangerBottom.toFixed(4)} | ${topPx} px |`,
      `| Bottom danger top | ${sanitizedProfile.bottomDangerTop.toFixed(4)} | ${bottomDangerPx} px from bottom |`,
      `| Left margin right | ${sanitizedProfile.leftMarginRight.toFixed(4)} | ${leftPx} px |`,
      `| Right danger left | ${sanitizedProfile.rightDangerLeft.toFixed(4)} | ${rightDangerPx} px from right |`,
      `| Right rail top | ${sanitizedProfile.rightColumnTop.toFixed(4)} | ${rightColTopPx} px |`,
    );
  }

  if (cleanNotes) {
    headerLines.push('', '#### Notes', '', cleanNotes);
  }

  const preamble = headerLines.join('\n');
  const summaryMarkdown = `${preamble}\n\n#### Anonymized Registry JSON\n\n\`\`\`json\n${jsonSnippet}\n\`\`\``;

  const issueTitle = hasBase
    ? `Registry update: ${profile.mode} (${formatSignedPx(topDeltaPx)} top, ${formatSignedPx(bottomDeltaPx)} bottom)`
    : `Registry calibration: ${profile.mode} (${safeSlug})`;

  let githubIssueUrl = buildIssueUrl(issueTitle, summaryMarkdown);
  if (githubIssueUrl.length > MAX_GITHUB_ISSUE_URL_LENGTH) {
    const truncatedNotice =
      '\n\n_JSON snippet omitted to stay within GitHub URL length limits — paste the full snippet copied from FrameSafe below._\n\n```json\n' +
      jsonSnippet.slice(0, 600) +
      '\n// ...truncated\n```';
    const compactBody = `${preamble}${truncatedNotice}`;
    githubIssueUrl = buildIssueUrl(issueTitle, compactBody);

    if (githubIssueUrl.length > MAX_GITHUB_ISSUE_URL_LENGTH) {
      const minimalBody = `${preamble}\n\n_Paste the full JSON snippet copied from FrameSafe here._`;
      githubIssueUrl = buildIssueUrl(issueTitle, minimalBody);
    }

    if (githubIssueUrl.length > MAX_GITHUB_ISSUE_URL_LENGTH) {
      githubIssueUrl = buildIssueUrl(
        `Registry update: ${profile.mode}`,
        `${preamble.slice(0, 1200)}\n\n_Paste the full JSON snippet copied from FrameSafe here._`,
      );
    }
  }

  return {
    jsonSnippet,
    summaryMarkdown,
    githubIssueUrl,
    includesMedia: false,
  };
}
