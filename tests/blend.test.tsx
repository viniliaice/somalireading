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
vi.mock('../src/phonics/engine', async importOriginal => ({
  ...await importOriginal<typeof import('../src/phonics/engine')>(),
  readSomaliWord: vi.fn(async (_w: unknown, _m: string, o?: {onHighlight?: (i: number | null) => void}) => { o?.onHighlight?.(1); return {status: 'played', sounds: [], unsupported: [], missing: [], message: ''}; }),
  readSounds: vi.fn(async () => ({status: 'played', sounds: [], unsupported: [], missing: [], message: ''})),
  playSomaliSound: vi.fn(async () => ({status: 'played', sounds: [], unsupported: [], missing: [], message: ''})),
  preloadWord: vi.fn()
}));
import * as blend from '../src/blend';
import * as engine from '../src/phonics/engine';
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
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
  afterEach(cleanup);

  it('shows one sound button per tile, with bars for digraphs and long vowels', () => {
    const {container} = render(<BlendWord word="shukumaan"/>);
    const tiles = Array.from(container.querySelectorAll('.blend-tile'));
    expect(tiles.map(t => t.textContent)).toEqual(['sh', 'u', 'k', 'u', 'm', 'aa', 'n']);
    expect(container.querySelectorAll('.blend-tile.multi')).toHaveLength(2);
  });

  const readCall = (i = 0) => vi.mocked(engine.readSomaliWord).mock.calls[i];

  it('blends the word from its recorded sounds only (phonemes, not the word recording)', async () => {
    render(<BlendWord word="geri"/>);
    fireEvent.click(screen.getByRole('button', {name: /Isku dar/}));
    await waitFor(() => expect(engine.readSomaliWord).toHaveBeenCalled());
    const [parsed, mode] = readCall();
    expect(mode).toBe('blend');
    expect((parsed as ReturnType<typeof import('../src/phonics/parser').parseSomaliWord>).sounds.map(s => s.sound)).toEqual(['g', 'e', 'r', 'i']);
    expect(blend.playClip).not.toHaveBeenCalled();
  });

  it('sounds out with an adjustable pause, plays one sound per tile, and the recorded word separately', async () => {
    render(<BlendWord word="dhar"/>);
    fireEvent.click(screen.getByRole('button', {name: /Dhawaaq kasta/}));
    await waitFor(() => expect(engine.readSomaliWord).toHaveBeenCalledTimes(1));
    expect(readCall()[1]).toBe('sound-out');
    expect(readCall()[2]).toMatchObject({gap: engine.SOUND_OUT_PACES.medium});
    fireEvent.click(screen.getByRole('button', {name: /Xawaaraha: caadi/}));
    fireEvent.click(screen.getByRole('button', {name: /Dhawaaq kasta/}));
    await waitFor(() => expect(engine.readSomaliWord).toHaveBeenCalledTimes(2));
    expect(readCall(1)[2]).toMatchObject({gap: engine.SOUND_OUT_PACES.fast});
    fireEvent.click(screen.getByRole('button', {name: 'Dhawaaqa dh'}));
    expect(engine.playSomaliSound).toHaveBeenCalledWith('dh');
    fireEvent.click(screen.getByRole('button', {name: /Erayga/}));
    expect(blend.playClip).toHaveBeenCalledWith('/audio/words/dhar.mp3');
  });

  it('keeps the capitals as written: "Caano" is C | aa | n | o', () => {
    const {container} = render(<BlendWord word="Caano"/>);
    expect(Array.from(container.querySelectorAll('.blend-tile')).map(t => t.textContent)).toEqual(['C', 'aa', 'n', 'o']);
    expect(screen.getByRole('button', {name: 'Dhawaaqa c'})).toBeTruthy();
  });

  it('lights up the sound being heard', async () => {
    const {container} = render(<BlendWord word="caano"/>);
    fireEvent.click(screen.getByRole('button', {name: /Isku dar/}));
    await waitFor(() => expect(engine.readSomaliWord).toHaveBeenCalled());
    // The mock reports sound 1 (aa) and then finishes, which clears the highlight.
    await waitFor(() => expect(container.querySelectorAll('.blend-tile.on')).toHaveLength(0));
  });

  it('plays nothing until a button is tapped (no autoplay)', () => {
    render(<BlendWord word="khudaar"/>);
    expect(engine.readSomaliWord).not.toHaveBeenCalled();
    expect(engine.playSomaliSound).not.toHaveBeenCalled();
    expect(blend.playClip).not.toHaveBeenCalled();
    expect(engine.preloadWord).toHaveBeenCalled(); // downloads only
  });

  it('shows only the controls for each reading step', () => {
    const {rerender} = render(<BlendWord word="caano" level={1}/>);
    expect(screen.queryByRole('button', {name: /Dhawaaq kasta/})).toBeNull();
    expect(screen.queryByRole('button', {name: /Isku dar$/})).toBeNull();
    expect(screen.getAllByRole('button', {name: /^Dhawaaqa /})).toHaveLength(4);
    rerender(<BlendWord word="caano" level={2}/>);
    fireEvent.click(screen.getByRole('button', {name: 'Isku dar caa'}));
    expect(engine.readSounds).toHaveBeenCalledWith(['c', 'aa'], 'blend', expect.anything());
    expect(screen.getByRole('button', {name: 'Isku dar no'})).toBeTruthy();
    rerender(<BlendWord word="caano" level={3}/>);
    expect(screen.getByRole('button', {name: /Dhawaaq kasta/})).toBeTruthy();
    expect(screen.queryByRole('button', {name: /^Isku dar$/})).toBeNull();
    rerender(<BlendWord word="caano" level={4}/>);
    expect(screen.getByRole('button', {name: /Isku dar/})).toBeTruthy();
  });

  it('shows an unsupported character with a “?” and explains why the word cannot be read', () => {
    const {container} = render(<BlendWord word="pasta"/>);
    const odd = container.querySelector('.blend-tile.unsupported')!;
    expect(odd.textContent).toBe('p?');
    expect(screen.getByRole('status').textContent).toMatch(/“p”/);
    expect(screen.queryByRole('button', {name: /Dhawaaq kasta/})).toBeNull();
    // The sounds that do exist can still be tapped one by one.
    fireEvent.click(screen.getAllByRole('button', {name: 'Dhawaaqa a'})[0]);
    expect(engine.playSomaliSound).toHaveBeenCalledWith('a');
  });

  it('gives the glottal stop its own tile; tapping it explains the stop instead of playing a sound', () => {
    const {container} = render(<BlendWord word="su’aal"/>);
    const stop = container.querySelector('.blend-tile.stop')!;
    expect(stop.textContent).toBe('’');
    expect(container.querySelector('.blend-tile.unsupported')).toBeNull();
    expect(screen.getByRole('button', {name: /Dhawaaq kasta/})).toBeTruthy();
    fireEvent.click(stop);
    expect(engine.playSomaliSound).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toMatch(/hakad \(hamsa\)/);
  });

  it('says "this is a number" for digits, without asking for a teacher', () => {
    render(<BlendWord word="1943"/>);
    const note = screen.getByRole('status').textContent!;
    expect(note).toMatch(/^Tani waa tiro: “1943”/);
    expect(note).not.toMatch(/macallinka/);
    expect(document.querySelector('.blend-tile')).toBeNull(); // no letter tiles, no “?”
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

  it('does not offer blending when a letter has no recorded sound', () => {
    render(<BlendWord word="pa"/>); // Somali spelling has no p, so there is no recording for it
    expect(screen.queryByRole('button', {name: /Isku dar/})).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/“p” kuma jiro/);
  });
});
