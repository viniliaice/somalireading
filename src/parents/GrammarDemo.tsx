/**
 * Homepage grammar demo — “Understand Somali Grammar Visually.”
 *
 * The sentences are the real example sentences from the curriculum’s grammar
 * notes (`GrammarNote.examples` in `src/curriculum/stage-*.ts`), and the
 * explanations come from those notes plus the reading glossary
 * (`src/books/glossary.ts`). The word-role annotations below are hand-mapped
 * for these example sentences — there is no automated grammar parser in the
 * product today — and they use the product’s own role words (magac / sife from
 * the book part-of-speech tags, focus particles and negation from the glossary).
 */
import { useState } from 'react';

export type WordRole = 'magac' | 'fal' | 'sife' | 'tilmaame' | 'diirad' | 'diidmo' | 'summade';

export const ROLE_META: Record<WordRole, { so: string; en: string }> = {
  magac: { so: 'Magac', en: 'noun' },
  fal: { so: 'Fal', en: 'verb' },
  sife: { so: 'Sife', en: 'adjective' },
  tilmaame: { so: 'Tilmaame', en: 'demonstrative' },
  diirad: { so: 'Diirad', en: 'focus marker' },
  diidmo: { so: 'Diidmo', en: 'negation' },
  summade: { so: 'Summade', en: 'subject marker' },
};

export type GrammarToken = { t: string; role?: WordRole; why?: string };

export type GrammarExample = {
  id: string;
  /** The real grammar note this example is taken from (`grammarById` must find it). */
  sourceNoteId: string;
  /** Short label for the switcher pill. */
  label: string;
  en: string;
  tokens: GrammarToken[];
  /** The note’s own explanation, shown under the sentence. */
  noteSo: string;
  noteEn: string;
};

export const GRAMMAR_EXAMPLES: GrammarExample[] = [
  {
    id: 'kani-waa-buug',
    sourceNoteId: 's2-m4-l1-g1',
    label: 'Jumlad fudud',
    en: 'A simple sentence',
    tokens: [
      { t: 'Kani', role: 'tilmaame', why: 'Tilmaame (this) — waxay tilmaamaysaa shayga la sheegayo. Stage 2: [shayga] + waa + [magaca].' },
      { t: 'waa', role: 'diirad', why: 'Xiriiriye: “Kani waa buug” macneheedu waa “This is a book.” (glossary: X waa Y = X is Y).' },
      { t: 'buug', role: 'magac', why: 'Magaca shayga — waxa jumladda lagu sheegayo.' },
    ],
    noteSo: 'Jumlad fudud: [shayga] + waa + [magaca]. “Waa” waxay xoojisaa sheekada.',
    noteEn: 'A simple sentence: [thing] + waa + [name]. The word “waa” strengthens the statement.',
  },
  {
    id: 'baashe-baa-yimid',
    sourceNoteId: 's4-m5-l1-g1',
    label: 'Diirad: baa',
    en: 'Focus: baa',
    tokens: [
      { t: 'Baashe', role: 'magac', why: 'Magac — erayga diiradda lagu saarayo. “Baa” waxay diiradda saaraysaa erayga ka horreeya.' },
      { t: 'baa', role: 'diirad', why: 'Diirad (focus marker) — waxay xoojisaa erayga ka horreeya: Baashe waa kan yimid.' },
      { t: 'yimid', role: 'fal', why: 'Fal — ficilka dhacdada (“yimid” = came).' },
    ],
    noteSo: '“Baa” iyo “ayaa” waxay diiradda saaraan erayga ka horreeya: Baashe baa yimid (Baashe is the one who came).',
    noteEn: '“Baa” and “ayaa” focus the word before them: Baashe baa yimid (Baashe is the one who came).',
  },
  {
    id: 'kani-ma-aha-buug',
    sourceNoteId: 's4-m6-l1-g1',
    label: 'Diidmo: ma',
    en: 'Negation: ma',
    tokens: [
      { t: 'Kani', role: 'tilmaame', why: 'Tilmaame (this) — shayga la tilmaamayo.' },
      { t: 'ma', role: 'diidmo', why: 'Diidmo — “ma” waxay diideysaa ficilka (glossary: ma = not).' },
      { t: 'aha', role: 'fal', why: 'Fal — “aha” waa ficilka (is). Diidmada hadda: ma + ficil.' },
      { t: 'buug', role: 'magac', why: 'Magaca shayga — waxa la diidey.' },
    ],
    noteSo: 'Diidmada hadda/joogtada: “ma” + ficilka. Jumladaha “waa” leh: Kani ma aha buug.',
    noteEn: 'Present negation: “ma” + verb. With “waa” sentences: Kani ma aha buug.',
  },
  {
    id: 'waan-akhriyaa-buug',
    sourceNoteId: 's4-m4-l1-g1',
    label: 'Wakhtiga hadda',
    en: 'Present tense',
    tokens: [
      { t: 'Waan', role: 'summade', why: 'Summade — “waan” waa qaabka “aniga” (I). Glossary: waan = I (subject marker).' },
      { t: 'akhriyaa', role: 'fal', why: 'Fal joogto ah (present) — “akhriyaa” = reads. Tusaalaha casharka: Waan akhriyaa buug (hadda/joogto).' },
      { t: 'buug', role: 'magac', why: 'Magaca waxa la akhrinayo.' },
    ],
    noteSo: 'Hadda/joogtada: waan akhriyaa. Hore: waan akhriyay. Mustaqbal: waan akhriyi doonaa.',
    noteEn: 'Present: waan akhriyaa. Past: waan akhriyay. Future: waan akhriyi doonaa.',
  },
  {
    id: 'waan-rabaa-shaah-kulul',
    sourceNoteId: 's3-m4-l1-g1',
    label: 'Sife: kulul',
    en: 'Adjective: kulul',
    tokens: [
      { t: 'Waan', role: 'summade', why: 'Summade — “waan” = aniga (I).' },
      { t: 'rabaa', role: 'fal', why: 'Fal — “rabaa” = want. Casharka: “Waan rabaa …” (I want …).' },
      { t: 'shaah', role: 'magac', why: 'Magaca waxa la rabo.' },
      { t: 'kulul', role: 'sife', why: 'Sife (adjective) — waxaa ku tilmaamaya magaca: shaah kulul = hot tea. (Sife waa nooca “sife” ee buugga.)' },
    ],
    noteSo: 'Si aad wax u dalbato: “Waan rabaa …” ama “Waxaan rabaa …”.',
    noteEn: 'To order: “Waan rabaa …” or “Waxaan rabaa …”.',
  },
];

const ALL_ROLES: WordRole[] = ['magac', 'fal', 'sife', 'tilmaame', 'diirad', 'diidmo', 'summade'];

export default function GrammarDemo() {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const ex = GRAMMAR_EXAMPLES[idx];

  const switchTo = (i: number) => { setIdx(i); setPicked(null); };

  const pickedToken = picked !== null ? ex.tokens[picked] : undefined;

  return (
    <section className="ph-section ph-demo-section white" id="naxwe">
      <p className="ph-eyebrow center rv">NAXWE · VISUAL GRAMMAR</p>
      <h2 className="rv">Understand Somali Grammar Visually</h2>
      <p className="ph-sub center rv">Grammar becomes easier when children can SEE how sentences work.</p>
      <p className="ph-sub center rv" lang="so">Naxwaha waa fududahay marka carruurta arkaan sida jumladaha u shaqeeyaan.</p>

      <div className="ph-gram-card rv">
        <div className="ph-gram-pills" role="tablist" aria-label="Dooro tusaale">
          {GRAMMAR_EXAMPLES.map((g, i) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={i === idx}
              className={i === idx ? 'on' : ''}
              onClick={() => switchTo(i)}
            >{g.label}</button>
          ))}
        </div>

        <p className="ph-gram-sentence" lang="so">
          {ex.tokens.map((tok, i) => (
            <button
              key={`${ex.id}-${i}`}
              type="button"
              className={`ph-gtoken ${tok.role ? `r-${tok.role}` : ''} ${picked === i ? 'picked' : ''}`}
              aria-pressed={picked === i}
              onClick={() => setPicked(picked === i ? null : i)}
            >{tok.t}</button>
          ))}
        </p>

        <div className="ph-gram-panel" aria-live="polite">
          {pickedToken && pickedToken.role ? (
            <>
              <span className={`ph-role-chip r-${pickedToken.role}`}>{ROLE_META[pickedToken.role].so} · {ROLE_META[pickedToken.role].en}</span>
              <p className="ph-gram-word">“{pickedToken.t}”</p>
              <p className="ph-gram-why">{pickedToken.why}</p>
            </>
          ) : (
            <p className="ph-gram-hint">Eraysii eray kasta si aad u aragto doorkiisa. <span lang="en">Tap any word to see its role.</span></p>
          )}
        </div>

        <div className="ph-gram-note">
          <p><strong>Casharka:</strong> {ex.noteSo}</p>
          <p className="ph-sub" lang="en">{ex.noteEn}</p>
        </div>

        <div className="ph-legend" aria-label="Fahamka calaamadaha">
          {ALL_ROLES.map(r => (
            <span key={r} className="ph-legend-item">
              <span className={`ph-swatch r-${r}`} aria-hidden="true" />
              {ROLE_META[r].so} <small lang="en">{ROLE_META[r].en}</small>
            </span>
          ))}
        </div>
        <p className="ph-gram-src">
          Tusaalooyinku waxaa laga soo qaaday casharrada dhabta ah ee SomaliReading —
          qoraallada naxwaha iyo erayada maktabadda.{' '}
          <span lang="en">Examples come from the real lessons and the reading glossary.</span>
        </p>
      </div>
    </section>
  );
}
