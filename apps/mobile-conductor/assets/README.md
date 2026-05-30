# Assets de la app

Agrega los siguientes archivos en este directorio antes de compilar:

- `icon.png` — 1024×1024px, PNG sin transparencia. Ícono de la app.
- `splash.png` — 1284×2778px, PNG. Pantalla de carga.
- `adaptive-icon.png` — 1024×1024px, PNG con transparencia. Ícono Android adaptativo.
- `favicon.png` — 48×48px, PNG. Para uso web (si aplica).

## Guía rápida con ImageMagick (desarrollo)

```bash
# Crear placeholders básicos para desarrollo
convert -size 1024x1024 xc:#111827 -fill white \
  -font DejaVu-Sans -pointsize 120 \
  -gravity center -annotate 0 "P" \
  assets/icon.png

convert -size 1024x1024 xc:#111827 assets/adaptive-icon.png
convert -size 1284x2778 xc:#111827 assets/splash.png
```

Para producción usa herramientas como Figma, Sketch o contratar un diseñador.
