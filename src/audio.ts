import {letters, pairs} from './curriculum';
import {ttsWordAudit} from './recordings/tts-words';

export type RecordingStatus = 'NOT_RECORDED' | 'RECORDED' | 'AWAITING_REVIEW' | 'APPROVED' | 'REJECTED';
export type AudioEntry = {
 id:string; contentId:string; text:string; path:string; kind:'sound'|'word'|'letter-name'|'phrase'|'dialogue'|'paragraph';
 status:RecordingStatus; reviewStatus:RecordingStatus; pronunciationStatus:RecordingStatus;
 speaker:string; dialect:string; license:string; consent:string; recordedAt:string; reviewer:string; reviewedAt:string; reviewEvidence:string;
};
// Changes to this audit map must be backed by actual recordings, consent and review evidence.
// A file's mere presence is never an approval.
//
// Stage 1 phonics recordings (65 files) were supplied on 2026-12-02 as phone recordings
// (audio-masters/*.m4a) and processed into public/audio/{sounds,words}/*.mp3 by
// scripts/process-phonics-audio.py (keeps only the spoken part, 80 Hz high-pass
// against mic pops, click-free fades, peak level). Sound clips are also chained by src/blend.ts
// to sound out and blend words, so they are trimmed tightly.
// Letter names reuse the sound recordings (project decision), so name:* entries point at the
// sound file and inherit its audit record.
// Approved on 2026-12-02 by the speaker (project owner). If a recording is re-recorded or
// rejected later, give it its own audit record instead of sharing phonicsRecording.
export const phonicsRecording:Partial<AudioEntry> = {
 status:'APPROVED', reviewStatus:'APPROVED', pronunciationStatus:'APPROVED',
 speaker:'Project owner (GitHub: viniliaice)',
 dialect:'Somaliland Somali (Hargeisa)',
 license:'All rights reserved — Baro Af-Soomaali',
 consent:'Speaker is the project owner and consented to use on 2026-12-02',
 recordedAt:'2026-12-02',
 reviewer:'Project owner (GitHub: viniliaice) — self-review by the speaker',
 reviewedAt:'2026-12-02',
 reviewEvidence:'Speaker listened to all 65 recordings and approved the pronunciation on 2026-12-02 (confirmed in the Arena session). The processed MP3s only remove silence, stray clicks and mic pops around the speech and adjust fades and level (scripts/process-phonics-audio.py); the speech itself is unchanged. An independent second reviewer is still recommended.'
};
// Short "a" replaced on 2026-12-05. The owner's A.m4a held no voiced vowel (breath and clicks only),
// so the owner supplied an ElevenLabs recording and chose the 4th lone "a" in it
// (SOURCE_OVERRIDES in scripts/process-phonics-audio.py). It is a synthetic voice, not the owner,
// and it is about 7 semitones higher than the other recordings, so blended words change voice at
// the "a". The owner accepted that for now. A Somali teacher's listen is still recommended.
// The old file is kept in audio-candidates/replaced/.
export const shortARecording:Partial<AudioEntry> = {
 status:'APPROVED', reviewStatus:'APPROVED', pronunciationStatus:'APPROVED',
 speaker:'ElevenLabs synthetic voice "Salma" (AI voice, not a human recording), supplied by the project owner',
 dialect:'Not verified (synthetic voice); vowel measured as an open Somali short a',
 license:'ElevenLabs output supplied by the project owner; use under the owner’s ElevenLabs plan terms',
 consent:'No human speaker; the project owner chose this AI voice for short "a" on 2026-12-05',
 recordedAt:'2026-12-05',
 reviewer:'Project owner (GitHub: viniliaice)',
 reviewedAt:'2026-12-05',
 reviewEvidence:'In the Arena session the owner was told the old a.mp3 had no vowel, listened to the new candidate and old/new comparisons, was told the voice is higher than the other recordings, and chose "Use it now" on 2026-12-05. Processing only trims, high-passes, fades and sets the level (scripts/process-phonics-audio.py). A Somali teacher review is still recommended.'
};
// Anas (ElevenLabs AI voice) replaced most of the owner's sounds on 2026-12-07. The owner listened to
// all 107 Anas clips on review/letters.html, reported 7 problems (c "Ca" sounds like "qaa", dh sounds
// like English "tha" in Dha/dhaqan/dhul, and the glottal-stop words la'aan and ma'ahan), and asked for
// every other Anas recording to be used. So c and dh stay the owner's; Anas has no lone short e/i/o/u,
// so those stay the owner's too. The owner was told the Anas long vowels are only slightly longer than
// the short vowels and chose to use them anyway. The cut points are SOURCE_OVERRIDES in
// scripts/process-phonics-audio.py; the replaced files are in audio-candidates/replaced/.
export const ANAS_SOUNDS=['b','d','f','g','h','j','k','kh','l','m','n','r','s','sh','t','w','x','y','q','aa','ee','ii','oo','uu'];
export const ANAS_WORDS=['hooyo','yaxaas','qalin','eray','orod'];
export const anasRecording:Partial<AudioEntry> = {
 status:'APPROVED', reviewStatus:'APPROVED', pronunciationStatus:'APPROVED',
 speaker:'ElevenLabs synthetic voice "Anas" (AI voice, not a human recording), supplied by the project owner',
 dialect:'Not verified (synthetic voice); chosen by the owner, a Somaliland Somali speaker',
 license:'ElevenLabs output supplied by the project owner; use under the owner’s ElevenLabs plan terms',
 consent:'No human speaker; the project owner chose this AI voice on 2026-12-07',
 recordedAt:'2026-12-05',
 reviewer:'Project owner (GitHub: viniliaice)',
 reviewedAt:'2026-12-07',
 reviewEvidence:'In the Arena session the owner listened to all 107 Anas clips on review/letters.html, marked 7 problems (Ca, cunto, Dha, dhaqan, dhul, la\'aan, ma\'ahan) and wrote "All other clips are OK. make all the recording anas except those ones i have a problem with" on 2026-12-07. Told that the Anas long vowels are only slightly longer than the short vowels, the owner chose "Use Anas anyway". Processing only trims, high-passes, fades and sets the level (scripts/process-phonics-audio.py). A Somali teacher review is still recommended.'
};
const recordedSounds=[...letters.map(l=>l.grapheme),'aa','ee','ii','oo','uu'];
const recordedWords=Array.from(new Set([...letters.map(l=>l.word),...pairs.flatMap(p=>[p.short,p.long])]));
const soundRecording=(g:string)=>g==='a'?shortARecording:ANAS_SOUNDS.includes(g)?anasRecording:phonicsRecording;
const wordRecording=(w:string)=>ANAS_WORDS.includes(w)?anasRecording:phonicsRecording;
export const recordingAudit:Record<string,Partial<AudioEntry>> = Object.fromEntries([
 ...recordedSounds.map(g=>[`sound:${g}`,soundRecording(g)]),
 ...letters.flatMap(l=>['upper','lower'].map(form=>[`name:${l.grapheme}:${form}`,soundRecording(l.grapheme)])),
 ...recordedWords.map(w=>[`word:${w}`,wordRecording(w)])
]);
const entry=(id:string,contentId:string,text:string,path:string,kind:AudioEntry['kind']):AudioEntry=>({
 id,contentId,text,path,kind,status:'NOT_RECORDED',reviewStatus:'NOT_RECORDED',pronunciationStatus:'NOT_RECORDED',speaker:'',dialect:'',license:'',consent:'',recordedAt:'',reviewer:'',reviewedAt:'',reviewEvidence:'',...(recordingAudit[id]??ttsWordAudit(id))
});
const longVowels=['aa','ee','ii','oo','uu'];
const comparisonWords=Array.from(new Set(pairs.flatMap(p=>[p.short,p.long])));
export const audioManifest:AudioEntry[]=[
 ...letters.map(l=>entry(`sound:${l.grapheme}`,l.grapheme,l.grapheme,l.soundAudio,'sound')),
 ...longVowels.map(v=>entry(`sound:${v}`,v,v,`/audio/sounds/${v}.mp3`,'sound')),
 ...letters.flatMap(l=>['upper','lower'].map(form=>entry(`name:${l.grapheme}:${form}`,l.grapheme,form==='upper'?l.upper:l.lower,l.soundAudio,'letter-name'))),
 ...letters.map(l=>entry(`word:${l.word}`,l.word,l.word,l.wordAudio,'word')),
 ...comparisonWords.filter(w=>!letters.some(l=>l.word===w)).map(w=>entry(`word:${w}`,w,w,`/audio/words/${w}.mp3`,'word')),
 // Whole-word clip for sounding out "haddii" (Stage 1), cut from the AI-voice word file; locked until reviewed.
 entry('word:haddii','haddii','haddii','/audio/words/haddii.mp3','word')
];
export const audioById=(id:string)=>audioManifest.find(a=>a.id===id);
export const audioByPath=(path:string)=>audioManifest.find(a=>a.path===path);
export function isApproved(a:AudioEntry|undefined):a is AudioEntry {
 return !!a && a.status==='APPROVED' && a.reviewStatus==='APPROVED' && a.pronunciationStatus==='APPROVED' && !!(a.speaker && a.dialect && a.license && a.consent && a.recordedAt && a.reviewer && a.reviewedAt && a.reviewEvidence);
}
export async function audioFileAvailable(a:AudioEntry|undefined, fetcher:typeof fetch=fetch):Promise<boolean>{
 if(!isApproved(a)) return false;
 try {const response=await fetcher(a.path,{method:'HEAD'}); const type=response.headers.get('content-type')||'';return response.ok && (type.startsWith('audio/') || type.startsWith('application/octet-stream'));} catch{return false;}
}
export type AudioResult='played'|'unapproved'|'missing'|'playback-error';
let activeAudio:HTMLAudioElement|undefined;
const stopListeners=new Set<()=>void>();
/** Lets other players (e.g. word blending) stop whenever any audio is stopped or replaced. */
export function onStopAudio(listener:()=>void):()=>void{stopListeners.add(listener);return()=>{stopListeners.delete(listener)}}
export function stopAudio(){if(activeAudio){activeAudio.pause();activeAudio.currentTime=0;activeAudio=undefined;}for(const listener of Array.from(stopListeners))listener();}
export async function playVerifiedAudio(a:AudioEntry|undefined):Promise<AudioResult>{
 if(!isApproved(a))return 'unapproved';
 // Start immediately inside the user's gesture (important on mobile browsers).
 // Listening questions separately check file availability before inclusion.
 try {stopAudio();const audio=new Audio(a.path);activeAudio=audio;await audio.play();return 'played';}catch{activeAudio=undefined;return 'playback-error';}
}
