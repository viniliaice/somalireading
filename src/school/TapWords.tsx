/**
 * Tap any Somali word in a lesson to sound it out.
 *
 * <TapText text="Su’aal ma qabtaa?" /> renders the text with every Somali word as a small button
 * (the same look as the words in the books). Tapping one opens the sound-out card (BlendWord) for
 * that word. The card itself is owned by the screen that provides WordTapContext (LessonView), so
 * only one card is ever open. Outside a provider (for example in an assessment) the text is plain
 * and unchanged. Whitespace and line breaks are kept exactly as written.
 *
 * Some Somali fields carry English glosses: "Haa = yes", "waan tagaa (I go)", “how much?”. Those
 * English words are left as plain text: sounding out English with Somali letter sounds would teach
 * the wrong thing. A gloss is spotted by its shape (after "=", in brackets or in quotes) and only
 * counts as English when most of its words are known English words from the site and not Somali
 * ones, so Somali in quotes (“haddii”) or "b-i-s-a-d = bisad" stays tappable.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { cleanToken } from '../books/glossary';
import { allLessons } from '../curriculum/index';
import { books } from '../books/index';

export type WordTap = { pick: (word: string) => void; active: string | null };
export const WordTapContext = createContext<WordTap | null>(null);

/** The word to sound out for a token as written ("Su’aal?" -> "su'aal"), or '' if it has no letters. */
export const tapWordFor = (token: string) => {
  const w = cleanToken(token).replace(/^['‘’ʼ]+|[-/]+$|^[-/]+/g, '');
  return /\p{L}|\p{N}/u.test(w) ? w : '';
};

type Lexicon = { en: Set<string>; so: Set<string> };
let lexicon: Lexicon | null = null;
/** English and Somali words used on the site, built once from the lesson and book content. */
function siteLexicon(): Lexicon {
  if (lexicon) return lexicon;
  const en = new Set<string>(), so = new Set<string>();
  const add = (set: Set<string>, ...texts: (string | undefined)[]) => {
    for (const t of texts) t?.split(/\s+/).forEach(tok => { const w = tapWordFor(tok); if (w) set.add(w); });
  };
  for (const l of allLessons()) {
    add(en, l.titleEn, ...(l.objectivesEn ?? []));
    for (const v of l.vocab) { add(en, v.en, v.exampleEn); add(so, v.so, v.exampleSo); }
    for (const d of l.dialogues) { add(en, d.titleEn, d.contextEn); for (const x of d.lines) { add(en, x.en); add(so, x.so); } }
    for (const g of l.grammar) { add(en, g.titleEn, g.explanationEn); for (const x of g.examples) { add(en, x.en); add(so, x.so); } }
    for (const p of l.passages) { add(en, p.titleEn, p.purposeEn); add(so, p.so); for (const q of p.questions) { add(en, q.en); add(so, q.so); } }
    for (const t of l.speaking) { add(en, t.promptEn, t.phraseEn); add(so, t.phraseSo); }
  }
  for (const b of books) for (const p of b.pages) { add(en, p.translationEn); add(so, ...p.sentencesSo); }
  return (lexicon = { en, so });
}

/** True when a gloss reads as English: more English-only words than Somali-only words. */
function looksEnglish(group: string): boolean {
  const { en, so } = siteLexicon();
  let english = 0, somali = 0;
  for (const tok of group.split(/\s+/)) {
    const w = tapWordFor(tok);
    if (!w) continue;
    if (en.has(w) && !so.has(w)) english++;
    else if (so.has(w) && !en.has(w)) somali++;
  }
  return english > somali;
}

/** Character ranges of a text that are English glosses (see the file comment). */
export function englishRanges(text: string): [number, number][] {
  const out: [number, number][] = [];
  const consider = (start: number, end: number) => { if (end > start && looksEnglish(text.slice(start, end))) out.push([start, end]); };
  for (const m of text.matchAll(/\(([^()]*)\)|“([^”]*)”|"([^"]*)"/g)) consider(m.index! + 1, m.index! + m[0].length - 1);
  // "Haa = yes, Maya = no." / "Mar kale, fadlan = again, please." / "… = I understood; Ma fahmin = …"
  for (const m of text.matchAll(/=/g)) {
    const from = m.index! + 1;
    const semi = text.indexOf(';', from);
    const stop = semi < 0 ? text.length : semi;
    const nextEq = text.indexOf('=', from);
    let end = stop;
    if (nextEq >= 0 && nextEq < stop) { const comma = text.lastIndexOf(',', nextEq); end = comma >= from ? comma : nextEq; }
    consider(from, end);
  }
  return out;
}

type TapToken = { tok: string; word: string; english: boolean };
/** Split a text into tokens (whitespace kept): which ones are Somali words to tap, which are English glosses. */
export function tapTokens(text: string): TapToken[] {
  const english = englishRanges(text);
  let pos = 0;
  return text.split(/(\s+)/).map(tok => {
    const at = pos;
    pos += tok.length;
    const word = /^\s*$/.test(tok) ? '' : tapWordFor(tok);
    const letter = at + Math.max(0, tok.search(/[\p{L}\p{N}]/u));
    return { tok, word, english: Boolean(word) && english.some(([s, e]) => letter >= s && letter < e) };
  });
}

/** The Somali words a learner can tap in a text. */
export const tappableWords = (text: string) => tapTokens(text).filter(t => t.word && !t.english).map(t => t.word);

export function TapText({ text, lang = 'so' }: { text: string; lang?: string }): ReactNode {
  const tap = useContext(WordTapContext);
  if (!tap || !text) return text;
  return (
    <span lang={lang}>
      {tapTokens(text).map(({ tok, word, english }, i) => {
        if (!word) return tok;
        if (english) return <span key={i} lang="en">{tok}</span>;
        return (
          <button key={i} type="button" className={`bk-word sc-tapword${tap.active === word ? ' active' : ''}`}
            onClick={e => { e.stopPropagation(); tap.pick(word); }} aria-label={`Dhawaaq erayga ${tok}`}>
            {tok}
          </button>
        );
      })}
    </span>
  );
}
