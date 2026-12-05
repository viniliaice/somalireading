// @vitest-environment jsdom
/**
 * Stage 1 in the lesson shell.
 *
 * `fixtures/stage1-before.json` is the text of every page of every Stage 1 lesson, captured from
 * the old lesson pages (src/school/LessonView.tsx + src/school/phonics.tsx) before they were
 * replaced. The new shell must show the same pages in the same order with the same text.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { stageById } from '../src/curriculum/index';
import { stage1Lessons } from '../src/learn/content/stage-1';
import { LessonShell } from '../src/learn/shell/LessonShell';
import type { Lesson } from '../src/learn/types';

afterEach(cleanup);
const grade = vi.fn();
const vocab = vi.fn();
const exit = vi.fn();
beforeEach(() => { grade.mockClear(); vocab.mockClear(); exit.mockClear(); });

import beforeJson from './fixtures/stage1-before.json';
const before: Record<string, string[]> = beforeJson;
const lessonOf = (id: string) => stage1Lessons.find(l => l.id === id)!;
const settle = () => act(() => new Promise(r => setTimeout(r, 0)));
/** Wait until the page’s activity chunk has loaded. */
async function loaded(container: HTMLElement) {
  for (let k = 0; k < 100 && (container.textContent ?? '').includes('Waa la soo rarayaa'); k++) await settle();
}
const pageText = (c: HTMLElement) => (c.querySelector('.sc-page')?.textContent ?? '').replace(/\s+/g, ' ').trim();
const next = () => fireEvent.click(screen.getByRole('button', { name: /^(Aan bilowno|Xiga|Dhammee)/ }));
function open(lesson: Lesson) {
  return render(<LessonShell lesson={lesson} onExit={exit} onGrade={grade} onVocab={vocab} />);
}
async function goToStep(container: HTMLElement, lesson: Lesson, stepId: string) {
  const n = lesson.steps.findIndex(s => s.id === stepId) + 1;
  for (let i = 0; i < n; i++) next();
  await loaded(container);
}

describe('Stage 1 migration keeps every lesson’s content', () => {
  it('every old exercise is a step with the same id, prompt, answer and choices', () => {
    for (const old of stageById('stage-1')!.modules.flatMap(m => m.lessons)) {
      const l = lessonOf(old.id);
      for (const ex of old.exercises) {
        const matches = l.steps.filter(s => s.id === ex.id);
        expect(matches, ex.id).toHaveLength(1);
        const s = matches[0];
        expect(s.graded, ex.id).toBe(ex.objective);
        expect(s.skill, ex.id).toBe(ex.skill);
        if (ex.promptSo) expect(s.prompt, ex.id).toBe(ex.promptSo);
        if (ex.options) expect(s.choices, ex.id).toEqual(ex.options);
        if (ex.answer !== undefined && !['flashcards', 'match-word-picture', 'read-answer'].includes(ex.type)) expect(s.answer, ex.id).toEqual(ex.answer);
        if (ex.word) expect(s.word, ex.id).toBe(ex.word);
      }
      expect(l.title).toBe(old.titleSo);
      expect(l.goals).toEqual(old.objectivesSo);
      expect(l.recap).toEqual(old.reviewSo);
    }
  });

  it('every Stage 1 lesson plays start to finish and shows the same text on every page as before', async () => {
    let pages = 0;
    for (const l of stage1Lessons) {
      const { container, unmount } = open(l);
      const seen: string[] = [];
      for (let i = 0; i < l.steps.length + 2; i++) {
        await loaded(container);
        let text = pageText(container);
        // The only intended change: the small “hear” buttons next to long/short vowel choices now show a word, not just an icon.
        const step = l.steps[i - 1];
        if (step?.kind === 'listen') for (const c of step.choices ?? []) text = text.replace(` Dhagayso ${c}`, '');
        seen.push(text);
        expect(container.textContent).not.toMatch(/lama helin/);
        if (i < l.steps.length + 1) next();
      }
      expect(seen, l.id).toEqual(before[l.id]);
      expect(seen[seen.length - 1]).toMatch(/Hambalyo/);
      pages += seen.length;
      unmount();
    }
    expect(pages).toBe(138);
  });
});

describe('Stage 1 activities behave as before', () => {
  it('a lesson opens with letter cards and games; the shell gives the feedback', async () => {
    const l = lessonOf('s1-legacy-1');
    const { container } = open(l);
    next();
    await loaded(container);
    expect(screen.getByRole('button', { name: 'Xarafka a, dhagayso dhawaaqiisa' })).toBeTruthy();
    next();
    await loaded(container);
    expect(screen.getByText(/Erayga “af” xarafkee/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'O o' }));
    expect(grade).toHaveBeenLastCalledWith('s1-u1-first-a', false);
    expect(screen.getByRole('status').textContent).toContain('Isku day');
    fireEvent.click(screen.getByRole('button', { name: 'A a' }));
    expect(grade).toHaveBeenLastCalledWith('s1-u1-first-a', true);
    expect(screen.getByRole('status').textContent).toContain('Waa sax');
  });

  it('the build-the-word game grades the order of the sound tiles', async () => {
    const l = lessonOf('s1-legacy-4');
    const { container } = open(l);
    await goToStep(container, l, 's1-u4-build-dhar');
    fireEvent.click(screen.getByRole('button', { name: 'Dhawaaqa dh' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dhawaaqa a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dhawaaqa r' }));
    expect(grade).toHaveBeenLastCalledWith('s1-u4-build-dhar', true);
  });

  it('unit 6 has a five-step reading ladder that is practice only', () => {
    const ladder = lessonOf('s1-legacy-6').steps.filter(s => s.kind === 'read');
    expect(ladder.map(s => s.level)).toEqual([1, 2, 3, 4, 5, 5]);
    expect(ladder.every(s => !s.graded)).toBe(true);
  });

  it('reading step 5: the child tries alone first, then reveals the sounds and checks', async () => {
    const l = lessonOf('s1-legacy-6');
    const step = l.steps.find(s => s.kind === 'read' && s.level === 5)!;
    const { container } = open(l);
    await goToStep(container, l, step.id);
    expect(container.querySelector('.blend-tile')).toBeNull();
    expect(screen.getByText(step.word!)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Eeg oo dhagayso/ }));
    expect(container.querySelectorAll('.blend-tile').length).toBeGreaterThan(2);
    fireEvent.click(screen.getByRole('button', { name: 'Haa' }));
    expect(grade).toHaveBeenLastCalledWith(step.id, true);
    expect(screen.getByRole('status').textContent).toMatch(/fiican/);
  });

  it('reading steps 1–4 show only that step’s controls', async () => {
    const l = lessonOf('s1-legacy-6');
    const { container } = open(l);
    await goToStep(container, l, l.steps.find(s => s.level === 1)!.id);
    expect(screen.queryByRole('button', { name: /Dhawaaq kasta/ })).toBeNull();
    next(); await loaded(container);
    expect(screen.getByRole('button', { name: 'Isku dar caa' })).toBeTruthy();
    next(); await loaded(container);
    expect(screen.getByRole('button', { name: /Dhawaaq kasta/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Isku dar$/ })).toBeNull();
    next(); await loaded(container);
    expect(screen.getByRole('button', { name: /Isku dar/ })).toBeTruthy();
    expect(grade).not.toHaveBeenCalled();
  });

  it('flashcards record each word as a word review and grade the set once', async () => {
    const l = lessonOf('s1-m2-l1');
    const { container } = open(l);
    await goToStep(container, l, 's1-m2-l1-e1');
    for (let i = 0; i < 8; i++) fireEvent.click(screen.getByRole('button', { name: 'Waan xasuustay' }));
    expect(vocab).toHaveBeenCalledTimes(8);
    expect(vocab).toHaveBeenCalledWith('s1-haddii', true);
    expect(grade).toHaveBeenCalledTimes(1);
    expect(grade).toHaveBeenCalledWith('s1-m2-l1-e1', true);
  });
});

describe('the shell', () => {
  it('exit and back show an icon with words, and exit returns to the stage map', () => {
    open(lessonOf('s1-legacy-1'));
    const exitBtn = screen.getByRole('button', { name: /Ka bax casharka/ });
    expect(exitBtn.textContent).toContain('Ka bax');
    expect(screen.getByRole('button', { name: 'Dib u noqo heerka' }).textContent).toContain('Dib');
    fireEvent.click(exitBtn);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it('← and → turn the pages, but not while typing', async () => {
    const l = lessonOf('s1-m2-l1');
    const { container } = open(l);
    const count = () => container.querySelector('.sc-wizard-count')!.textContent;
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(count()).toBe(`2/${l.steps.length + 2}`);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(count()).toBe(`1/${l.steps.length + 2}`);
    await goToStep(container, l, 's1-m2-l1-e6');
    const input = screen.getByRole('textbox', { name: 'Qoraalka erayga' });
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(count()).toBe(`${l.steps.length + 1}/${l.steps.length + 2}`);
  });

  it('the feedback line is a polite live region', async () => {
    const l = lessonOf('s1-legacy-8');
    const { container } = open(l);
    next(); await loaded(container);
    expect(container.querySelector('.ln-feedback')!.getAttribute('aria-live')).toBe('polite');
  });

  it('a sound that cannot play says why', async () => {
    const l = lessonOf('s1-legacy-1');
    const { container } = open(l);
    next(); await loaded(container);
    fireEvent.click(screen.getByRole('button', { name: 'Xarafka a, dhagayso dhawaaqiisa' }));
    await settle(); await settle();
    // jsdom has no audio output, so the approved recording cannot play here.
    expect(container.querySelector('.ln-audio-msg')?.textContent).toMatch(/Codka ma shaqayn|Cod la ansixiyey/);
  });

  it('the finish screen shows stars for first-try answers', async () => {
    const l = lessonOf('s1-legacy-8');
    const { container } = open(l);
    for (const s of l.steps) {
      next(); await loaded(container);
      fireEvent.click(screen.getByRole('button', { name: String(s.answer) }));
    }
    next();
    expect(screen.getByRole('img', { name: '3 xiddigood oo 3 ka mid ah' })).toBeTruthy();
    expect(screen.getByText(/8 \/ 8 markii ugu horreysay/)).toBeTruthy();
  });

  it('no Stage 1 page has a nested scroll box', async () => {
    const l = lessonOf('s1-legacy-2');
    const { container } = open(l);
    next(); await loaded(container);
    expect(container.querySelector('.sc-page-area')).toBeTruthy();
    expect(container.querySelectorAll('[style*="overflow: auto"], [style*="overflow-y: scroll"]').length).toBe(0);
  });
});
