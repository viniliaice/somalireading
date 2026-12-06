/**
 * The lesson shell’s audio: one way to play a recording and one failure message.
 * Activities call `useStepAudio()` (or place `<StepAudio>`) instead of playing files themselves,
 * so every button behaves the same and a sound that cannot play always says why.
 * Only approved recordings ever play; nothing is synthesised.
 */
import { useCallback, useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { audioById, playVerifiedAudio, stopAudio } from '../../audio';
import { playClip } from '../../blend';
import { resolveAudio } from '../audio';

export const AUDIO_MESSAGES = {
  unapproved: 'Cod la ansixiyey weli lama hayo — duubis iyo dib-u-eegis macallin ayaa la sugayaa.',
  error: 'Codka ma shaqayn. Mar kale isku day.',
} as const;

export function useStepAudio(resetKey?: string) {
  const [message, setMessage] = useState('');
  useEffect(() => { setMessage(''); }, [resetKey]);
  const play = useCallback((key: string) => {
    stopAudio();
    const entry = resolveAudio(key);
    // Phonics sounds and words go through the blend engine (same as the sound-out tiles);
    // everything else (school words, passages) through the verified <audio> player.
    const result = entry && audioById(key) ? playClip(entry.path) : playVerifiedAudio(entry);
    void result.then(r => {
      if (r === 'played' || r === 'stopped') setMessage('');
      else setMessage(r === 'playback-error' ? AUDIO_MESSAGES.error : AUDIO_MESSAGES.unapproved);
    });
  }, []);
  return { play, message };
}

export function AudioMessage({ message }: { message: string }) {
  return message ? <span className="sc-audio-msg ln-audio-msg" aria-live="polite">{message}</span> : null;
}

/** The audio button: an icon and words, never an icon alone. */
export function StepAudio({ audioKey, label = 'Dhagayso erayga', small = false }: { audioKey: string; label?: string; small?: boolean }) {
  const { play, message } = useStepAudio(audioKey);
  return (
    <span className="ln-audio">
      <button type="button" className={`sc-hear ${small ? 'ln-hear-small' : ''}`} onClick={() => play(audioKey)} aria-label={label}>
        <Volume2 size={small ? 18 : 22} aria-hidden="true" /> <span>{label}</span>
      </button>
      <AudioMessage message={message} />
    </span>
  );
}
