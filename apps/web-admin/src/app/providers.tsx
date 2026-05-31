'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Providers con ThemeProvider
// =============================================================================
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider }                    from 'next-themes';
import { useState }                         from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({
      defaultOptions: {
        queries: {
          staleTime:            60_000,
          retry:                1,
          refetchOnWindowFocus: false,
        },
      },
    }),
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange={false}
    >
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </ThemeProvider>
  );
}