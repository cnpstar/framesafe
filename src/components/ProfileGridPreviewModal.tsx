import { useEffect, useState } from 'react';
import {
  Bookmark,
  Grid3x3,
  Heart,
  LayoutGrid,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Play,
  RotateCcw,
  Send,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import type { AppStrings } from '../i18n/strings';
import type { LiveUiSkinData } from '../model/safeZoneProfiles';
import type { SelectedMedia } from './VideoPreviewStage';

export interface ProfileGridPreviewModalProps {
  selectedMedia: SelectedMedia;
  liveSkinData: LiveUiSkinData;
  accentColor: string;
  onDismiss: () => void;
  strings: AppStrings;
}

type GridPlatform = 'instagram' | 'tiktok';

interface MockTile {
  id: string;
  views: string;
  label: string;
  bg: string;
  accentBar: string;
}

const MOCK_TILES: MockTile[] = [
  {
    id: 'mock-0',
    views: '84.2K',
    label: 'HOOK TEST',
    bg: 'linear-gradient(155deg, #1E242D 0%, #101318 60%, #162226 100%)',
    accentBar: 'rgba(0, 229, 176, 0.35)',
  },
  {
    id: 'mock-2',
    views: '192K',
    label: 'LIGHTING',
    bg: 'linear-gradient(160deg, #27211B 0%, #121317 65%, #1E1912 100%)',
    accentBar: 'rgba(255, 183, 3, 0.4)',
  },
  {
    id: 'mock-3',
    views: '31.9K',
    label: 'B-ROLL',
    bg: 'linear-gradient(150deg, #18232C 0%, #0F1216 62%, #141B24 100%)',
    accentBar: 'rgba(125, 211, 252, 0.38)',
  },
  {
    id: 'mock-4',
    views: '52.1K',
    label: 'BREAKDOWN',
    bg: 'linear-gradient(165deg, #281B20 0%, #111317 60%, #1B1418 100%)',
    accentBar: 'rgba(255, 77, 109, 0.38)',
  },
  {
    id: 'mock-5',
    views: '18.4K',
    label: 'STUDIO 9:16',
    bg: 'linear-gradient(145deg, #1F2229 0%, #0F1115 68%, #182120 100%)',
    accentBar: 'rgba(155, 163, 176, 0.42)',
  },
];

function readString(strings: AppStrings, key: string, fallback: string): string {
  const s = strings as unknown as Record<string, string | undefined>;
  const val = s[key];
  return typeof val === 'string' && val.length > 0 ? val : fallback;
}

export function ProfileGridPreviewModal({
  selectedMedia,
  liveSkinData,
  accentColor,
  onDismiss,
  strings,
}: ProfileGridPreviewModalProps) {
  const isTr = strings.actionClose === 'Kapat';
  const [platform, setPlatform] = useState<GridPlatform>('instagram');
  const [focalY, setFocalY] = useState(0);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const title = readString(
    strings,
    'profileGridTitle',
    isTr ? 'Profil Grid ve Akış Kırpma Önizlemesi' : 'Profile Grid & Feed Crop Preview',
  );

  const safeAccent = accentColor && accentColor.trim() ? accentColor : '#00E5B0';
  const objectPosition = `center ${50 + focalY}%`;
  const handle = liveSkinData.handle?.trim() || '@creatorstudio';
  const caption =
    liveSkinData.caption?.trim() ||
    'Keep key hooks centered so 3:4 profile grids and 4:5 home feed crops never trim faces.';
  const audioLabel = liveSkinData.audioLabel?.trim() || 'Original Audio';
  const activeViews = liveSkinData.likesText?.trim() || '124K';

  const renderLiveMedia = (alt: string) => {
    if (selectedMedia.kind === 'video') {
      return (
        <video
          muted
          playsInline
          preload="metadata"
          src={selectedMedia.url}
          className="h-full w-full object-cover"
          style={{ objectPosition }}
        />
      );
    }
    const src =
      selectedMedia.kind === 'image' ? selectedMedia.url : '/sample_creator_9x16.jpg';
    return (
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-cover"
        style={{ objectPosition }}
      />
    );
  };

  // Order tiles so active cover sits at index 1 (top-center)
  const gridSlots: Array<{ kind: 'active' } | { kind: 'mock'; tile: MockTile }> = [
    { kind: 'mock', tile: MOCK_TILES[0] },
    { kind: 'active' },
    { kind: 'mock', tile: MOCK_TILES[1] },
    { kind: 'mock', tile: MOCK_TILES[2] },
    { kind: 'mock', tile: MOCK_TILES[3] },
    { kind: 'mock', tile: MOCK_TILES[4] },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#2D323E] bg-[#14161A] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#2D323E] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#7DD3FC]/40 bg-[#7DD3FC]/12 text-[#7DD3FC]">
              <LayoutGrid className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold tracking-tight text-[#F4F6F9]">
                {title}
              </h2>
              <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                {isTr
                  ? '3:4 Profil Grid (1080×1440) • 4:5 Akış Kartı (1080×1350)'
                  : '3:4 Profile Grid (1080×1440) • 4:5 Home Feed Card (1080×1350)'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={strings.actionClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9BA3B0] transition-colors hover:bg-[#22262F] hover:text-[#F4F6F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Platform Toggle + Focal Y Control */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#2D323E] bg-[#0B0C0E] px-5 py-3">
          <div className="flex rounded-xl border border-[#2D323E] bg-[#14161A] p-0.5">
            <button
              type="button"
              onClick={() => setPlatform('instagram')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                platform === 'instagram'
                  ? 'bg-[#22262F] text-[#00E5B0]'
                  : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
            >
              <Grid3x3 className="h-3.5 w-3.5" />
              {isTr ? 'Instagram Grid (3:4)' : 'Instagram Grid (3:4)'}
            </button>
            <button
              type="button"
              onClick={() => setPlatform('tiktok')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                platform === 'tiktok'
                  ? 'bg-[#22262F] text-[#7DD3FC]'
                  : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              {isTr ? 'TikTok Grid (3:4)' : 'TikTok Grid (3:4)'}
            </button>
          </div>

          <div className="flex flex-1 min-w-[220px] max-w-sm items-center gap-3">
            <label htmlFor="cover-focal-y" className="shrink-0 text-[11px] font-semibold text-[#F4F6F9]">
              {isTr ? 'Kapak Odak Y' : 'Cover Focal Y'}
            </label>
            <input
              id="cover-focal-y"
              type="range"
              min={-20}
              max={20}
              step={1}
              value={focalY}
              onChange={(e) => setFocalY(Number(e.target.value))}
              className="studio-slider flex-1"
            />
            <span className="w-11 shrink-0 text-right font-mono text-[11px] font-semibold text-[#FFB703]">
              {focalY > 0 ? `+${focalY}` : focalY}%
            </span>
            {focalY !== 0 && (
              <button
                type="button"
                onClick={() => setFocalY(0)}
                aria-label={isTr ? 'Odağı sıfırla' : 'Reset focal point'}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#2D323E] bg-[#1A1D23] text-[#9BA3B0] hover:text-[#F4F6F9] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Side-by-Side Previews */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* (A) 3x2 Profile Grid */}
            <div className="flex flex-col space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {isTr ? 'A · 3×2 Profil Grid (3:4)' : 'A · 3×2 Profile Grid (3:4)'}
                </span>
                <span className="rounded-md border border-[#2D323E] bg-[#1A1D23] px-2 py-0.5 font-mono text-[9px] text-[#9BA3B0]">
                  {platform === 'instagram' ? 'IG 1080×1440' : 'TikTok 1080×1440'}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#2D323E] bg-[#0B0C0E] p-3.5">
                {/* Profile Header */}
                <div className="mb-3 flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1A1D23] ${
                      platform === 'instagram'
                        ? 'border-2 border-[#FF4D6D]'
                        : 'border border-[#2D323E]'
                    }`}
                  >
                    <User className="h-5 w-5 text-[#9BA3B0]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-bold text-[#F4F6F9]">{handle}</div>
                    <div className="mt-0.5 flex items-center gap-3 font-mono text-[10px] text-[#9BA3B0]">
                      <span>
                        <strong className="text-[#F4F6F9]">142</strong>{' '}
                        {platform === 'instagram' ? (isTr ? 'gönderi' : 'posts') : isTr ? 'takip' : 'following'}
                      </span>
                      <span>
                        <strong className="text-[#F4F6F9]">48.2K</strong>{' '}
                        {isTr ? 'takipçi' : 'followers'}
                      </span>
                      <span>
                        <strong className="text-[#F4F6F9]">318K</strong>{' '}
                        {platform === 'instagram' ? (isTr ? 'beğeni' : 'reach') : isTr ? 'beğeni' : 'likes'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mock Profile Tabs */}
                <div className="mb-2 grid grid-cols-3 border-b border-[#2D323E] font-mono text-[10px]">
                  {(platform === 'instagram'
                    ? [isTr ? 'Grid' : 'Posts', 'Reels', isTr ? 'Etiket' : 'Tagged']
                    : [isTr ? 'Videolar' : 'Videos', isTr ? 'Tekrar' : 'Reposts', isTr ? 'Beğeni' : 'Liked']
                  ).map((tabLabel, idx) => (
                    <div
                      key={tabLabel}
                      className={`pb-2 text-center font-semibold ${
                        (platform === 'instagram' ? idx === 1 : idx === 0)
                          ? 'border-b-2 text-[#F4F6F9]'
                          : 'text-[#9BA3B0]/70'
                      }`}
                      style={
                        (platform === 'instagram' ? idx === 1 : idx === 0)
                          ? { borderBottomColor: safeAccent }
                          : undefined
                      }
                    >
                      {tabLabel}
                    </div>
                  ))}
                </div>

                {/* 3x2 3:4 Grid */}
                <div className="grid grid-cols-3 gap-1">
                  {gridSlots.map((slot) => {
                    if (slot.kind === 'active') {
                      return (
                        <div
                          key="active-cover"
                          className="relative aspect-[3/4] overflow-hidden rounded-md bg-[#14161A]"
                          style={{
                            boxShadow: `0 0 0 2px ${safeAccent}, 0 0 18px ${safeAccent}38`,
                          }}
                        >
                          {renderLiveMedia(isTr ? 'Aktif kapak önizlemesi' : 'Active cover preview')}
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/80 to-transparent" />

                          {/* Pin Badge */}
                          <div
                            className={`absolute top-1.5 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[8px] font-bold ${
                              platform === 'tiktok'
                                ? 'left-1.5 bg-[#FF4D6D] text-white'
                                : 'right-1.5 bg-black/75 text-[#F4F6F9]'
                            }`}
                          >
                            <Pin className="h-2.5 w-2.5" />
                            <span>{platform === 'tiktok' ? 'PINNED' : ''}</span>
                          </div>

                          {/* View Count */}
                          <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 font-mono text-[9px] font-bold text-white drop-shadow">
                            <Play className="h-2.5 w-2.5 fill-current" />
                            <span>{activeViews}</span>
                          </div>
                        </div>
                      );
                    }

                    const { tile } = slot;
                    return (
                      <div
                        key={tile.id}
                        className="relative aspect-[3/4] overflow-hidden rounded-md border border-[#2D323E]/60"
                        style={{ background: tile.bg }}
                      >
                        <div className="flex h-full flex-col justify-between p-2">
                          <div className="flex justify-end">
                            <div className="h-1 w-6 rounded-full" style={{ background: tile.accentBar }} />
                          </div>
                          <div className="space-y-1.5">
                            <div className="space-y-1">
                              <div className="h-1 w-10 rounded-full bg-white/10" />
                              <div className="h-1 w-6 rounded-full bg-white/8" />
                              <div className="truncate font-mono text-[7px] leading-tight tracking-wider text-white/40">
                                {tile.label}
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 font-mono text-[8px] font-semibold leading-none text-white/75">
                              <Play className="h-2 w-2 shrink-0 fill-current" />
                              <span>{tile.views}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex items-center justify-between font-mono text-[9px] text-[#9BA3B0]">
                  <span>
                    {isTr
                      ? 'Üst-orta kare sizin aktif kapağınızdır'
                      : 'Top-center tile shows your active cover'}
                  </span>
                  <span style={{ color: safeAccent }}>object-pos: 50% {50 + focalY}%</span>
                </div>
              </div>
            </div>

            {/* (B) 4:5 Home Feed Card */}
            <div className="flex flex-col space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {isTr ? 'B · 4:5 Ana Akış Kartı' : 'B · 4:5 Home Feed Card'}
                </span>
                <span className="rounded-md border border-[#FFB703]/45 bg-[#FFB703]/12 px-2 py-0.5 font-mono text-[9px] font-bold text-[#FFB703]">
                  4:5 · 1080×1350
                </span>
              </div>

              <div className="mx-auto w-full max-w-[330px] overflow-hidden rounded-2xl border border-[#2D323E] bg-[#0B0C0E] shadow-lg">
                {/* Feed Header */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 bg-[#1A1D23]"
                      style={{ borderColor: safeAccent }}
                    >
                      <User className="h-4 w-4 text-[#9BA3B0]" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-bold text-[#F4F6F9]">{handle}</div>
                      <div className="truncate font-mono text-[9px] text-[#9BA3B0]">{audioLabel}</div>
                    </div>
                  </div>
                  <MoreHorizontal className="h-4 w-4 shrink-0 text-[#9BA3B0]" />
                </div>

                {/* Cropped 4:5 Media */}
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#14161A]">
                  {renderLiveMedia(isTr ? '4:5 akış önizlemesi' : '4:5 home feed crop preview')}
                  <div className="pointer-events-none absolute right-2 top-2 rounded-md border border-[#FFB703]/55 bg-[#0B0C0E]/80 px-1.5 py-0.5 font-mono text-[8px] font-bold text-[#FFB703]">
                    4:5 CROP
                  </div>
                </div>

                {/* Feed Actions */}
                <div className="px-3 py-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[#F4F6F9]">
                    <div className="flex items-center gap-3.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Heart className="h-4.5 w-4.5 text-[#FF4D6D]" />
                        <span className="font-mono text-[10px]">{liveSkinData.likesText || '124K'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                        <MessageCircle className="h-4.5 w-4.5" />
                        <span className="font-mono text-[10px]">
                          {liveSkinData.commentsText || '2,480'}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Send className="h-4 w-4" />
                        <span className="font-mono text-[10px]">
                          {liveSkinData.sharesText || '9.1K'}
                        </span>
                      </span>
                    </div>
                    <Bookmark className="h-4.5 w-4.5 text-[#F4F6F9]" />
                  </div>

                  <p className="line-clamp-2 text-[11.5px] leading-snug text-[#F4F6F9]">
                    <span className="mr-1.5 font-bold">{handle}</span>
                    <span className="text-[#D4DAE3]">{caption}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-4 py-2.5 font-mono text-[10px] text-[#9BA3B0]">
            {isTr
              ? 'Not: 9:16 bir videodan 3:4 profil kapağında üst/alt toplam ~%25 (240px üst + 240px alt), 4:5 ana akışta ise ~%29.7 (285px üst + 285px alt) kırpılır.'
              : 'Crop guide: From a 9:16 source (1080×1920), 3:4 profile grids trim 240px top/bottom (12.5% each) and 4:5 home feed cards trim 285px top/bottom (14.8% each).'}
          </div>
        </div>
      </div>
    </div>
  );
}
