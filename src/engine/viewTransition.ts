import { flushSync } from 'react-dom';

export type SpatialTransitionDirection =
  | 'lateral-next'
  | 'lateral-prev'
  | 'drill-in'
  | 'drill-out';

interface ViewTransitionHandle {
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionHandle;
};

const PRIMARY_ORDER: Record<string, number> = {
  stage: 0,
  protocol: 0,
  designers: 1,
  'designer-card': 1,
  closet: 2,
};

export function resolvePrimaryNavDirection(
  prevView: string,
  nextView: string,
  wasInSubSpace = false,
): SpatialTransitionDirection {
  const prevIdx = PRIMARY_ORDER[prevView] ?? 0;
  const nextIdx = PRIMARY_ORDER[nextView] ?? 0;
  if (prevIdx === nextIdx) {
    return wasInSubSpace ? 'drill-out' : 'lateral-prev';
  }
  return nextIdx > prevIdx ? 'lateral-next' : 'lateral-prev';
}

export function runAtelierViewTransition(
  commitDom: () => void,
  direction: SpatialTransitionDirection = 'drill-in',
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    commitDom();
    return;
  }

  window.dispatchEvent(
    new CustomEvent('ft:spatial-transition', {
      detail: { direction, at: Date.now() },
    }),
  );

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as DocumentWithViewTransition;

  if (prefersReduced || typeof doc.startViewTransition !== 'function') {
    commitDom();
    return;
  }

  document.documentElement.dataset.vtDir = direction;
  try {
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        commitDom();
      });
    });
    void transition.finished.finally(() => {
      if (document.documentElement.dataset.vtDir === direction) {
        delete document.documentElement.dataset.vtDir;
      }
    });
  } catch {
    delete document.documentElement.dataset.vtDir;
    commitDom();
  }
}
