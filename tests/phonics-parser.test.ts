import {describe, it, expect} from 'vitest';
import {isNumberWord, numbersIn, parseSomaliWord, soundsOf, soundChunks, unsupportedSummary, wordStarts} from '../src/phonics/parser';
import {SOMALI_SOUNDS, LONG_VOWELS} from '../src/phonics/inventory';
import {stages} from '../src/curriculum/index';
import {letters, pairs} from '../src/curriculum';
import {BOOK_GLOSSARY} from '../src/books/glossary';

const parts = (w: string) => soundsOf(w).join(' | ');

describe('Somali word parser', () => {
  it.each([
    ['khudaar', 'kh | u | d | aa | r'],
    ['shukumaan', 'sh | u | k | u | m | aa | n'],
    ['dhar', 'dh | a | r'],
    ['caano', 'c | aa | n | o'],
    ['doon', 'd | oo | n'],
    ['hooyo', 'h | oo | y | o'],
    ['yaxaas', 'y | a | x | aa | s'],
    ['tufaax', 't | u | f | aa | x'],
    ['libaax', 'l | i | b | aa | x'],
    ['moos', 'm | oo | s'],
    ['rooti', 'r | oo | t | i'],
    ['bisad', 'b | i | s | a | d'],
    ['eray', 'e | r | a | y'],
    ['ilig', 'i | l | i | g'],
    ['ubax', 'u | b | a | x'],
  ])('%s → %s', (word, expected) => {
    const p = parseSomaliWord(word);
    expect(parts(word)).toBe(expected);
    expect(p.unsupported).toEqual([]);
    expect(p.readable).toBe(true);
    // Nothing is lost: the segments spell the word exactly.
    expect(p.segments.map(s => s.text).join('')).toBe(word);
  });

  it('reads each of the five long vowels as ONE sound, never two short vowels', () => {
    for (const v of LONG_VOWELS) {
      expect(soundsOf(v)).toEqual([v]);
      expect(soundsOf(`b${v}r`)).toEqual(['b', v, 'r']);
    }
    expect(soundsOf('dhiig')).toEqual(['dh', 'ii', 'g']);
    expect(soundsOf('buur')).toEqual(['b', 'uu', 'r']);
  });

  it('reads kh, sh and dh as one sound each', () => {
    expect(soundsOf('khasab')).toEqual(['kh', 'a', 's', 'a', 'b']);
    expect(soundsOf('shan')).toEqual(['sh', 'a', 'n']);
    expect(soundsOf('dhagax')).toEqual(['dh', 'a', 'g', 'a', 'x']);
  });

  it('is case-insensitive but keeps the text as written', () => {
    const p = parseSomaliWord('Caano');
    expect(p.sounds.map(s => s.text)).toEqual(['C', 'aa', 'n', 'o']);
    expect(p.sounds.map(s => s.sound)).toEqual(['c', 'aa', 'n', 'o']);
    expect(parseSomaliWord('SHUKUMAAN').sounds.map(s => s.text)).toEqual(['SH', 'U', 'K', 'U', 'M', 'AA', 'N']);
    expect(parseSomaliWord('Khudaar').sounds[0]).toMatchObject({text: 'Kh', sound: 'kh'});
    expect(parseSomaliWord('hOoyo').sounds[1]).toMatchObject({text: 'Oo', sound: 'oo'});
  });

  it('never merges repeated consonants into one sound', () => {
    expect(soundsOf('haddii')).toEqual(['h', 'a', 'd', 'd', 'ii']);
    expect(soundsOf('ummadda')).toEqual(['u', 'm', 'm', 'a', 'd', 'd', 'a']);
    expect(soundsOf('ammaan')).toEqual(['a', 'm', 'm', 'aa', 'n']);
    expect(soundsOf('dhh')).toEqual(['dh', 'h']);
    expect(soundsOf('sss')).toEqual(['s', 's', 's']);
  });

  it('matches the longest spelling first, left to right', () => {
    expect(soundsOf('aaa')).toEqual(['aa', 'a']);
    expect(soundsOf('shh')).toEqual(['sh', 'h']);
    expect(soundsOf('kha')).toEqual(['kh', 'a']);
  });

  it('reads the glottal stop (’ or \') after a letter as its own step, never skipping it', () => {
    const glottal = parseSomaliWord('su’aal');
    expect(glottal.readable).toBe(true);
    expect(glottal.unsupported).toEqual([]);
    expect(glottal.sounds.map(s => s.sound)).toEqual(['s', 'u', '’', 'aa', 'l']);
    expect(glottal.sounds[2]).toMatchObject({text: '’', index: 2});
    expect(glottal.segments.map(s => s.text).join('')).toBe('su’aal');
    expect(soundsOf("go'aan")).toEqual(['g', 'o', '’', 'aa', 'n']);
    expect(soundsOf('da’')).toEqual(['d', 'a', '’']);          // word-final stop
    expect(soundsOf('Su’aalaha')).toEqual(['s', 'u', '’', 'aa', 'l', 'a', 'h', 'a']);
    // An apostrophe that does not follow a letter is a quote mark, not a sound.
    const quoted = parseSomaliWord("'haa");
    expect(quoted.sounds.map(s => s.sound)).toEqual(['h', 'aa']);
    expect(quoted.segments[0]).toMatchObject({kind: 'break'});
    // A stop on its own is not a word to read.
    expect(parseSomaliWord('’').readable).toBe(false);
    // The stop is a consonant-like step in practice chunks: su | ’aal.
    expect(soundChunks(soundsOf('su’aal'))).toEqual([[0, 1], [2, 3, 4]]);
  });

  it('reports unsupported characters instead of skipping them or guessing a sound', () => {
    for (const [w, ch] of [['pasta', 'p'], ['vino', 'v'], ['zebra', 'z'], ['café', 'é'], ['abc1', '1'], ['ba😀', '😀']] as const) {
      const p = parseSomaliWord(w);
      expect(p.readable, w).toBe(false);
      expect(p.unsupported.map(u => u.text), w).toEqual([ch]);
    }
    expect(parseSomaliWord('').readable).toBe(false);
  });

  it('explains a number with one short note, not one message per digit', () => {
    const year = parseSomaliWord('1943');
    expect(isNumberWord(year)).toBe(true);
    expect(numbersIn(year)).toEqual(['1943']);
    expect(unsupportedSummary(year)).toMatch(/^Tani waa tiro: “1943”\./);
    expect(unsupportedSummary(year).match(/Tani waa tiro/g)).toHaveLength(1);
    expect(numbersIn(parseSomaliWord('12-kii'))).toEqual(['12']);
    expect(isNumberWord(parseSomaliWord('12-kii'))).toBe(true);
    expect(isNumberWord(parseSomaliWord('Prince'))).toBe(false);
  });

  it('treats spaces and punctuation as word breaks, not sounds or errors', () => {
    const p = parseSomaliWord('Iska warran?');
    expect(p.readable).toBe(true);
    expect(p.sounds.map(s => s.sound)).toEqual(['i', 's', 'k', 'a', 'w', 'a', 'r', 'r', 'a', 'n']);
    expect(wordStarts(p)).toEqual([4]);
    expect(p.segments.filter(s => s.kind === 'break').map(s => s.text)).toEqual([' ', '?']);
  });

  it('groups sounds into small combinations for practice', () => {
    const chunk = (w: string) => soundChunks(soundsOf(w)).map(c => c.map(i => soundsOf(w)[i]).join(''));
    expect(chunk('caano')).toEqual(['caa', 'no']);
    expect(chunk('bisad')).toEqual(['bi', 'sad']);
    expect(chunk('shukumaan')).toEqual(['shu', 'ku', 'maan']);
  });

  it('only ever produces sounds from the 31 recordings', () => {
    const all = new Set<string>(SOMALI_SOUNDS);
    expect(all.size).toBe(31);
    for (const w of ['khudaar', 'Shukumaan', 'dhiig', 'caano']) for (const s of soundsOf(w)) expect(all.has(s)).toBe(true);
  });

  it('reads every word in the existing lessons, key words and books, except words with a glottal stop', () => {
    const words = new Set<string>();
    for (const s of stages) for (const m of s.modules) for (const l of m.lessons) for (const v of l.vocab) words.add(v.so);
    letters.forEach(l => words.add(l.word));
    pairs.forEach(p => { words.add(p.short); words.add(p.long); });
    Object.keys(BOOK_GLOSSARY).forEach(w => words.add(w));
    expect(words.size).toBeGreaterThan(500);
    const unreadable = [...words].filter(w => !parseSomaliWord(w).readable);
    for (const w of unreadable) {
      expect(parseSomaliWord(w).unsupported.every(u => u.reason === 'glottal-stop'), w).toBe(true);
    }
    expect(unreadable.length).toBeLessThan(15);
  });
});
