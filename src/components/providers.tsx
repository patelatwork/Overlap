"use client";
import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { startSync } from "@/lib/sync";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // the restore page adopts a workspace first; it starts sync itself after that
    if (window.location.pathname !== "/restore") startSync();
  }, []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
