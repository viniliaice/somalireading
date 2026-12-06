import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { audioById, isApproved } from '../src/audio';
import { schoolAudioById } from '../src/curriculum/audio';
import { bookAudioById } from '../src/books/audio';
import { ttsWordIds, ttsWordsRecording } from '../src/recordings/tts-words';

const lookup = (id: string) => audioById(id) ?? schoolAudioById(id) ?? bookAudioById(id);

describe('word clips cut from the AI-voice file', () => {
  it('covers every audio id in the 356-item recording script', () => {
    expect(ttsWordIds.size).toBe(411);
  });

  it('every id exists in a manifest and has its mp3 at the manifest path', () => {
    for (const id of ttsWordIds) {
      const a = lookup(id);
      expect(a, id).toBeDefined();
      const file = join('public', a!.path);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeGreaterThan(1000);
    }
  });

  it('is labelled as a synthetic voice, never as the owner', () => {
    expect(ttsWordsRecording.speaker).toMatch(/synthetic|AI voice/i);
    expect(ttsWordsRecording.speaker).not.toMatch(/owner \(GitHub/);
    for (const id of ttsWordIds) expect(lookup(id)!.speaker, id).toBe(ttsWordsRecording.speaker);
  });

  it('stays locked (not playable) until the owner approves it', () => {
    if (ttsWordsRecording.status === 'APPROVED') {
      expect(ttsWordsRecording.reviewer && ttsWordsRecording.reviewedAt && ttsWordsRecording.reviewEvidence).toBeTruthy();
      return;
    }
    for (const id of ttsWordIds) expect(isApproved(lookup(id)), id).toBe(false);
  });
});
