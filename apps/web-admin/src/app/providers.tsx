// =============================================================================
// poolsar v0.1.0 — web-admin: Providers (QueryClient + Supabase session)
// apps/web-admin/src/app/providers.tsx
// En Next.js App Router los providers del cliente van en un archivo separado
// =============================================================================
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState }                         from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({
      defaultOptions: {
        queries: {
          staleTime:      60_000,  // 1 minuto
          retry:          1,
          refetchOnWindowFocus: false,
        },
      },
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
