// @vitest-environment jsdom
/**
 * The four homepage sample lessons (“Isku day casharrada”).
 *
 * Checks the content (approved audio only, nothing untaught, wording taken from Stage 1), that
 * every sample plays start to finish in the lesson shell, that playing one never touches saved
 * progress, and that the homepage section shows four cards with one start button each.
 */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { tokenize } from '../src/curriculum';
import { learnLessons } from '../src/learn/content/index';
import { defaultCurriculumData, validateCurriculum } from '../src/learn/validate';
import { sampleLessons } from '../src/try/lessons';
import { sampleCards, sampleIndexFromHash, samplePath, takeReturnSection, TRY_SECTION_ID } from '../src/try/meta';
import { TryLessonPage } from '../src/try/TryLessonPage';

vi.mock('../src/auth/AuthContext', () => ({ useAuth: () => ({ user: null, loading: false, signOut: vi.fn() }) }));
vi.mock('../src/access/useAccessStatus', () => ({ useAccessStatus: () => ({ status: 'signed-out', loading: false }) }));

window.scrollTo = (() => {}) as typeof window.scrollTo;
afterEach(() => { cleanup(); window.location.hash = ''; sessionStorage.clear(); localStorage.clear(); });

const settle = () => act(() => new Promise(r => setTimeout(r, 0)));
async function loaded(container: HTMLElement) {
  for (let k = 0; k < 100 && (container.textContent ?? '').includes('Waa la soo rarayaa'); k++) await settle();
}
const next = () => fireEvent.click(screen.getByRole('button', { name: /^(Aan bilowno|Xiga|Dhammee)/ }));

describe('sample lessons — content', () => {
  it('there are exactly four, matching their homepage cards', () => {
    expect(sampleLessons).toHaveLength(4);
    expect(sampleCards).toHaveLength(4);
    sampleLessons.forEach((l, i) => {
      expect(l.title).toBe(sampleCards[i].title);
      expect(l.goals).toEqual([sampleCards[i].goal]);
      expect(l.steps.length).toBeGreaterThanOrEqual(4);
      expect(l.steps.length).toBeLessThanOrEqual(8);
    });
  });

  it('pass the curriculum checks: approved audio only, every word decodable from taught letters, no clashing ids', () => {
    const data = { ...defaultCurriculumData(), lessons: sampleLessons };
    expect(validateCurriculum(data)).toEqual([]);
    // Step ids must not collide with real lessons (step ids are progress keys).
    const real = new Set(learnLessons().flatMap(l => l.steps.map(s => s.id)));
    for (const s of sampleLessons.flatMap(l => l.steps)) expect(real.has(s.id), s.id).toBe(false);
  });

  it('only ever asks about letters a sample has already taught', () => {
    const taught = new Set<string>();
    for (const l of sampleLessons) {
      for (const s of l.steps) {
        if (s.kind === 'meet' && s.grapheme) { taught.add(s.grapheme); continue; }
        if (s.choose === 'letter') for (const c of s.choices ?? []) expect(taught.has(c), `${s.id}: ${c}`).toBe(true);
        if (s.word && s.choose !== 'letter') for (const g of tokenize(s.word)) expect(taught.has(g), `${s.id}: ${g}`).toBe(true);
        if (s.choices) expect(s.choices).toContain(s.answer);
      }
    }
  });

  it('use Stage 1’s own wording for every prompt', () => {
    const stage1Prompts = new Set(learnLessons().flatMap(l => l.steps.map(s => s.prompt.replace(/“[^”]*”/, '“…”'))));
    for (const s of sampleLessons.flatMap(l => l.steps)) expect(stage1Prompts.has(s.prompt.replace(/“[^”]*”/, '“…”')), s.id).toBe(true);
  });

  it('routes: #/isku-day/1–4 only', () => {
    expect(sampleCards.map((_, i) => sampleIndexFromHash(samplePath(i + 1)))).toEqual([0, 1, 2, 3]);
    for (const bad of ['#/isku-day/0', '#/isku-day/5', '#/isku-day/x', '#/isku-day', '#/isku-day/1/extra']) expect(sampleIndexFromHash(bad), bad).toBeUndefined();
  });
});

describe('sample lessons — playing', () => {
  it('each one plays start to finish, offers the next sample, and saves nothing', async () => {
    const before = { ...localStorage };
    for (let n = 1; n <= 4; n++) {
      window.location.hash = samplePath(n);
      const { container, unmount } = render(<TryLessonPage hash={samplePath(n)} />);
      const lesson = sampleLessons[n - 1];
      for (let i = 0; i < lesson.steps.length + 1; i++) {
        await loaded(container);
        expect(container.textContent).not.toMatch(/lama helin/);
        next();
      }
      await loaded(container);
      expect(container.textContent).toMatch(/Hambalyo/);
      const main = screen.getByRole('button', { name: n < 4 ? /^Casharka xiga/ : /^Dib ugu noqo casharrada/ });
      fireEvent.click(main);
      if (n < 4) expect(window.location.hash).toBe(samplePath(n + 1));
      else {
        expect(window.location.hash).toBe('#/');
        expect(takeReturnSection()).toBe(TRY_SECTION_ID);
      }
      unmount();
    }
    expect({ ...localStorage }).toEqual(before);
  });

  it('“Ka bax” goes back to the homepage section', async () => {
    window.location.hash = samplePath(2);
    render(<TryLessonPage hash={samplePath(2)} />);
    fireEvent.click(screen.getByRole('button', { name: /Ka bax casharka/ }));
    expect(window.location.hash).toBe('#/');
    expect(takeReturnSection()).toBe(TRY_SECTION_ID);
  });

  it('an unknown sample number goes back to the homepage', async () => {
    window.location.hash = '#/isku-day/9';
    render(<TryLessonPage hash="#/isku-day/9" />);
    await settle();
    expect(window.location.hash).toBe('#/');
  });
});

describe('homepage section', () => {
  it('shows four cards, each with its own start button', async () => {
    window.matchMedia ??= ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    const { ParentsHome } = await import('../src/parents/ParentsHome');
    const { container } = render(<ParentsHome />);
    const section = container.querySelector(`#${TRY_SECTION_ID}`) as HTMLElement;
    expect(section).toBeTruthy();
    const cards = within(section).getAllByRole('listitem');
    expect(cards).toHaveLength(4);
    cards.forEach((card, i) => {
      const btn = within(card).getByRole('link', { name: new RegExp(`Bilow casharka ${i + 1}`) });
      expect(btn.getAttribute('href')).toBe(samplePath(i + 1));
    });
  });
});
