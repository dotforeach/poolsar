'use client';
// =============================================================================
// poolsar v0.2.2 — Componente ThemeToggle
// Toggle de 3 estados: claro ☀️ | oscuro 🌙 | sistema 🖥️
// Usar en el Sidebar o header de cada app web
// =============================================================================
import { useTheme }  from 'next-themes';
import { useEffect, useState } from 'react';

const MODES = [
  { value: 'light',  icon: '☀️',  label: 'Claro'   },
  { value: 'dark',   icon: '🌙',  label: 'Oscuro'  },
  { value: 'system', icon: '🖥️', label: 'Sistema' },
] as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Evitar hydration mismatch
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const current = MODES.find(m => m.value === theme) ?? MODES[2]!;

  const ciclar = () => {
    const idx  = MODES.findIndex(m => m.value === theme);
    const next = MODES[(idx + 1) % MODES.length]!;
    setTheme(next.value);
  };

  return (
    <button
      onClick={ciclar}
      title={`Tema: ${current.label} — click para cambiar`}
      style={{
        display:        'flex',
        alignItems:     'center',
        gap:            '6px',
        padding:        '6px 10px',
        borderRadius:   '8px',
        border:         '1px solid var(--border)',
        background:     'var(--bg-surface)',
        color:          'var(--text-muted)',
        cursor:         'pointer',
        fontSize:       '12px',
        fontWeight:     600,
        transition:     'all 0.15s ease',
        whiteSpace:     'nowrap',
      }}
    >
      <span style={{ fontSize: '14px' }}>{current.icon}</span>
      <span>{current.label}</span>
    </button>
  );
}