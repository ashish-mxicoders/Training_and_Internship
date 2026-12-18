"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const MAX_POLL_ATTEMPTS = 15; // ~37.5 sec cap so browser never loops infinitely if worker/API is down
const POLL_INTERVAL_MS = 2500;

// Jab tak background BullMQ AI job PENDING hai, bounded interval me fresh server data pull karega
export function AutoRefreshPending({ hasPending }: { hasPending: boolean }) {
  const router = useRouter();
  const attemptsRef = useRef(0);

  useEffect(() => {
    if (!hasPending) {
      attemptsRef.current = 0;
      return;
    }

    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (attemptsRef.current >= MAX_POLL_ATTEMPTS) {
        clearInterval(interval);
        return;
      }
      attemptsRef.current += 1;
      router.refresh();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [hasPending, router]);

  return null;
}
