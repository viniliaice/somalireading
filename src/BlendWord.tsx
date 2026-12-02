import {useEffect, useMemo, useRef, useState} from 'react';
import {AudioLines, Sparkles, Square, Volume2} from 'lucide-react';
import {tokenize} from './curriculum';
import {stopAudio} from './audio';
import {blendAvailability, playBlend, playClip, preloadBlend, soundPath, wordPath, type BlendMode, type BlendResult} from './blend';

const messages: Partial<Record<BlendResult, string>> = {
  'unapproved': 'Codadka erayga weli lama ansixin.',
  'playback-error': 'Codka ma shaqayn. Mar kale isku day.'
};

/**
 * Jolly-Phonics-style blending for one word: sound buttons under each tile (a dot for one
 * letter, a bar for digraphs and long vowels), an arrow to slide a finger along, and buttons to
 * hear each sound slowly or to blend the sounds into the whole word.
 */
export default function BlendWord({word, compact = false}: {word: string; compact?: boolean}) {
  const tiles = useMemo(() => tokenize(word), [word]);
  const {soundsOk, wordOk} = blendAvailability(tiles, word);
  const [lit, setLit] = useState<number[]>([]);
  const [playing, setPlaying] = useState<BlendMode | null>(null);
  const [message, setMessage] = useState('');
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sweep = useRef<{last: number; done: boolean} | null>(null);
  const mounted = useRef(true);

  useEffect(() => { preloadBlend(tiles, word); }, [tiles, word]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setLit([]); setMessage(''); setPlaying(null); }, [word]);

  const report = (r: BlendResult) => { if (mounted.current) setMessage(messages[r] || ''); };

  const run = (mode: BlendMode) => {
    setMessage('');
    setPlaying(mode);
    void playBlend(tiles, wordOk ? word : undefined, mode, i => { if (mounted.current) setLit(i); }).then(r => {
      if (!mounted.current) return;
      setPlaying(null);
      setLit([]);
      report(r);
    });
  };

  const flash = (indices: number[], path: string) => {
    setLit(indices);
    void playClip(path).then(r => {
      if (!mounted.current) return;
      setLit(cur => (cur.join() === indices.join() ? [] : cur));
      report(r);
    });
  };

  const tapTile = (i: number) => { stopAudio(); setPlaying(null); setMessage(''); flash([i], soundPath(tiles[i])); };
  const sayWord = () => { stopAudio(); setPlaying(null); setMessage(''); flash(tiles.map((_, i) => i), wordPath(word)); };

  // Slide a finger (or mouse) along the arrow: each tile's sound plays as you pass it and the
  // whole word plays when you reach the end, like running a finger under the word.
  const follow = (x: number) => {
    const s = sweep.current;
    if (!s) return;
    const rects = tileRefs.current.map(el => el?.getBoundingClientRect());
    const last = rects[rects.length - 1];
    if (last && x >= last.right - 12) {
      if (!s.done) { s.done = true; s.last = tiles.length - 1; if (wordOk) flash(tiles.map((_, i) => i), wordPath(word)); }
      return;
    }
    let idx = -1;
    rects.forEach((r, i) => { if (r && x >= r.left) idx = i; });
    if (idx > s.last) { s.last = idx; flash([idx], soundPath(tiles[idx])); }
  };

  return <div className={`blend${compact ? ' compact' : ''}`}>
    <div className="blend-stage">
      <div className="blend-word" role="group" aria-label={`${word}: ${tiles.join(' + ')}`}>
        {tiles.map((t, i) => <button key={`${word}-${i}`} ref={el => { tileRefs.current[i] = el; }}
          className={`blend-tile${t.length > 1 ? ' multi' : ''}${lit.includes(i) ? ' on' : ''}`}
          onClick={() => tapTile(i)} disabled={!soundsOk} aria-label={`Dhawaaqa ${t}`}>
          <span className="blend-letters">{t}</span><span className="blend-mark" aria-hidden="true"/>
        </button>)}
      </div>
      {soundsOk && <div className="blend-track" aria-hidden="true" data-testid="blend-track"
        onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); stopAudio(); setPlaying(null); setMessage(''); sweep.current = {last: -1, done: false}; follow(e.clientX); }}
        onPointerMove={e => follow(e.clientX)}
        onPointerUp={() => {
          // Lifting the finger after reaching the last sound also says the whole word.
          const s = sweep.current;
          sweep.current = null;
          if (s && !s.done && s.last === tiles.length - 1 && wordOk) {
            const all = tiles.map((_, i) => i);
            window.setTimeout(() => { if (mounted.current) flash(all, wordPath(word)); }, 250);
          }
        }}
        onPointerCancel={() => { sweep.current = null; }}>
        <span className="blend-line"/><span className="blend-head"/>
      </div>}
    </div>
    {soundsOk && !compact && <p className="blend-hint">Taabo dhawaaq kasta, ama farta ku mari fallaarta si aad isugu darto.</p>}
    {soundsOk ? <div className="blend-actions">
      <button className="audio-button" onClick={() => run('sounds')} disabled={!!playing}><AudioLines size={17}/> Dhawaaq kasta</button>
      <button className="primary blend-go" onClick={() => run('blend')} disabled={!!playing}><Sparkles size={17}/> Isku dar</button>
      {wordOk && <button className="audio-button" onClick={sayWord} disabled={!!playing}><Volume2 size={17}/> Erayga</button>}
      {playing && <button className="audio-button" onClick={() => stopAudio()}><Square size={14}/> Jooji</button>}
    </div> : <p className="audio-message" role="status">{messages.unapproved}</p>}
    {message && <p className="audio-message" role="status">{message}</p>}
  </div>;
}
