import {describe, it, expect} from 'vitest';
import {allLessons} from '../src/curriculum/index';
import {books} from '../src/books/index';
import {isNumberWord, parseSomaliWord} from '../src/phonics/parser';
import {tappableWords, tapTokens} from '../src/school/TapWords';

/** Every piece of Somali text a learner can tap in a lesson or a book. */
function siteTexts(): string[] {
  const out: (string | undefined)[] = [];
  for (const l of allLessons()) {
    out.push(l.titleSo, ...l.objectivesSo, ...l.reviewSo);
    for (const v of l.vocab) out.push(v.so, v.exampleSo);
    for (const d of l.dialogues) out.push(d.titleSo, d.contextSo, ...d.lines.map(x => x.so));
    for (const g of l.grammar) out.push(g.titleSo, g.explanationSo, g.dialectNoteSo, ...g.examples.map(x => x.so));
    for (const p of l.passages) out.push(p.titleSo, p.purposeSo, p.so, ...p.questions.map(q => q.so));
    for (const t of l.speaking) out.push(t.promptSo, t.phraseSo);
    for (const e of l.exercises) out.push(e.promptSo, e.sentenceSo, e.hintSo, e.phraseSo);
  }
  for (const b of books) for (const p of b.pages) out.push(...p.sentencesSo);
  return out.filter((t): t is string => Boolean(t));
}

/**
 * Words on the site that are not Somali and so cannot be sounded out with the Somali recordings.
 * Reported to the project owner; the lesson text is left as written.
 */
const NOT_SOMALI = new Set(['people', 'prince', 'plural', 'plural-ku']);

describe('every word on the site can be sounded out', () => {
  it('parses every word into recorded sounds (and glottal stops), except numbers and named non-Somali words', () => {
    const words = new Set<string>();
    for (const t of siteTexts()) for (const w of tappableWords(t)) words.add(w);
    expect(words.size).toBeGreaterThan(1500);
    const unreadable = [...words].filter(w => {
      const p = parseSomaliWord(w);
      return !p.readable && !isNumberWord(p) && !NOT_SOMALI.has(w);
    });
    expect(unreadable).toEqual([]);
    // The glottal-stop words are now readable.
    for (const w of ["su'aal", "su'aalaha", "go'aansadeen", "da'", "lo'", "la'aan"]) expect(parseSomaliWord(w).readable, w).toBe(true);
  });

  it('leaves English glosses inside Somali text as plain words, so they are never sounded out with Somali sounds', () => {
    const english = (t: string) => tapTokens(t).filter(x => x.english).map(x => x.word);
    expect(english('Haa = yes, Maya = no.')).toEqual(['yes', 'no']);
    expect(english('Mar kale, fadlan = again, please.')).toEqual(['again', 'please']);
    expect(english('Waan fahmay = I understood; Ma fahmin = I did not understand.')).toEqual(['i', 'understood', 'i', 'did', 'not', 'understand']);
    expect(english('Hadda/joogtada: waan tagaa (I go / I am going).')).toEqual(['i', 'go', 'i', 'am', 'going']);
    expect(english('“Waa immisa?” waxay ka dhigan tahay “how much?”.')).toEqual(['how', 'much']);
    // Somali in quotes or after "=" stays tappable.
    expect(english('Eraygu wuxuu ka samaysan yahay unugyo: b-i-s-a-d = bisad.')).toEqual([]);
    expect(tappableWords('waxaa ku jira dhawaaq “d” oo dheer. “haddii”')).toContain('haddii');
    expect(tappableWords('Haa = yes, Maya = no.')).toEqual(['haa', 'maya']);
  });
});
