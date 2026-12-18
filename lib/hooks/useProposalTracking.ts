'use client';

import { useEffect, useRef } from 'react';

export type TrackedSectionKey =
  | 'executiveSummary'
  | 'scope'
  | 'timeline'
  | 'pricing'
  | 'terms';

export function useProposalTracking(
  slug: string,
  enabled: boolean,
  sectionRefs: Record<TrackedSectionKey, React.RefObject<HTMLElement | null>>
) {
  const openSentRef = useRef(false);
  const visibleSectionsRef = useRef<Set<TrackedSectionKey>>(new Set());
  const accumulatedRef = useRef<Record<TrackedSectionKey, number>>({
    executiveSummary: 0,
    scope: 0,
    timeline: 0,
    pricing: 0,
    terms: 0,
  });
  const totalSecondsRef = useRef(0);

  useEffect(() => {
    if (!enabled || !slug) return;

    const viewUrl = `/api/proposals/public/${encodeURIComponent(slug)}/view`;

    if (!openSentRef.current) {
      openSentRef.current = true;
      void fetch(viewUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: 'open' }),
      }).catch(() => undefined);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const key = entry.target.getAttribute('data-section') as TrackedSectionKey | null;
          if (!key) continue;
          if (entry.isIntersecting) {
            visibleSectionsRef.current.add(key);
          } else {
            visibleSectionsRef.current.delete(key);
          }
        }
      },
      { threshold: 0.25 }
    );

    const keys = Object.keys(sectionRefs) as TrackedSectionKey[];
    for (const key of keys) {
      const el = sectionRefs[key]?.current;
      if (el) observer.observe(el);
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      totalSecondsRef.current += 1;
      visibleSectionsRef.current.forEach((sec) => {
        accumulatedRef.current[sec] += 1;
      });
    }, 1000);

    const flushEngagement = () => {
      const durationSec = totalSecondsRef.current;
      if (durationSec <= 0) return;

      const payload = JSON.stringify({
        eventType: 'engagement',
        durationSec,
        sectionsViewed: { ...accumulatedRef.current },
      });

      totalSecondsRef.current = 0;
      accumulatedRef.current = {
        executiveSummary: 0,
        scope: 0,
        timeline: 0,
        pricing: 0,
        terms: 0,
      };

      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(viewUrl, blob);
      } else {
        void fetch(viewUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => undefined);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushEngagement();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', flushEngagement);

    return () => {
      window.clearInterval(interval);
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', flushEngagement);
      flushEngagement();
    };
  }, [enabled, slug, sectionRefs]);
}
