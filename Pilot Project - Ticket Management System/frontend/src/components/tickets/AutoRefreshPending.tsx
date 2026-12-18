"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Jab tak background BullMQ AI job PENDING hai, har 2.5 sec me fresh server data pull karega
export function AutoRefreshPending({ hasPending }: { hasPending: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!hasPending) return;
    const interval = setInterval(() => {
      router.refresh();
    }, 2500);

    return () => clearInterval(interval);
  }, [hasPending, router]);

  return null;
}
