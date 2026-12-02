// @vitest-environment jsdom
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor, cleanup} from '@testing-library/react';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {planBlend, blendAvailability, soundPath, wordPath, SLOW_GAP, PASS_PAUSE} from '../src/blend';
import {letters, pairs, tokenize} from '../src/curriculum';

vi.mock('../src/blend', async importOriginal => ({
  ...await importOriginal<typeof import('../src/blend')>(),
  playBlend: vi.fn(async (_tiles: string[], _word: string | undefined, _mode: string, onHighlight: (t: number[]) => void) => { onHighlight([0]); return 'played'; }),
  playClip: vi.fn(async () => 'played'),
  preloadBlend: vi.fn()
}));
import * as blend from '../src/blend';
import BlendWord from '../src/BlendWord';

// jsdom has no PointerEvent; without it clientX is dropped from fireEvent.pointer*.
if (typeof window !== 'undefined' && !('PointerEvent' in window)) {
  class PointerEventPolyfill extends MouseEvent { pointerId: number; constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 0; } }
  (window as unknown as {PointerEvent: typeof PointerEventPolyfill}).PointerEvent = PointerEventPolyfill;
}

const words = [...letters.map(l => l.word), ...pairs.flatMap(p => [p.short, p.long])];

describe('blending timeline', () => {
  it('sounds out slowly with a gap between sounds', () => {
    const {steps, total} = planBlend(['g', 'e', 'r', 'i'], [0.4, 0.3, 0.35, 0.3], 'sounds');
    expect(steps.map(s => s.path)).toEqual(['g', 'e', 'r', 'i'].map(soundPath));
    expect(steps.map(s => s.tiles)).toEqual([[0], [1], [2], [3]]);
    expect(steps[1].at).toBeCloseTo(0.4 + SLOW_GAP);
    expect(total).toBeCloseTo(0.4 + 0.3 + 0.35 + 0.3 + 3 * SLOW_GAP);
  });

  it('blends: slow pass, quick overlapping pass, then the whole word with every tile lit', () => {
    const d = [0.4, 0.3, 0.35, 0.3];
    const {steps, total} = planBlend(['g', 'e', 'r', 'i'], d, 'blend', {path: wordPath('geri'), duration: 0.5});
    expect(steps).toHaveLength(9);
    const quick = steps.slice(4, 8);
    for (let i = 1; i < quick.length; i++) {
      const prevEnd = quick[i - 1].at + quick[i - 1].duration;
      expect(quick[i].at).toBeLessThan(prevEnd); // sounds run into each other
      expect(quick[i].at).toBeGreaterThan(quick[i - 1].at);
    }
    const word = steps[8];
    expect(word.path).toBe('/audio/words/geri.mp3');
    expect(word.tiles).toEqual([0, 1, 2, 3]);
    expect(word.at).toBeCloseTo(quick[3].at + quick[3].duration + PASS_PAUSE);
    expect(total).toBeCloseTo(word.at + 0.5);
  });

  it('still blends the sounds when a word has no whole-word recording', () => {
    const {steps} = planBlend(['b', 'a', 'r'], [0.3, 0.3, 0.3], 'blend', null);
    expect(steps).toHaveLength(6);
    expect(steps.every(s => s.tiles.length === 1)).toBe(true);
  });

  it('keeps digraphs and long vowels as one sound', () => {
    expect(planBlend(tokenize('dhiig'), [0.3, 0.5, 0.3], 'sounds').steps.map(s => s.path))
      .toEqual(['/audio/sounds/dh.mp3', '/audio/sounds/ii.mp3', '/audio/sounds/g.mp3']);
  });

  it('every Stage 1 word can be fully sounded out and blended from approved recordings', () => {
    for (const w of words) {
      const a = blendAvailability(tokenize(w), w);
      expect(a.missing, w).toEqual([]);
      expect(a.soundsOk && a.wordOk, w).toBe(true);
      for (const t of tokenize(w)) expect(existsSync(join('public', soundPath(t))), t).toBe(true);
    }
  });

  it('refuses tiles that have no approved sound', () => {
    expect(blendAvailability(['ʔ', 'a'], 'ʔa')).toMatchObject({soundsOk: false, missing: ['ʔ'], wordOk: false});
  });
});

describe('BlendWord', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('shows one sound button per tile, with bars for digraphs and long vowels', () => {
    const {container} = render(<BlendWord word="shukumaan"/>);
    const tiles = Array.from(container.querySelectorAll('.blend-tile'));
    expect(tiles.map(t => t.textContent)).toEqual(['sh', 'u', 'k', 'u', 'm', 'aa', 'n']);
    expect(container.querySelectorAll('.blend-tile.multi')).toHaveLength(2);
  });

  it('blends the word with the recorded sounds and the whole-word recording', async () => {
    render(<BlendWord word="geri"/>);
    fireEvent.click(screen.getByRole('button', {name: /Isku dar/}));
    await waitFor(() => expect(blend.playBlend).toHaveBeenCalledWith(['g', 'e', 'r', 'i'], 'geri', 'blend', expect.any(Function)));
  });

  it('sounds out each sound slowly, and plays a single sound when its tile is tapped', async () => {
    render(<BlendWord word="dhar"/>);
    fireEvent.click(screen.getByRole('button', {name: /Dhawaaq kasta/}));
    await waitFor(() => expect(blend.playBlend).toHaveBeenCalledWith(['dh', 'a', 'r'], 'dhar', 'sounds', expect.any(Function)));
    fireEvent.click(screen.getByRole('button', {name: 'Dhawaaqa dh'}));
    expect(blend.playClip).toHaveBeenCalledWith('/audio/sounds/dh.mp3');
    fireEvent.click(screen.getByRole('button', {name: /Erayga/}));
    expect(blend.playClip).toHaveBeenCalledWith('/audio/words/dhar.mp3');
  });

  it('plays each sound as a finger slides along the arrow, then the word at the end', () => {
    const {container} = render(<BlendWord word="nal"/>);
    const tiles = Array.from(container.querySelectorAll<HTMLElement>('.blend-tile'));
    tiles.forEach((t, i) => { t.getBoundingClientRect = () => ({left: i * 60, right: i * 60 + 50, width: 50, top: 0, bottom: 50, height: 50, x: i * 60, y: 0, toJSON: () => ({})}); });
    const track = screen.getByTestId('blend-track');
    fireEvent.pointerDown(track, {clientX: 5, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 65, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 70, pointerId: 1}); // same tile: no repeat
    fireEvent.pointerMove(track, {clientX: 125, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 170, pointerId: 1}); // past the end
    fireEvent.pointerUp(track, {pointerId: 1});
    expect(vi.mocked(blend.playClip).mock.calls.map(c => c[0])).toEqual([
      '/audio/sounds/n.mp3', '/audio/sounds/a.mp3', '/audio/sounds/l.mp3', '/audio/words/nal.mp3'
    ]);
  });

  it('does not offer blending when a sound is not approved', () => {
    render(<BlendWord word="pa"/>); // Somali spelling has no p, so there is no recording for it
    expect(screen.queryByRole('button', {name: /Isku dar/})).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/lama ansixin/);
  });
});
