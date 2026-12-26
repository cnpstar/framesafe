import { EXPORT_HEIGHT, EXPORT_WIDTH, type SafeZoneProfile } from '../model/safeZoneProfiles';
import { generateAfterEffectsJsx, generateDaVinciFusionMacro } from './nleExport';
import {
  exportRasterTemplate,
  resolvePlatformDisplayName,
  type ExportOverlayConfig,
  type ExportResult,
  type ExportStrings,
} from './pngExport';
import { generateSvgTemplate } from './svgExport';

export interface ZipBundleOptions {
  includeSvg?: boolean;
  includeNleScripts?: boolean;
  width?: number;
  height?: number;
}

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let bit = 0; bit < 8; bit++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date = new Date()): { modTime: number; modDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const modTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const modDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { modTime, modDate };
}

/**
 * Pure TypeScript zero-dependency ZIP archive writer using STORE (method 0),
 * IEEE CRC-32 checksums, UTF-8 filenames, and exact little-endian offsets.
 */
export function buildZipArchive(files: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const { modTime, modDate } = getDosDateTime();

  const prepared = files.map((file) => {
    const nameBytes = encoder.encode(file.name);
    const crc = computeCrc32(file.data);
    return {
      nameBytes,
      data: file.data,
      crc,
      localOffset: 0,
    };
  });

  let localTotal = 0;
  let cdTotal = 0;
  for (const entry of prepared) {
    entry.localOffset = localTotal;
    localTotal += 30 + entry.nameBytes.length + entry.data.length;
    cdTotal += 46 + entry.nameBytes.length;
  }

  const totalSize = localTotal + cdTotal + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  // 1. Local file headers + file data
  let offset = 0;
  for (const entry of prepared) {
    view.setUint32(offset, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(offset + 8, 0, true); // Compression method: STORE (0)
    view.setUint16(offset + 10, modTime, true);
    view.setUint16(offset + 12, modDate, true);
    view.setUint32(offset + 14, entry.crc, true);
    view.setUint32(offset + 18, entry.data.length, true); // Compressed size
    view.setUint32(offset + 22, entry.data.length, true); // Uncompressed size
    view.setUint16(offset + 26, entry.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length
    offset += 30;

    output.set(entry.nameBytes, offset);
    offset += entry.nameBytes.length;
    output.set(entry.data, offset);
    offset += entry.data.length;
  }

  // 2. Central directory records
  const cdOffset = offset;
  for (const entry of prepared) {
    view.setUint32(offset, 0x02014b50, true); // Central directory signature
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed to extract
    view.setUint16(offset + 8, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(offset + 10, 0, true); // Compression method: STORE (0)
    view.setUint16(offset + 12, modTime, true);
    view.setUint16(offset + 14, modDate, true);
    view.setUint32(offset + 16, entry.crc, true);
    view.setUint32(offset + 20, entry.data.length, true);
    view.setUint32(offset + 24, entry.data.length, true);
    view.setUint16(offset + 28, entry.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra field length
    view.setUint16(offset + 32, 0, true); // File comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, entry.localOffset, true); // Relative offset of local header
    offset += 46;

    output.set(entry.nameBytes, offset);
    offset += entry.nameBytes.length;
  }

  // 3. End of central directory record
  view.setUint32(offset, 0x06054b50, true); // EOCD signature
  view.setUint16(offset + 4, 0, true); // Number of this disk
  view.setUint16(offset + 6, 0, true); // Disk where central directory starts
  view.setUint16(offset + 8, prepared.length, true); // Total entries on this disk
  view.setUint16(offset + 10, prepared.length, true); // Total entries
  view.setUint32(offset + 12, cdTotal, true); // Size of central directory
  view.setUint32(offset + 16, cdOffset, true); // Offset of start of central directory
  view.setUint16(offset + 20, 0, true); // ZIP file comment length

  return output;
}

function sanitizeZipSlug(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'profile';
}

export async function exportAllPlatformsZipBundle(
  profiles: SafeZoneProfile[],
  baseConfig: ExportOverlayConfig,
  strings: ExportStrings,
  includeSvgOrOpts: boolean | ZipBundleOptions = true,
): Promise<ExportResult> {
  const opts: ZipBundleOptions =
    typeof includeSvgOrOpts === 'boolean'
      ? { includeSvg: includeSvgOrOpts }
      : includeSvgOrOpts;
  const includeSvg = opts.includeSvg ?? true;
  const includeNleScripts = opts.includeNleScripts ?? false;
  const rawW = opts.width ?? baseConfig.width ?? EXPORT_WIDTH;
  const rawH = opts.height ?? baseConfig.height ?? EXPORT_HEIGHT;
  const width = rawW > 0 ? Math.round(rawW) : EXPORT_WIDTH;
  const height = rawH > 0 ? Math.round(rawH) : EXPORT_HEIGHT;

  const entries: ZipEntryInput[] = [];
  const encoder = new TextEncoder();
  const usedSlugs = new Set<string>();

  for (let i = 0; i < profiles.length; i++) {
    const profile = profiles[i];
    let slug = sanitizeZipSlug(profile.slug || profile.name || profile.mode);
    if (usedSlugs.has(slug)) {
      slug = `${slug}_${i + 1}`;
    }
    usedSlugs.add(slug);

    const profileConfig: ExportOverlayConfig = {
      ...baseConfig,
      profile,
      width,
      height,
      showDangerHeatmap: false,
    };

    const pngResult = await exportRasterTemplate(
      { kind: 'transparent' },
      profileConfig,
      strings,
      { format: 'png' },
    );
    try {
      const buffer = await pngResult.blob.arrayBuffer();
      entries.push({
        name: `png/${slug}_${width}x${height}.png`,
        data: new Uint8Array(buffer),
      });
    } finally {
      URL.revokeObjectURL(pngResult.objectUrl);
    }

    if (includeSvg) {
      const svgText = generateSvgTemplate(profileConfig, strings, width, height);
      entries.push({
        name: `svg/${slug}_${width}x${height}.svg`,
        data: encoder.encode(svgText),
      });
    }
  }

  if (includeNleScripts) {
    const activeProfile = baseConfig.profile || profiles[0];
    if (activeProfile) {
      const platformLabel = resolvePlatformDisplayName(activeProfile, strings);
      const brandName = baseConfig.personalization?.watermarkText?.trim() || 'FrameSafe';
      const aeScript = generateAfterEffectsJsx(
        activeProfile,
        baseConfig.placementBoxes ?? [],
        { width, height, brandName, platformLabel },
      );
      const fusionMacro = generateDaVinciFusionMacro(activeProfile, {
        width,
        height,
        platformLabel,
      });
      entries.push({
        name: 'nle/framesafe_after_effects.jsx',
        data: encoder.encode(aeScript),
      });
      entries.push({
        name: 'nle/framesafe_davinci.setting',
        data: encoder.encode(fusionMacro),
      });
    }
  }

  const snapshot = JSON.stringify(
    {
      schemaVersion: 3,
      exportedAt: new Date().toISOString(),
      resolution: { width, height },
      count: profiles.length,
      profiles,
    },
    null,
    2,
  );
  entries.push({
    name: 'framesafe-registry-snapshot.json',
    data: encoder.encode(snapshot),
  });

  const zipBytes = buildZipArchive(entries);
  const blob = new Blob([zipBytes as BlobPart], { type: 'application/zip' });

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const fileName = `framesafe_all_platforms_${width}x${height}_${timestamp}.zip`;
  const objectUrl = URL.createObjectURL(blob);

  return {
    fileName,
    blob,
    objectUrl,
    isTransparentTemplate: true,
    mimeType: 'application/zip',
    sizeBytes: blob.size,
    format: 'zip',
  };
}
