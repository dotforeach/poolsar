# Capturas de poolsar

Por si la demo no está en línea: así se ve cada aplicación con los datos de desarrollo (`pnpm db:seed`). Se tomaron el 2026-12-05 contra la API local.

![Sitio público de poolsar](landing.jpg)

| Panel de administración | Centro de comando policial |
|:---:|:---:|
| <img src="admin-metricas.jpg" width="420" alt="Métricas del panel admin: conductores y pasajeros activos, rides por día e ingresos mensuales"> | <img src="policia-centro-comando.jpg" width="420" alt="Centro de comando con el mapa de Ciudad de Panamá y la lista de alertas SOS"> |
| **Portal de empresas** | **Apps móviles** |
| <img src="empresa-login.jpg" width="420" alt="Acceso al portal B2B de empresas"> | <img src="movil-acceso.png" width="240" alt="Pantalla de acceso de las apps de conductor y pasajero"> |

## Notas

- **Móvil:** se renderizó con Expo Web dentro de un marco de 390 px; la interfaz nativa final puede variar un poco. Las apps de conductor y pasajero comparten la pantalla de acceso, por eso hay una sola imagen.
- **Portal de empresas:** solo admite el rol `admin_organizacion` y el seed de desarrollo no crea ninguno, por eso se muestra la pantalla de acceso.
- **Si las repites:** abre los paneles con `127.0.0.1` y no con `localhost`. Las cookies se comparten entre puertos y la sesión de otro panel provoca una redirección en bucle.

[← Volver al README](../../README.md)
