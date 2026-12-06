import {useEffect, useMemo, useRef, useState} from 'react';
import {AudioLines, Gauge, Rabbit, Sparkles, Square, Turtle, Volume2} from 'lucide-react';
import {audioByPath, isApproved, stopAudio} from './audio';
import {playClip, wordPath} from './blend';
import {isNumberWord, parseSomaliWord, soundChunks, unsupportedMessage} from './phonics/parser';
import {isRecordedSound, soundFile} from './phonics/inventory';
import {checkReadable, playSomaliSound, preloadWord, readSomaliWord, readSounds, SOUND_OUT_PACES, type ReadMode, type ReadResult, type SoundOutPace} from './phonics/engine';

/** Which controls to show. 1 sounds · 2 combinations · 3 sounding out · 4 blending. Omit for everything. */
export type ReadingLevel = 1 | 2 | 3 | 4;

const PACE_KEY = 'baro-soundout-pace';
const PACES: SoundOutPace[] = ['slow', 'medium', 'fast'];
const PACE_LABEL: Record<SoundOutPace, string> = {slow: 'gaabis', medium: 'caadi', fast: 'dhakhso'};
function loadPace(): SoundOutPace {
  try { const p = localStorage.getItem(PACE_KEY) as SoundOutPace | null; return p && PACES.includes(p) ? p : 'medium'; } catch { return 'medium'; }
}

/**
 * Jolly-Phonics-style reading for ANY Somali word (no word list): one tile per sound (a dot for one
 * letter, a bar for kh/sh/dh and long vowels), tap a tile to hear its sound, "Dhawaaq kasta" to sound
 * the word out with a pause between sounds, "Isku dar" to run the same recorded sounds together, and
 * "Erayga" for the real recording of the word when there is one. The word keeps the capitals it was
 * written with. The glottal stop (’ in su’aal) has its own tile: it has no sound of its own, the voice
 * stops there. A character with no recorded sound is shown with a “?” and the word is not read; a
 * number (1943, 12-kii) gets a short "this is a number" note instead.
 */
const STOP_HINT = 'Calaamaddan ’ waa hakad (hamsa): codku halkan wuu istaagaa, kadibna dhawaaqa xiga ayaa si cusub u bilaabma. Riix “Isku dar” si aad u maqasho.';
export default function BlendWord({word, compact = false, level}: {word: string; compact?: boolean; level?: ReadingLevel}) {
  const parsed = useMemo(() => parseSomaliWord(word), [word]);
  const readable = useMemo(() => checkReadable(parsed), [parsed]);
  const chunks = useMemo(() => soundChunks(parsed.sounds.map(s => s.sound)), [parsed]);
  const soundsOk = readable.status === 'played';
  const recordedWord = wordPath(parsed.text.trim());
  const wordOk = soundsOk && isApproved(audioByPath(recordedWord));
  const show = {
    soundOut: level === undefined || level >= 3,
    blend: level === undefined || level >= 4,
    chunks: level === 2 && chunks.length > 1,
    word: level === undefined || level >= 4,
  };
  const [lit, setLit] = useState<number[]>([]);
  const [playing, setPlaying] = useState<ReadMode | 'chunk' | null>(null);
  const [message, setMessage] = useState('');
  const [pace, setPace] = useState<SoundOutPace>(loadPace);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sweep = useRef<{last: number; done: boolean} | null>(null);
  const mounted = useRef(true);
  const run = useRef(0); // only the latest reading may update the screen

  useEffect(() => { preloadWord(parsed); }, [parsed]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setLit([]); setMessage(''); setPlaying(null); }, [word]);

  const begin = () => { const id = ++run.current; setMessage(''); return id; };
  const finish = (id: number, r: ReadResult) => {
    if (!mounted.current || id !== run.current) return;
    setPlaying(null);
    setLit([]);
    if (r.status !== 'played' && r.status !== 'stopped') setMessage(r.message);
  };
  const highlight = (id: number, map: (i: number) => number = i => i) => (i: number | null) => {
    if (mounted.current && id === run.current) setLit(i === null ? [] : [map(i)]);
  };

  const read = (mode: ReadMode) => {
    const id = begin();
    setPlaying(mode);
    void readSomaliWord(parsed, mode, {gap: mode === 'sound-out' ? SOUND_OUT_PACES[pace] : undefined, onHighlight: highlight(id)}).then(r => finish(id, r));
  };

  const readChunk = (chunk: number[]) => {
    const id = begin();
    setPlaying('chunk');
    void readSounds(chunk.map(i => parsed.sounds[i].sound), 'blend', {onHighlight: highlight(id, i => chunk[i])}).then(r => finish(id, r));
  };

  const tapTile = (i: number) => {
    const sound = parsed.sounds[i].sound;
    if (!isRecordedSound(sound)) { // the glottal stop: nothing to play, explain it instead
      stopAudio();
      const id = begin();
      setPlaying(null);
      setLit([i]);
      setMessage(STOP_HINT);
      window.setTimeout(() => { if (mounted.current && id === run.current) setLit([]); }, 600);
      return;
    }
    const id = begin();
    setPlaying(null);
    setLit([i]);
    void playSomaliSound(sound).then(r => finish(id, r));
  };

  const sayWord = () => {
    stopAudio();
    const id = begin();
    setPlaying(null);
    setLit(parsed.sounds.map((_, i) => i));
    void playClip(recordedWord).then(r => finish(id, {...readable, status: r === 'played' || r === 'stopped' ? r : 'playback-error', message: 'Codka ma shaqayn. Mar kale isku day.'}));
  };

  const cyclePace = () => setPace(p => {
    const next = PACES[(PACES.indexOf(p) + 1) % PACES.length];
    try { localStorage.setItem(PACE_KEY, next); } catch { /* storage may be unavailable */ }
    return next;
  });

  // Slide a finger (or mouse) along the arrow: each tile's sound plays as you pass it, and at the end
  // the whole word plays (its recording if there is one, otherwise the sounds blended).
  const sayWhole = () => { if (wordOk) sayWord(); else read('blend'); };
  const follow = (x: number) => {
    const s = sweep.current;
    if (!s) return;
    const rects = tileRefs.current.slice(0, parsed.sounds.length).map(el => el?.getBoundingClientRect());
    const last = rects[rects.length - 1];
    if (last && x >= last.right - 12) {
      if (!s.done) { s.done = true; s.last = parsed.sounds.length - 1; sayWhole(); }
      return;
    }
    let idx = -1;
    rects.forEach((r, i) => { if (r && x >= r.left) idx = i; });
    if (idx > s.last) {
      s.last = idx;
      setLit([idx]);
      const at = idx;
      const sound = parsed.sounds[at].sound;
      // Not stopped by the next one, so the sounds run together as the finger moves.
      // The glottal stop has no sound: its tile just lights up as the finger passes.
      if (isRecordedSound(sound)) void playClip(soundFile(sound)).then(() => { if (mounted.current) setLit(cur => (cur.length === 1 && cur[0] === at ? [] : cur)); });
    }
  };

  const tileFor = (soundIndex: number) => parsed.sounds[soundIndex];
  if (isNumberWord(parsed)) { // a number (1943, 12-kii): no letter tiles, just a friendly note
    return <div className={`blend${compact ? ' compact' : ''}`}>
      <p className="blend-number" lang="so">{parsed.text}</p>
      <p className="audio-message blend-number-note" role="status">{readable.message}</p>
    </div>;
  }
  return <div className={`blend${compact ? ' compact' : ''}`}>
    <div className="blend-stage">
      <div className="blend-word" role="group" aria-label={`${parsed.text}: ${parsed.segments.filter(s => s.kind !== 'break').map(s => s.text).join(' + ')}`}>
        {parsed.segments.map((seg, k) => {
          if (seg.kind === 'break') return <span key={k} className="blend-break" aria-hidden="true"/>;
          if (seg.kind === 'unsupported') return <span key={k} className="blend-tile unsupported" role="img" aria-label={`Lama dhawaaqi karo: ${seg.text}`} title={unsupportedMessage(seg)}>
            <span className="blend-letters">{seg.text}</span><span className="blend-mark" aria-hidden="true">?</span>
          </span>;
          const i = seg.index;
          const stop = !isRecordedSound(seg.sound);
          return <button key={k} ref={el => { tileRefs.current[i] = el; }}
            className={`blend-tile${stop ? ' stop' : seg.sound.length > 1 ? ' multi' : ''}${lit.includes(i) ? ' on' : ''}`}
            onClick={() => tapTile(i)} aria-label={stop ? 'Hakad (hamsa): codku wuu istaagaa' : `Dhawaaqa ${tileFor(i).sound}`} title={stop ? 'Hakad (hamsa)' : undefined} aria-pressed={lit.includes(i)}>
            <span className="blend-letters">{seg.text}</span><span className="blend-mark" aria-hidden="true"/>
          </button>;
        })}
      </div>
      {soundsOk && show.blend && <div className="blend-track" aria-hidden="true" data-testid="blend-track"
        onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); stopAudio(); begin(); setPlaying(null); sweep.current = {last: -1, done: false}; follow(e.clientX); }}
        onPointerMove={e => follow(e.clientX)}
        onPointerUp={() => {
          // Lifting the finger after reaching the last sound also says the whole word.
          const s = sweep.current;
          sweep.current = null;
          if (s && !s.done && s.last === parsed.sounds.length - 1) window.setTimeout(() => { if (mounted.current) sayWhole(); }, 250);
        }}
        onPointerCancel={() => { sweep.current = null; }}>
        <span className="blend-line"/><span className="blend-head"/>
      </div>}
    </div>
    {show.chunks && soundsOk && <div className="blend-chunks" role="group" aria-label="Isku-darka yaryar">
      {chunks.map((c, k) => {
        const text = c.map(i => tileFor(i).text).join('');
        return <button key={k} type="button" className={`blend-chunk${c.some(i => lit.includes(i)) && playing === 'chunk' ? ' on' : ''}`} onClick={() => readChunk(c)} aria-label={`Isku dar ${text}`}>{text}</button>;
      })}
    </div>}
    {!soundsOk && readable.status === 'unsupported' && <p className="audio-message blend-unsupported" role="status">
      {readable.message} Erayga lama dhawaaqi karo — macallinka weydii.
    </p>}
    {!soundsOk && readable.status !== 'unsupported' && <p className="audio-message" role="status">{readable.message}</p>}
    {soundsOk && !compact && level === undefined && <p className="blend-hint">Taabo dhawaaq kasta, ama farta ku mari fallaarta si aad isugu darto.</p>}
    {soundsOk && (show.soundOut || show.blend || show.word) && <div className="blend-actions">
      {show.soundOut && <button className="audio-button" onClick={() => read('sound-out')} aria-pressed={playing === 'sound-out'}><AudioLines size={17}/> Dhawaaq kasta</button>}
      {show.blend && <button className="primary blend-go" onClick={() => read('blend')} aria-pressed={playing === 'blend'}><Sparkles size={17}/> Isku dar</button>}
      {show.word && wordOk && <button className="audio-button" onClick={sayWord}><Volume2 size={17}/> Erayga</button>}
      {show.soundOut && <button className="audio-button blend-pace" onClick={cyclePace} aria-label={`Xawaaraha: ${PACE_LABEL[pace]}`} title="Inta u dhaxaysa dhawaaqyada">{pace === 'slow' ? <Turtle size={16}/> : pace === 'fast' ? <Rabbit size={16}/> : <Gauge size={15}/>} {PACE_LABEL[pace]}</button>}
      {playing && <button className="audio-button" onClick={() => stopAudio()}><Square size={14}/> Jooji</button>}
    </div>}
    {message && <p className="audio-message" role="status">{message}</p>}
  </div>;
}
