// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FillBlank, Flashcards, MatchPairs, OrderWords, ReadAnswer, Spelling, SchoolAudioButton } from '../src/school/activities';
import { LessonView } from '../src/school/LessonView';
import { StageView } from '../src/school/StageView';
import { PhonicsGame } from '../src/school/phonics';
import { Dashboard } from '../src/school/Dashboard';
import { lessonById, stageById } from '../src/curriculum/index';
import { emptySchoolProgress } from '../src/curriculum/progress';
import type { Exercise } from '../src/curriculum/types';

afterEach(cleanup);

const grade = vi.fn();
const vocab = vi.fn();
const speak = vi.fn();
beforeEach(() => { grade.mockClear(); vocab.mockClear(); speak.mockClear(); });

describe('school activities grade objectively', () => {
  it('MatchPairs completes when every pair is matched and grades true', () => {
    const ex: Exercise = {
      id: 't1', type: 'match-qa', titleSo: 'Tijaabo', titleEn: 'Test', skill: 'akhris', objective: true,
      pairs: [{ left: 'Haa', right: 'Yes' }, { left: 'Maya', right: 'No' }],
    };
    render(<MatchPairs exercise={ex} onGrade={grade} />);
    fireEvent.click(screen.getByRole('button', { name: 'Haa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Maya' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(grade).toHaveBeenCalledWith('t1', true);
  });

  it('MatchPairs grades false for a wrong pairing', () => {
    const ex: Exercise = {
      id: 't2', type: 'match-qa', titleSo: 'Tijaabo', titleEn: 'Test', skill: 'akhris', objective: true,
      pairs: [{ left: 'Haa', right: 'Yes' }, { left: 'Maya', right: 'No' }],
    };
    render(<MatchPairs exercise={ex} onGrade={grade} />);
    fireEvent.click(screen.getByRole('button', { name: 'Haa' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(grade).toHaveBeenCalledWith('t2', false);
  });

  it('OrderWords grades the arranged sentence', () => {
    const ex: Exercise = {
      id: 't3', type: 'order-words', titleSo: 'Dhis', titleEn: 'Build', skill: 'qoris', objective: true,
      tokens: ['Tani', 'waa', 'guri'], answer: ['Tani', 'waa', 'guri'], translationEn: 'This is a house.',
    };
    render(<OrderWords exercise={ex} onGrade={grade} />);
    for (const token of ['Tani', 'waa', 'guri']) fireEvent.click(screen.getByRole('button', { name: token }));
    fireEvent.click(screen.getByRole('button', { name: 'Hubi' }));
    expect(grade).toHaveBeenCalledWith('t3', true);
    expect(screen.getByRole('status').textContent).toContain('Waa sax');
  });

  it('FillBlank accepts the right word and rejects the wrong one', () => {
    const ex: Exercise = {
      id: 't4', type: 'fill-blank', titleSo: 'Buuxi', titleEn: 'Fill', skill: 'qoris', objective: true,
      sentenceSo: 'Waan ___ arday.', options: ['ahay', 'buug'], answer: 'ahay',
    };
    const { unmount } = render(<FillBlank exercise={ex} onGrade={grade} />);
    fireEvent.click(screen.getByRole('button', { name: 'ahay' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hubi' }));
    expect(grade).toHaveBeenCalledWith('t4', true);
    unmount();
    grade.mockClear();
    render(<FillBlank exercise={ex} onGrade={grade} />);
    fireEvent.click(screen.getByRole('button', { name: 'buug' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hubi' }));
    expect(grade).toHaveBeenCalledWith('t4', false);
  });

  it('Spelling checks the typed word', () => {
    const ex: Exercise = {
      id: 't5', type: 'spelling', titleSo: 'Qor', titleEn: 'Spell', skill: 'qoris', objective: true,
      word: 'haddii', hintSo: 'if',
    };
    render(<Spelling exercise={ex} onGrade={grade} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Haddii' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hubi' }));
    expect(grade).toHaveBeenCalledWith('t5', true);
  });

  it('Flashcards records vocabulary review and grades at the end', () => {
    const ex: Exercise = {
      id: 't6', type: 'flashcards', titleSo: 'Kaarar', titleEn: 'Cards', skill: 'akhris', objective: true,
      vocabIds: ['s0-haa', 's0-maya'],
    };
    render(<Flashcards exercise={ex} onGrade={grade} onVocab={vocab} />);
    fireEvent.click(screen.getByRole('button', { name: /Waan xasuustay/ }));
    fireEvent.click(screen.getByRole('button', { name: /Waan xasuustay/ }));
    expect(vocab).toHaveBeenCalledTimes(2);
    expect(grade).toHaveBeenCalledWith('t6', true);
  });

  it('blocks playback of unapproved recordings and says so honestly', async () => {
    render(<SchoolAudioButton audioId="word:s0-haa" />);
    fireEvent.click(screen.getByRole('button', { name: /Dhagayso/ }));
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Cod la ansixiyey weli lama hayo');
  });
});

describe('lesson and stage views', () => {
  it('LessonView shows the learning cycle steps and lesson content', () => {
    const lesson = lessonById('s0-m2-l1')!;
    render(<LessonView lesson={lesson} onBack={() => {}} onGrade={grade} onVocab={vocab} onSpeak={speak} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Salaanta');
    expect(screen.getByRole('button', { name: /^Dhegayso/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Baro/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Ku hadal/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Dib u eeg/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Baro/ }));
    expect(screen.getByText('Erayada cusub')).toBeTruthy();
  });

  it('LessonView: tapping any Somali word opens its sound-out card; English glosses stay plain', () => {
    const lesson = lessonById('s0-m2-l1')!;
    const { container } = render(<LessonView lesson={lesson} onBack={() => {}} onGrade={grade} onVocab={vocab} onSpeak={speak} />);
    fireEvent.click(screen.getByRole('button', { name: /^Baro/ }));
    const word = container.querySelector<HTMLButtonElement>('.sc-word-card strong .sc-tapword')!;
    expect(word).toBeTruthy();
    fireEvent.click(word);
    const card = screen.getByRole('dialog', { name: 'Dhawaaq erayga' });
    expect(card.querySelector('h4')!.textContent).toBe(word.textContent!.replace(/[.,!?]/g, '').toLowerCase());
    expect(card.querySelectorAll('.blend-tile').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Xidh' }));
    expect(screen.queryByRole('dialog', { name: 'Dhawaaq erayga' })).toBeNull();
    // A new page closes an open card.
    fireEvent.click(word.isConnected ? word : container.querySelector<HTMLButtonElement>('.sc-tapword')!);
    expect(screen.getByRole('dialog', { name: 'Dhawaaq erayga' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Xiga/ }));
    expect(screen.queryByRole('dialog', { name: 'Dhawaaq erayga' })).toBeNull();
    // Review lines such as "Haa = yes" only make the Somali tappable.
    fireEvent.click(screen.getByRole('button', { name: 'Dib u eeg' }));
    const review = Array.from(container.querySelectorAll('.sc-done .sc-goals li'));
    const english = review.flatMap(li => Array.from(li.querySelectorAll('[lang="en"]')).map(x => x.textContent));
    const tappable = review.flatMap(li => Array.from(li.querySelectorAll('.sc-tapword')).map(x => x.textContent));
    expect(tappable.length).toBeGreaterThan(0);
    for (const e of english) expect(tappable).not.toContain(e);
  });

  it('LessonView shows one page at a time with Next/Back and no inner scroll box', () => {
    const lesson = lessonById('s0-m1-l1')!;
    const { container } = render(<LessonView lesson={lesson} onBack={() => {}} onGrade={grade} onVocab={vocab} onSpeak={speak} />);
    expect(container.querySelector('.sc-lesson-scroll')).toBeNull();
    // First page: the welcome page with the lesson goals.
    expect(screen.getByText('Maanta waxaad baran doontaa:')).toBeTruthy();
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Aan bilowno/ }));
    expect(bar.getAttribute('aria-valuenow')).toBe('2');
    expect(screen.queryByText('Maanta waxaad baran doontaa:')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Bogga hore' }));
    expect(screen.getByText('Maanta waxaad baran doontaa:')).toBeTruthy();
    // Jumping to the last step shows the celebration page.
    fireEvent.click(screen.getByRole('button', { name: 'Dib u eeg' }));
    expect(screen.getByText(/Hambalyo/)).toBeTruthy();
  });

  it('a Stage 1 phonics lesson opens with letter cards and games, not an empty page', () => {
    const lesson = lessonById('s1-legacy-1')!;
    render(<LessonView lesson={lesson} onBack={() => {}} onGrade={grade} onVocab={vocab} onSpeak={speak} />);
    fireEvent.click(screen.getByRole('button', { name: /Aan bilowno/ }));
    expect(screen.getByRole('button', { name: 'Xarafka a, dhagayso dhawaaqiisa' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Xiga/ }));
    // The game right after the "a" card: which letter does "af" start with?
    expect(screen.getByText(/Erayga “af” xarafkee/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'O o' }));
    expect(grade).toHaveBeenLastCalledWith('s1-u1-first-a', false);
    expect(screen.getByRole('status').textContent).toContain('Isku day');
    fireEvent.click(screen.getByRole('button', { name: 'A a' }));
    expect(grade).toHaveBeenLastCalledWith('s1-u1-first-a', true);
    expect(screen.getByRole('status').textContent).toContain('Waa sax');
  });

  it('ReadAnswer asks one question per screen and grades once at the end', () => {
    vi.useFakeTimers();
    try {
      const lesson = lessonById('s3-m10-l1')!;
      const ex = lesson.exercises.find(e => e.type === 'read-answer')!;
      const passage = lesson.passages.find(p => p.id === ex.passageId)!;
      render(<ReadAnswer exercise={ex} lesson={lesson} onGrade={grade} />);
      passage.questions.forEach((q, i) => {
        expect(screen.getByText(`${passage.titleSo} · Su’aal ${i + 1}/${passage.questions.length}`)).toBeTruthy();
        expect(screen.queryByText(passage.questions[(i + 1) % passage.questions.length].so)).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: q.answer }));
        act(() => { vi.advanceTimersByTime(400); });
      });
      expect(grade).toHaveBeenCalledTimes(1);
      expect(grade).toHaveBeenLastCalledWith(ex.id, true);
      expect(screen.getByRole('status').textContent).toContain('Waa sax dhammaan');
    } finally {
      vi.useRealTimers();
    }
  });

  it('the build-the-word game grades the order of the sound tiles', () => {
    const lesson = lessonById('s1-legacy-4')!;
    const ex = lesson.exercises.find(e => e.type === 'phonics-build' && e.word === 'dhar')!;
    render(<PhonicsGame exercise={ex} onGrade={grade} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dhawaaqa dh' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dhawaaqa a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dhawaaqa r' }));
    expect(grade).toHaveBeenLastCalledWith(ex.id, true);
  });

  it('unit 6 has a five-step reading ladder that is practice only (it never changes mastery)', () => {
    const lesson = lessonById('s1-legacy-6')!;
    const ladder = lesson.exercises.filter(e => e.type === 'phonics-read');
    expect(ladder.map(e => e.level)).toEqual([1, 2, 3, 4, 5, 5]);
    expect(ladder.every(e => !e.objective)).toBe(true);
  });

  it('reading step 5: the child tries alone first, then reveals the sounds and checks', () => {
    const lesson = lessonById('s1-legacy-6')!;
    const ex = lesson.exercises.find(e => e.type === 'phonics-read' && e.level === 5)!;
    const { container } = render(<PhonicsGame exercise={ex} onGrade={grade} />);
    expect(container.querySelector('.blend-tile')).toBeNull(); // no help until the child asks
    expect(screen.getByText(ex.word!)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Eeg oo dhagayso/ }));
    expect(container.querySelectorAll('.blend-tile').length).toBeGreaterThan(2);
    expect(screen.getByRole('button', { name: /Isku dar/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Haa' }));
    expect(grade).toHaveBeenLastCalledWith(ex.id, true);
    expect(screen.getByRole('status').textContent).toMatch(/fiican/);
  });

  it('reading steps 1–4 show only that step’s controls', () => {
    const lesson = lessonById('s1-legacy-6')!;
    const step = (n: number) => lesson.exercises.find(e => e.type === 'phonics-read' && e.level === n)!;
    const { rerender } = render(<PhonicsGame exercise={step(1)} onGrade={grade} />);
    expect(screen.queryByRole('button', { name: /Dhawaaq kasta/ })).toBeNull();
    rerender(<PhonicsGame exercise={step(2)} onGrade={grade} />);
    expect(screen.getByRole('button', { name: 'Isku dar caa' })).toBeTruthy();
    rerender(<PhonicsGame exercise={step(3)} onGrade={grade} />);
    expect(screen.getByRole('button', { name: /Dhawaaq kasta/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Isku dar$/ })).toBeNull();
    rerender(<PhonicsGame exercise={step(4)} onGrade={grade} />);
    expect(screen.getByRole('button', { name: /Isku dar/ })).toBeTruthy();
    expect(grade).not.toHaveBeenCalled();
  });

  it('StageView runs the stage assessment and reports per-skill results', () => {
    const stage = stageById('stage-2')!;
    const onProgress = vi.fn();
    render(<StageView stage={stage} progress={emptySchoolProgress()} onBack={() => {}} onOpenLesson={() => {}} onProgress={onProgress} />);
    fireEvent.click(screen.getByRole('button', { name: /Bilow tijaabada/ }));
    for (const item of stage.assessment.items) {
      fireEvent.click(screen.getByRole('button', { name: item.answer }));
      fireEvent.click(screen.getByRole('button', { name: /Su’aasha xigta|Dhammaystir/ }));
    }
    expect(screen.getByRole('status').textContent).toMatch(/guulaysatay|celcelin/);
    expect(onProgress).toHaveBeenCalled();
  });

  it('Dashboard shows the four skills and a report download', () => {
    render(<Dashboard progress={emptySchoolProgress()} onOpenStage={() => {}} />);
    expect(screen.getByText('Dhagaysi')).toBeTruthy();
    expect(screen.getByText('Hadal')).toBeTruthy();
    expect(screen.getByText('Akhris')).toBeTruthy();
    expect(screen.getByText('Qoris')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Soo dejiso warbixinta/ })).toBeTruthy();
    expect(screen.getByText(/ma aha aqoonsi cod-sameeye/)).toBeTruthy();
  });
});
