# Capturas de pantalla

Capturas reales de cada aplicación, tomadas el 2026-12-05 contra la API local (`docker compose up -d` + seeds de desarrollo, usuarios de `LOCAL_UUIDS.md`).

| App | Captura | Puerto |
|---|---|---|
| `web` (landing pública) | ![Landing](web-landing.jpg) | 3000 |
| `web-admin` (admin/moderador, usuario `admin1`) | ![Dashboard admin](web-admin-dashboard.jpg) | 3010 |
| `web-policia` (centro de comando SOS, usuario `agente1`) | ![Centro de comando](web-policia-centro-comando.jpg) | 3020 |
| `web-empresa` (portal B2B) | ![Login empresa](web-empresa-login.jpg) | 3030 |
| `mobile-conductor` / `mobile-pasajero` (pantalla de acceso, compartida por ambas apps) | ![Login móvil](mobile-login.jpg) | — |

## Notas

- Las apps móviles se renderizaron con Expo Web (`expo export --platform web`) dentro de un marco de 390 px; la UI nativa final puede variar ligeramente. Ambas comparten la misma pantalla de acceso, por eso hay una sola captura.
- `web-empresa` solo admite usuarios con rol `admin_organizacion`; el seed de desarrollo no crea ninguno, por eso se muestra la pantalla de acceso.
- Se tomaron con `127.0.0.1` para `web-empresa` y móviles: en `localhost` las cookies se comparten entre puertos y la sesión de otro panel provoca una redirección en bucle.
