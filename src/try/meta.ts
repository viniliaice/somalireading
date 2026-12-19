/**
 * Homepage-side facts about the four sample lessons. Kept apart from `lessons.ts` so the
 * homepage does not load the lesson content — that loads only when a sample is opened.
 */
export type SampleCard = {
  title: string;
  emoji: string;
  minutes: number;
  /** The letters or words this sample is about, shown on its card. */
  focus: string[];
  /** Somali card line (the lesson’s own goal). */
  goal: string;
  /** One short English line under it. */
  blurbEn: string;
};

export const sampleCards: SampleCard[] = [
  { title: 'Shaqallada', emoji: '👄', minutes: 3, focus: ['a', 'i', 'u'], goal: 'Aan baranno A, I iyo U.', blurbEn: 'Meet three vowels and hear their sounds.' },
  { title: 'Shibbanayaasha', emoji: '💡', minutes: 4, focus: ['n', 'l', 'g', 'q'], goal: 'Aan baranno N, L, G iyo Q.', blurbEn: 'Four consonants, one at a time.' },
  { title: 'Erayga dhis', emoji: '🧩', minutes: 3, focus: ['nal', 'ilig', 'qalin'], goal: 'Erayo dhis: nal, ilig, qalin.', blurbEn: 'Build words from the sounds you know.' },
  { title: 'Keligaa akhri', emoji: '📖', minutes: 3, focus: ['nal', 'ilig', 'qalin'], goal: 'Keligaa akhri: nal, ilig, qalin.', blurbEn: 'Sound out, blend, then read on your own.' },
];

/** `#/isku-day/<n>` — the hash route of sample lesson n (1-based). */
export const samplePath = (n: number) => `#/isku-day/${n}`;

export function sampleIndexFromHash(hash: string): number | undefined {
  const m = hash.match(/^#\/isku-day\/(\d+)$/);
  if (!m) return undefined;
  const i = Number(m[1]) - 1;
  return i >= 0 && i < sampleCards.length ? i : undefined;
}

/** The homepage section with the sample lessons; leaving a sample scrolls back to it. */
export const TRY_SECTION_ID = 'isku-day';
const RETURN_KEY = 'sr-return-to-section';

export function rememberReturnSection(id: string) {
  try { sessionStorage.setItem(RETURN_KEY, id); } catch { /* storage may be unavailable */ }
}

/** Read (and forget) the section the homepage should scroll back to. */
export function takeReturnSection(): string | null {
  try {
    const id = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return id;
  } catch { return null; }
}
