'use client';

import { AuthProvider } from '@rentbook/ui/client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { captureAttribution, trackPageView } from '@/lib/tracking';

function RouteTracker() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    captureAttribution();
  }, []);
  useEffect(() => {
    // The first page view is sent by the tags themselves.
    if (first.current) {
      first.current = false;
      return;
    }
    const id = window.setTimeout(() => trackPageView(pathname), 80);
    return () => window.clearTimeout(id);
  }, [pathname]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <RouteTracker />
      {children}
    </AuthProvider>
  );
}
