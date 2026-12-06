/** Fit a lesson page to the screen without scrolling (shared by the old lesson pages and the new lesson shell). */
import { useLayoutEffect, type RefObject } from 'react';

/** Smallest zoom used to make a page fit; below this the page may scroll as a last resort. */
const MIN_FIT_ZOOM = 0.6;

/**
 * Keep the current page inside the screen: if its content is taller than the space
 * between the top bar and the Back/Next buttons, shrink it (CSS zoom) just enough to fit.
 * Re-fits when the page changes, its content changes (feedback, flipped cards), pictures
 * load or the window is resized.
 */
export function useFitToArea(area: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>, pageKey: string) {
  useLayoutEffect(() => {
    const a = area.current, c = content.current;
    if (!a || !c) return;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      c.style.zoom = '1';
      a.style.overflowY = 'hidden';
      let z = 1;
      for (let i = 0; i < 12 && a.scrollHeight > a.clientHeight + 1 && z > MIN_FIT_ZOOM; i++) {
        z = Math.max(MIN_FIT_ZOOM, z * Math.min(0.97, Math.max(0.8, a.clientHeight / a.scrollHeight)));
        c.style.zoom = String(z);
      }
      if (a.scrollHeight > a.clientHeight + 1) a.style.overflowY = 'auto';
    };
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    fit();
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(later) : null;
    mo?.observe(c, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'src'] });
    c.addEventListener('load', later, true);
    window.addEventListener('resize', later);
    return () => {
      cancelAnimationFrame(frame);
      mo?.disconnect();
      c.removeEventListener('load', later, true);
      window.removeEventListener('resize', later);
    };
  }, [area, content, pageKey]);
}
