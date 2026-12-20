# Firmware Wokwi — Estación Meteorológica BIU

Simulación de un ESP32 + sensor DHT22 que envía lecturas reales al backend FastAPI,
usando el flujo de autenticación JWT igual que un dispositivo físico.

## Archivos

- `diagram.json`: circuito (ESP32 + DHT22 en el pin 15), tal como lo exportaste de Wokwi.
- `sketch.ino`: firmware (Arduino/C++).
- `libraries.txt`: librerías que Wokwi debe instalar automáticamente al compilar.

## Cómo usarlo

1. Ve a [wokwi.com](https://wokwi.com/), crea un nuevo proyecto ESP32 y reemplaza su
   `diagram.json` y `sketch.ino` por los de esta carpeta (o sube los 3 archivos si tu
   plan de Wokwi permite proyectos con `libraries.txt`).
2. En `sketch.ino`, edita estas constantes antes de ejecutar:
   - `API_BASE_URL`: URL del backend (por defecto, el desplegado en AWS).
   - `API_EMAIL` / `API_PASSWORD`: credenciales de un usuario de Supabase Auth
     **autorizado para escribir** (debe coincidir con el UID configurado en
     `permisos.sql`, policy `biu_escritura`). No uses credenciales reales si vas a
     publicar el sketch en un repositorio público.
   - `SENSOR_ID`: identificador del dispositivo (columna `id_sensor`).
3. Ejecuta la simulación. En el monitor serie (115200 baudios) verás:
   - La conexión WiFi (`Wokwi-GUEST`, red simulada sin contraseña).
   - El login (`POST /api/login`) y la obtención del JWT.
   - Cada 30 segundos, la lectura del DHT22 y el `POST /api/datos_sensor` con el
     resultado (`201` si se registró correctamente).
4. Confirma que la nueva lectura aparece en el dashboard (`http://localhost:5173` o
   donde lo tengas publicado) para el dispositivo `SENSOR_ID` configurado.

## Notas

- El intervalo de envío (30 s) es el mismo documentado para la actualización
  automática del dashboard (`VITE_REFRESH_MS`), para que las nuevas lecturas se
  reflejen rápido en la interfaz.
- Si el JWT expira, el firmware vuelve a iniciar sesión automáticamente (margen de
  60 s antes del vencimiento, y reintento ante un `401`).
- El DHT22 no mide presión: ese campo se omite en el cuerpo del POST (es opcional
  en la tabla `datos_sensor`).
