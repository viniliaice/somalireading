/**
 * Homepage demo data integrity.
 *
 * The grammar demo must point at real curriculum grammar notes, and the lesson
 * preview must be built from real curriculum exercises — these tests fail if a
 * note or exercise id drifts out of the data.
 */
import { describe, expect, it } from 'vitest';
import { grammarById } from '../src/learn/content/index';
import { GRAMMAR_EXAMPLES, ROLE_META } from '../src/parents/GrammarDemo';
import { buildPreviewSteps } from '../src/parents/LessonPreview';

describe('grammar demo examples come from the real curriculum', () => {
  it('every example references an existing grammar note', () => {
    expect(GRAMMAR_EXAMPLES.length).toBeGreaterThanOrEqual(4);
    for (const ex of GRAMMAR_EXAMPLES) {
      const note = grammarById(ex.sourceNoteId);
      expect(note, `${ex.id} → ${ex.sourceNoteId}`).toBeDefined();
      expect(note!.examples.length + note!.explanationSo.length).toBeGreaterThan(0);
      expect(ex.noteSo.length).toBeGreaterThan(0);
      expect(ex.noteEn.length).toBeGreaterThan(0);
    }
  });

  it('every token uses a known role and carries an explanation', () => {
    const roles = new Set(Object.keys(ROLE_META));
    for (const ex of GRAMMAR_EXAMPLES) {
      expect(ex.tokens.length, ex.id).toBeGreaterThanOrEqual(3);
      const tagged = ex.tokens.filter(t => t.role);
      expect(tagged.length, ex.id).toBeGreaterThanOrEqual(2);
      for (const tok of ex.tokens) {
        if (tok.role) {
          expect(roles.has(tok.role), `${ex.id}: ${tok.t}`).toBe(true);
          expect(tok.why?.length ?? 0, `${ex.id}: ${tok.t}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('covers every role the legend shows', () => {
    const used = new Set(GRAMMAR_EXAMPLES.flatMap(ex => ex.tokens.map(t => t.role).filter(Boolean)));
    for (const role of Object.keys(ROLE_META)) expect(used.has(role), role).toBe(true);
  });
});

describe('lesson preview is built from real exercises', () => {
  it('resolves the four sample steps with the right shapes', () => {
    const steps = buildPreviewSteps();
    expect(steps.phonics.kind).toBe('picture');
    expect(steps.phonics.choices?.length).toBeGreaterThan(1);
    expect(steps.vocab.kind).toBe('picture');
    expect(steps.read.kind).toBe('read');
    expect(steps.read.level).toBe(5);
    expect(steps.grammar.kind).toBe('write');
    expect(steps.grammar.sentence).toContain('___');
    expect(steps.grammar.answer).toBe('baa');
    expect(steps.grammar.choices).toEqual(['waa', 'baa', 'iyo']);
  });

  it('keeps the real exercise ids so progress keys stay meaningful', () => {
    const steps = buildPreviewSteps();
    expect(steps.grammar.id).toBe('s4-m5-l1-e2');
    expect(steps.phonics.id).toMatch(/^s1-u\d+-first-b$/);
    expect(steps.vocab.id).toMatch(/^s1-u\d+-picture-b$/);
    expect(steps.read.id).toMatch(/^s1-u\d+-read5-libaax$/);
  });
});
