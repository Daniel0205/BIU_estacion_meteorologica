# FastAPI y public.datos_sensor
En Windows extrae el ZIP y abre la carpeta en VS Code. Copia .env.example a .env y completa
SUPABASE_URL con la URL HTTPS raíz del proyecto y SUPABASE_KEY con la clave sb_publishable_...
La tabla ya debe existir en el esquema public con la Data API habilitada.
En PowerShell, desde la carpeta del proyecto:

    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe -m uvicorn main:app --reload

Swagger en http://localhost:8000/docs. Para probar la conexión pide
GET /api/datos_sensor?id_sensor=1&limit=1. Una lista vacía indica que no hay filas visibles.
La raíz / solo confirma que FastAPI inició.

Los GET pasan la clave publicable. En las escrituras se reenvía también el JWT del usuario.
En /docs pulsa Authorize. En username escribe el correo del usuario de Supabase Auth
y en password su contraseña. Deja client_id y client_secret vacíos. Pulsa Authorize y Close.
Swagger enviará el JWT en las operaciones protegidas. Cuando expire, usa Logout y vuelve a entrar.
También puedes llamar a POST /api/login con {"email":"usuario@example.com","password":"tu contraseña"}.
En otros clientes envía el access_token como Authorization: Bearer <access_token>.
Usa localhost o HTTPS. Evita capturas de contraseñas y tokens en Swagger.
POST /api/datos_sensor admite {"temp":28.5,"presion":1013.25,"humedad":75,"id_sensor":1}.
PUT exige las tres mediciones y PATCH solo las que cambian. El sensor se conserva.
Para eliminar una muestra de prueba usa DELETE /api/datos_sensor/{id}.
El servidor deja que PostgreSQL genere id y created_at.

Revisa RLS y GRANT antes de publicar. Sin WRITER_UID en Python, las políticas de la tabla
determinan quién puede escribir, incluso por acceso directo a la Data API. Si se admite a todos
los usuarios autenticados, se debe restringir esa política para conservar un único escritor.
Permisos-opcionales.sql es un ejemplo de configuración de una sola cuenta. Afecta también
a otras aplicaciones que usen esta tabla. Revisa políticas y permisos existentes antes de
aplicarlo. La lectura anónima expone todas las filas. Nunca uses service_role ni sb_secret_.
Las políticas restrictivas preexistentes pueden limitar el resultado.

En Elastic Beanstalk usa el ZIP original, Python, puerto 8000, y configura las dos
variables en Environment properties. Usa HTTPS para transmitir tokens. No subas tu .env.
