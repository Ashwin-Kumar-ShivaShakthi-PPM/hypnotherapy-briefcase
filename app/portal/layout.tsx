"use client";

// Render the portal client-side only — Convex auth state isn't available
// during prerender, and the journey is personal data anyway.

import { ReactNode, useEffect, useState } from "react";

export default function PortalLayout({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return <>{children}</>;
}
