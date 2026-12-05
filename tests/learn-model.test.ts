import { describe, expect, it, vi } from 'vitest';
import { books } from '../src/books/index';
import { allLessons, stages as curriculumStages } from '../src/curriculum/index';
import { isMigratedStage, learnLessons, migratedLessons } from '../src/learn/content/index';
import { lessonPath, parseRoute, routeToPath, type Route } from '../src/learn/routes';
import { learningStages, stageIdOf, stageKey, stageLessonCount, statusFor } from '../src/learn/stages';
import { starsFor } from '../src/learn/shell/stars';
import { STAGE_IDS, type LearningStage, type Lesson } from '../src/learn/types';
import { defaultCurriculumData, reportCurriculumIssues, validateCurriculum, type CurriculumData } from '../src/learn/validate';

describe('stages are stated once', () => {
  it('ids are 0..6, contiguous and unique', () => {
    expect(learningStages.map(s => s.id)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(new Set(learningStages.map(s => s.id)).size).toBe(learningStages.length);
  });

  it('names come from the stage files and paths are #/dugsi/<id>', () => {
    learningStages.forEach(s => {
      expect(s.name).toBe(curriculumStages[s.id].titleSo);
      expect(s.path).toBe(`#/dugsi/${s.id}`);
      expect(stageIdOf(stageKey(s.id))).toBe(s.id);
    });
  });

  it('an empty stage is never available', () => {
    expect(statusFor(0)).not.toBe('available');
    for (const s of learningStages) if (s.status === 'available') expect(stageLessonCount(s.id)).toBeGreaterThan(0);
  });
});

describe('lessons are partitioned by stage', () => {
  it('every lesson belongs to exactly one stage', () => {
    const owners = new Map<string, string[]>();
    for (const st of curriculumStages) for (const m of st.modules) for (const l of m.lessons) owners.set(l.id, [...(owners.get(l.id) ?? []), st.id]);
    expect([...owners.values()].every(o => o.length === 1)).toBe(true);
    expect(owners.size).toBe(allLessons().length);
  });

  it('a migrated stage has exactly the lessons it had before, in the same order', () => {
    for (const id of STAGE_IDS) {
      if (!isMigratedStage(id)) continue;
      const before = curriculumStages[id].modules.flatMap(m => m.lessons.map(l => l.id));
      expect(migratedLessons[id]!.map(l => l.id)).toEqual(before);
      expect(migratedLessons[id]!.every(l => l.stage === id)).toBe(true);
    }
    expect(isMigratedStage(1)).toBe(true);
  });
});

describe('routes', () => {
  const all: Route[] = [
    { name: 'home' }, { name: 'paths' }, { name: 'diagnostic' }, { name: 'dashboard' }, { name: 'books' },
    ...STAGE_IDS.map(stage => ({ name: 'stage' as const, stage })),
    ...allLessons().map(l => ({ name: 'lesson' as const, stage: stageIdOf(l.stageId)!, lessonId: l.id })),
    ...books.map(b => ({ name: 'book' as const, bookId: b.id })),
  ];

  it('every route made from the data survives a round trip', () => {
    expect(all.length).toBe(5 + 7 + allLessons().length + books.length);
    for (const r of all) expect(parseRoute(routeToPath(r))).toEqual(r);
  });

  it('lesson paths live under #/dugsi', () => {
    expect(lessonPath(1, 's1-legacy-1')).toBe('#/dugsi/1/s1-legacy-1');
    expect(parseRoute('#/dugsi/1/s1-legacy-1')).toEqual({ name: 'lesson', stage: 1, lessonId: 's1-legacy-1' });
  });

  it('old links still open the same pages', () => {
    expect(parseRoute('#/stage/stage-3')).toEqual({ name: 'stage', stage: 3 });
    expect(parseRoute('#/lesson/s1-legacy-4')).toEqual({ name: 'lesson', stage: 1, lessonId: 's1-legacy-4' });
    for (const l of allLessons()) expect(parseRoute(`#/lesson/${l.id}`)).toEqual({ name: 'lesson', stage: stageIdOf(l.stageId), lessonId: l.id });
    expect(parseRoute('#/dugsi')).toEqual({ name: 'home' });
    expect(parseRoute('')).toEqual({ name: 'home' });
  });

  it('unknown places fall back to the nearest page that exists', () => {
    expect(parseRoute('#/dugsi/9')).toEqual({ name: 'home' });
    expect(parseRoute('#/dugsi/1/no-such-lesson')).toEqual({ name: 'stage', stage: 1 });
    expect(parseRoute('#/dugsi/2/s1-legacy-1')).toEqual({ name: 'stage', stage: 2 }); // a lesson from another stage
    expect(parseRoute('#/lesson/nope')).toEqual({ name: 'home' });
    expect(parseRoute('#/stage/stage-x')).toEqual({ name: 'home' });
    expect(parseRoute('#/book/nope')).toEqual({ name: 'books' });
    expect(parseRoute('#/dugsi/%E0%A4%A')).toEqual({ name: 'home' });
  });
});

describe('validateCurriculum', () => {
  it('the real curriculum has no errors (warnings are printed)', () => {
    const issues = validateCurriculum();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
    const end = vi.spyOn(console, 'groupEnd').mockImplementation(() => {});
    reportCurriculumIssues(issues);
    for (const i of issues) process.stdout.write(`  [${i.severity}] ${i.code} · ${i.where} · ${i.message}\n`);
    warn.mockRestore(); group.mockRestore(); end.mockRestore();
    expect(issues.filter(i => i.severity === 'error')).toEqual([]);
  });

  it('finds the known Stage 1 gaps: long vowels used before Unit 5 teaches them', () => {
    const unseen = validateCurriculum().filter(i => i.code === 'unseen-grapheme').map(i => i.where);
    expect(unseen).toEqual(expect.arrayContaining(['s1-legacy-2/s1-u2-build-moos', 's1-legacy-3/s1-u3-build-caano']));
  });

  const lesson = (over: Partial<Lesson>): Lesson => ({
    id: 'x1', stage: 1, title: 'X', steps: [], teaches: [], assumes: [], goals: [], recap: [], minutes: 5, emoji: '🔤', ...over,
  });
  const data = (over: Partial<CurriculumData>): CurriculumData => ({ ...defaultCurriculumData(), lessons: [], trails: [], ...over });
  const codes = (d: CurriculumData) => validateCurriculum(d).map(i => `${i.severity}:${i.code}`);

  it.each([
    ['duplicate lesson id', data({ lessons: [lesson({}), lesson({})] }), 'error:duplicate-id'],
    ['duplicate step id', data({ lessons: [
      lesson({ steps: [{ id: 's', kind: 'meet', prompt: '', answer: '', skill: 'akhris', graded: false }] }),
      lesson({ id: 'x2', steps: [{ id: 's', kind: 'meet', prompt: '', answer: '', skill: 'akhris', graded: false }] }),
    ] }), 'error:duplicate-id'],
    ['unknown prerequisite', data({ lessons: [lesson({ assumes: ['ghost'] })] }), 'error:unknown-lesson'],
    ['prerequisite loop', data({ lessons: [lesson({ assumes: ['x2'] }), lesson({ id: 'x2', assumes: ['x1'] })] }), 'error:unreachable-prerequisite'],
    ['prerequisite from a later stage', data({ lessons: [lesson({ assumes: ['x2'] }), lesson({ id: 'x2', stage: 3 })] }), 'error:unreachable-prerequisite'],
    ['letter not taught yet', data({ lessons: [lesson({ teaches: ['b', 'a'], steps: [{ id: 's', kind: 'blend', prompt: '', answer: [], word: 'bisad', skill: 'qoris', graded: true }] })] }), 'warning:unseen-grapheme'],
    ['audio not in any manifest', data({ lessons: [lesson({ steps: [{ id: 's', kind: 'meet', prompt: '', answer: '', audioKey: 'word:no-such-word', skill: 'akhris', graded: false }] })] }), 'error:missing-audio'],
    ['audio not approved yet', data({ lessons: [lesson({ steps: [{ id: 's', kind: 'meet', prompt: '', answer: '', audioKey: 'passage:s1-m2-l1-p1', skill: 'akhris', graded: false }] })] }), 'warning:missing-audio'],
    ['missing book', data({ lessons: [lesson({ steps: [{ id: 's', kind: 'read', prompt: '', answer: '', bookId: 'b99', skill: 'akhris', graded: false }] })] }), 'error:missing-book'],
    ['available stage with no lessons', data({ stages: [{ id: 0, name: 'X', tagline: '', status: 'available', path: '#/dugsi/0' } satisfies LearningStage], lessonCount: () => 0 }), 'error:empty-stage'],
    ['empty trail', data({ trails: [{ id: 't', pathway: 'A', title: 'T', lessonIds: [] }] }), 'error:empty-trail'],
    ['trail with an unknown lesson', data({ trails: [{ id: 't', pathway: 'A', title: 'T', lessonIds: ['ghost'] }] }), 'error:unknown-lesson'],
  ])('%s → %s', (_name, d, code) => {
    expect(codes(d)).toContain(code);
  });

  it('every migrated lesson has steps and every graded step has an answer', () => {
    for (const l of learnLessons()) {
      expect(l.steps.length).toBeGreaterThan(0);
      for (const s of l.steps.filter(x => x.graded && x.kind !== 'meet' && !x.pairs && !x.passageId)) expect(s.answer, `${l.id}/${s.id}`).not.toEqual('');
    }
  });
});

describe('stars', () => {
  it('3 from 90 %, 2 from 60 %, 1 for any, 0 for none', () => {
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(9, 10)).toBe(3);
    expect(starsFor(6, 10)).toBe(2);
    expect(starsFor(1, 10)).toBe(1);
    expect(starsFor(0, 10)).toBe(0);
    expect(starsFor(0, 0)).toBe(0);
  });
});
