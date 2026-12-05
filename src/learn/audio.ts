/** One lookup over both audio manifests: phonics (sounds, key words) first, then the school manifest. */
import { audioById, type AudioEntry } from '../audio';
import { schoolAudioById } from '../curriculum/audio';

export const resolveAudio = (key: string): AudioEntry | undefined => audioById(key) ?? schoolAudioById(key);
