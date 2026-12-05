/**
 * School routes, stated once. Canonical paths:
 *
 *   #/dugsi                 home (stage list)
 *   #/dugsi/<stage>         a stage map, e.g. #/dugsi/1
 *   #/dugsi/<stage>/<id>    a lesson,    e.g. #/dugsi/1/s1-legacy-1
 *   #/paths  #/diagnostic  #/dashboard  #/books  #/book/<id>
 *
 * Older links still parse: #/stage/stage-1 and #/lesson/<id> (the marketing homepage and
 * saved bookmarks use them). Anything unknown falls back to the nearest page that exists.
 */
import { bookById } from '../books/index';
import { lessonById } from '../curriculum/index';
import { stageIdOf, stagePath } from './stages';
import { STAGE_IDS, type StageId } from './types';

export type Route =
  | { name: 'home' }
  | { name: 'paths' }
  | { name: 'diagnostic' }
  | { name: 'dashboard' }
  | { name: 'books' }
  | { name: 'book'; bookId: string }
  | { name: 'stage'; stage: StageId }
  | { name: 'lesson'; stage: StageId; lessonId: string };

export const lessonPath = (stage: StageId, id: string): string => `${stagePath(stage)}/${encodeURIComponent(id)}`;

/** The stage a lesson belongs to, or undefined when no such lesson exists. */
function stageOfLesson(id: string): StageId | undefined {
  const l = lessonById(id);
  return l ? stageIdOf(l.stageId) : undefined;
}

function asStage(s: string | undefined): StageId | undefined {
  if (s === undefined || !/^\d$/.test(s)) return undefined;
  const n = Number(s);
  return (STAGE_IDS as readonly number[]).includes(n) ? (n as StageId) : undefined;
}

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(p => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  const [head, a, b] = parts;
  switch (head) {
    case 'dugsi': {
      const stage = asStage(a);
      if (stage === undefined) return { name: 'home' };
      if (b !== undefined) return stageOfLesson(b) === stage ? { name: 'lesson', stage, lessonId: b } : { name: 'stage', stage };
      return { name: 'stage', stage };
    }
    case 'stage': {
      const stage = a === undefined ? undefined : stageIdOf(a);
      return stage === undefined ? { name: 'home' } : { name: 'stage', stage };
    }
    case 'lesson': {
      const stage = a === undefined ? undefined : stageOfLesson(a);
      return stage === undefined ? { name: 'home' } : { name: 'lesson', stage, lessonId: a! };
    }
    case 'book':
      return a !== undefined && bookById(a) ? { name: 'book', bookId: a } : { name: 'books' };
    case 'paths': case 'diagnostic': case 'dashboard': case 'books':
      return { name: head };
    default:
      return { name: 'home' };
  }
}

export function routeToPath(r: Route): string {
  switch (r.name) {
    case 'home': return '#/dugsi';
    case 'stage': return stagePath(r.stage);
    case 'lesson': return lessonPath(r.stage, r.lessonId);
    case 'book': return `#/book/${encodeURIComponent(r.bookId)}`;
    default: return `#/${r.name}`;
  }
}
