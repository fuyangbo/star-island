import { chapters, type CurriculumTerm } from '../../api/src/english/curriculum.ts';
import { originalReaders } from '../../api/src/english/readers.ts';
import { APP_BASE, buildAssetUrl } from './paths';

export type RadioChannel = 'all' | CurriculumTerm | 'readers';
export type RadioTrackChannel = Exclude<RadioChannel, 'all'>;
export type RadioPlayMode = 'sequence' | 'repeat-one';
export type RadioPlaybackRate = 0.75 | 0.85 | 1.0;
export type RadioSleepMinutes = 0 | 10 | 15 | 20 | 30;

export interface RadioTrack {
  id: string;
  channel: RadioTrackChannel;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  /** Raw public asset path such as `/audio/4a-u1-l1-follow.m4a`. */
  audioSrc: string;
  /** Resolved playable URL produced via `assetUrl` / `buildAssetUrl`. */
  audioUrl: string;
  sentenceCount: number;
}

export interface RadioChannelOption {
  id: RadioChannel;
  label: string;
  shortLabel: string;
}

export const RADIO_CHANNELS: readonly RadioChannelOption[] = [
  { id: 'all', label: '全部频道', shortLabel: '全部' },
  { id: '4A', label: '4A 上学期', shortLabel: '4A' },
  { id: '4B', label: '4B 下学期', shortLabel: '4B' },
  { id: '5A', label: '5A 五上衔接', shortLabel: '5A' },
  { id: '5B', label: '5B 五下', shortLabel: '5B' },
  { id: 'readers', label: '牛津绘本', shortLabel: '绘本' },
];

export const RADIO_RATES: readonly { value: RadioPlaybackRate; label: string }[] = [
  { value: 0.75, label: '0.75x 慢速' },
  { value: 0.85, label: '0.85x 舒缓' },
  { value: 1.0, label: '1.0x 原速' },
];

export const RADIO_SLEEP_OPTIONS: readonly { minutes: RadioSleepMinutes; label: string }[] = [
  { minutes: 0, label: '不定时' },
  { minutes: 10, label: '10 分钟' },
  { minutes: 15, label: '15 分钟' },
  { minutes: 20, label: '20 分钟' },
  { minutes: 30, label: '30 分钟' },
];

/**
 * 汇总平台全部真实存在的英语跟读真音频曲目（共 76 首）：
 * - 4A 上学期 16 课（`/audio/4a-*-follow.m4a`）
 * - 4B 下学期 16 课（`/audio/4b-*-follow.m4a`）
 * - 5A 五上衔接 16 课（`/audio/5a-*-follow.m4a`）
 * - 5B 五年级下册 16 课（`/audio/5b-*-follow.m4a`）
 * - 牛津分级绘本 12 本（`/audio/*-follow.m4a`）
 * 仅收录具备有效音频路径的曲目，绝不生成失效 URL。
 */
export function buildRadioPlaylist(options?: { baseUrl?: string }): RadioTrack[] {
  const baseUrl = options?.baseUrl ?? APP_BASE;
  const tracks: RadioTrack[] = [];

  for (const chapter of chapters) {
    const rawAudio = typeof chapter.audioSrc === 'string' ? chapter.audioSrc.trim() : '';
    if (!rawAudio) continue;
    tracks.push({
      id: chapter.id,
      channel: chapter.term,
      badge: `${chapter.term} U${chapter.unit}·L${chapter.lesson}`,
      title: chapter.title,
      subtitle: chapter.subtitle,
      description: chapter.focus,
      audioSrc: rawAudio,
      audioUrl: buildAssetUrl(rawAudio, baseUrl),
      sentenceCount: chapter.paragraphs.length,
    });
  }

  for (const reader of originalReaders) {
    const rawAudio = typeof reader.audioSrc === 'string' ? reader.audioSrc.trim() : '';
    if (!rawAudio) continue;
    tracks.push({
      id: reader.id,
      channel: 'readers',
      badge: `Level ${reader.level} 绘本`,
      title: reader.title,
      subtitle: reader.subtitle,
      description: reader.description,
      audioSrc: rawAudio,
      audioUrl: buildAssetUrl(rawAudio, baseUrl),
      sentenceCount: reader.paragraphs.length,
    });
  }

  return tracks;
}

/**
 * 按频道筛选曲目列表（`all` 返回全部曲目浅拷贝）。
 */
export function filterRadioTracks(
  tracks: readonly RadioTrack[],
  channel: RadioChannel,
): RadioTrack[] {
  if (channel === 'all') return [...tracks];
  return tracks.filter((track) => track.channel === channel);
}

/**
 * 计算下一首索引：
 * - 列表为空返回 -1；
 * - 单曲循环（`repeat-one`）且为自然播完（`manual = false`）时保持当前索引；
 * - 顺序连播或手动点按“下一首”时循环前进到下一首。
 */
export function getNextTrackIndex(
  currentIndex: number,
  total: number,
  mode: RadioPlayMode,
  manual = false,
): number {
  if (!Number.isFinite(total) || total <= 0) return -1;
  const safeTotal = Math.trunc(total);
  const clamped =
    Number.isFinite(currentIndex) && currentIndex >= 0
      ? Math.trunc(currentIndex) % safeTotal
      : 0;
  if (mode === 'repeat-one' && !manual) {
    return clamped;
  }
  return (clamped + 1) % safeTotal;
}

/**
 * 计算上一首索引（支持首曲回绕到末尾）。
 */
export function getPrevTrackIndex(currentIndex: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return -1;
  const safeTotal = Math.trunc(total);
  const clamped =
    Number.isFinite(currentIndex) && currentIndex >= 0
      ? Math.trunc(currentIndex) % safeTotal
      : 0;
  return (clamped - 1 + safeTotal) % safeTotal;
}

/**
 * 格式化音频秒数为 `MM:SS`。
 */
export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * 格式化睡眠定时剩余秒数为 `MM:SS`。
 */
export function formatSleepCountdown(remainingSeconds: number): string {
  if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0) return '00:00';
  const totalSec = Math.ceil(remainingSeconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
