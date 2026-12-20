import os
from datetime import date, datetime, timedelta
from urllib.parse import urlsplit, parse_qs
from typing import Literal
from fastapi import Request, Response
from starlette.concurrency import run_in_threadpool

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, Field, SecretStr, create_model

from modelo import DatosSensor

load_dotenv()
url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
key = os.getenv("SUPABASE_KEY", "").strip()
parts = urlsplit(url)
if (parts.scheme != "https" or not parts.hostname or parts.path or parts.query
        or parts.fragment or parts.username or not key.startswith("sb_publishable_")
        or "REEMPLAZAR" in key):
    raise RuntimeError("Revise SUPABASE_URL y SUPABASE_KEY en .env. Use la clave publicable.")

app = FastAPI(title="BIU | Estación Meteorológica", version="1.0.0", description="API para consultar y registrar datos de la estación meteorológica de Broward International University (BIU University).",)
http = httpx.Client(timeout=10, trust_env=False)

# Orígenes permitidos para el dashboard React (CSV en CORS_ORIGINS; por defecto, Vite en desarrollo).
cors_origenes = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=cors_origenes, allow_credentials=False,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"])


@app.get("/")
def estado():
    return {"estado": "API iniciada", "docs": "/docs"}


class Credenciales(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: SecretStr = Field(min_length=1, max_length=4096)


class Sesion(BaseModel):
    access_token: str = Field(min_length=1)
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


@app.post("/api/login", tags=["Autenticación"], response_model=Sesion,
          summary="Iniciar sesión con el correo y contraseña de Supabase",
          openapi_extra={"requestBody": {"required": True, "content": {
              "application/json": {"schema": Credenciales.model_json_schema(),
                                   "example": {"email": "usuario@example.com", "password": "tu contraseña"}}
          }}})
async def login(request: Request, response: Response):
    """Recibe JSON. Authorize también puede enviar el correo como username en un formulario."""
    tipo = request.headers.get("content-type", "").split(";")[0].lower().strip()
    try:
        if tipo == "application/json":
            datos = await request.json()
        elif tipo == "application/x-www-form-urlencoded":
            form = parse_qs((await request.body()).decode(), max_num_fields=16)
            datos = {"email": form["username"][0], "password": form["password"][0]}
        else:
            raise HTTPException(415, "Use JSON o formulario de autorización")
        cred = Credenciales.model_validate(datos)
    except (ValueError, KeyError):
        raise HTTPException(422, "Revise el correo y la contraseña enviados") from None

    try:
        r = await run_in_threadpool(
            http.post, url + "/auth/v1/token?grant_type=password",
            headers={"apikey": key},
            json={"email": cred.email.strip(), "password": cred.password.get_secret_value()}
        )
        if r.status_code == 429:
            raise HTTPException(429, "Espere antes de volver a intentarlo")
        if r.status_code in (400, 401, 403, 422):
            raise HTTPException(401, "No se pudo iniciar sesión. Revise sus credenciales y la confirmación del correo.")
        if not r.is_success:
            raise HTTPException(502, "Supabase Auth no disponible")
        sesion = Sesion.model_validate(r.json())
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "Respuesta de Supabase Auth no disponible") from None
    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    return sesion


oauth = OAuth2PasswordBearer(tokenUrl="api/login", auto_error=False,
                             description="En username ingrese su correo de Supabase.")


def token(jwt=Depends(oauth)):
    if not jwt or not jwt.isascii() or not jwt.isprintable():
        raise HTTPException(401, "Se requiere el JWT de Supabase Auth")
    return jwt


class SensorDisponible(BaseModel):
    id_sensor: str
    ultima_medicion: datetime | None = None


class ListaSensores(BaseModel):
    sensores: list[SensorDisponible]
    fuente: str = "public.datos_sensor (id_sensor distintos; no existe tabla de catálogo)"


def crud_router(modelo):
    tabla = modelo.__tablename__
    router = APIRouter(prefix="/api/" + tabla, tags=[tabla])
    salida = create_model("Registro", __base__=modelo, id=(int, ...),
                          created_at=(datetime, ...))
    variables = {k: v.rebuild_annotation() for k, v in modelo.model_fields.items()
                 if k != "id_sensor"}
    Cambio = create_model("Cambio", __config__=modelo.model_config,
                           **{k: (v, ...) for k, v in variables.items()})
    Parcial = create_model("Parcial", __config__=modelo.model_config,
                            **{k: (v, None) for k, v in variables.items()})

    def pedir(metodo="GET", params=None, body=None, jwt=None, *, recurso=tabla):
        headers = {"apikey": key}
        if jwt:
            headers.update(Authorization="Bearer " + jwt, Prefer="return=representation")
        query = {"select": ",".join(salida.model_fields), **(params or {})}
        try:
            r = http.request(metodo, url + "/rest/v1/" + recurso, params=query,
                             json=body, headers=headers)
            if r.is_success:
                return r.json()
        except (httpx.HTTPError, ValueError):
            raise HTTPException(502, "No fue posible consultar Supabase")
        if r.status_code in (400, 401, 403, 409, 429):
            raise HTTPException(r.status_code, "Revise datos, credenciales y permisos de Supabase")
        raise HTTPException(502, "Revise la Data API y la tabla en Supabase")

    def uno(filas):
        if not filas:
            raise HTTPException(404, "Registro inexistente o sin autorización")
        return filas[0]

    @router.get("", response_model=list[salida])
    def listar(id_sensor: str | None = Query(None, min_length=1, max_length=128),
               limit: int = Query(20, ge=1, le=200), offset: int = Query(0, ge=0)):
        params = {"order": "created_at.desc,id.desc", "limit": limit, "offset": offset}
        if id_sensor is not None:
            params["id_sensor"] = f"eq.{id_sensor}"
        return pedir(params=params)

    @router.get("/{id}", response_model=salida)
    def consultar(id: int):
        return uno(pedir(params={"id": f"eq.{id}"}))

    @router.post("", response_model=salida, status_code=201)
    def crear(body: modelo, jwt=Depends(token)):
        # exclude_none evita enviar id_sensor=null (NOT NULL): si se omite, Supabase
        # aplica su propio valor por defecto en la columna.
        return uno(pedir("POST", body=body.model_dump(exclude_none=True), jwt=jwt))

    @router.put("/{id}", response_model=salida)
    def reemplazar(id: int, body: Cambio, jwt=Depends(token)):
        return uno(pedir("PATCH", {"id": f"eq.{id}"}, body.model_dump(), jwt))

    @router.patch("/{id}", response_model=salida)
    def modificar(id: int, body: Parcial, jwt=Depends(token)):
        if not body.model_fields_set:
            raise HTTPException(422, "Indique al menos un campo")
        return uno(pedir("PATCH", {"id": f"eq.{id}"}, body.model_dump(exclude_unset=True), jwt))

    @router.delete("/{id}", status_code=204)
    def eliminar(id: int, jwt=Depends(token)):
        uno(pedir("DELETE", {"id": f"eq.{id}"}, jwt=jwt))

    return router


def supabase_get(recurso: str, params: dict):
    """Consulta de solo lectura a la Data API de Supabase, sin requerir JWT."""
    try:
        r = http.get(url + "/rest/v1/" + recurso, params=params, headers={"apikey": key})
        if r.is_success:
            return r.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "No fue posible consultar Supabase") from None
    if r.status_code in (400, 401, 403, 409, 429):
        raise HTTPException(r.status_code, "Revise datos, credenciales y permisos de Supabase")
    raise HTTPException(502, "Revise la Data API y la tabla en Supabase")


@app.get("/api/sensores", tags=["sensores"], response_model=ListaSensores,
         summary="Listar dispositivos (id_sensor) con mediciones registradas")
def listar_sensores():
    """No existe una tabla de catálogo de sensores en este proyecto: los dispositivos se
    derivan de los valores distintos de id_sensor en public.datos_sensor, junto con la
    fecha de su medición más reciente."""
    filas = supabase_get("datos_sensor", {
        "select": "id_sensor,created_at", "order": "id_sensor.asc,created_at.desc", "limit": 5000,
    })
    vistos: dict[str, str] = {}
    for fila in filas:
        sid = fila["id_sensor"]
        if sid not in vistos:
            vistos[sid] = fila["created_at"]
    return ListaSensores(sensores=[SensorDisponible(id_sensor=sid, ultima_medicion=ts)
                                   for sid, ts in vistos.items()])


class Lectura(BaseModel):
    id: int
    created_at: datetime
    temp: float
    presion: float | None
    humedad: float
    id_sensor: str | None


class PromedioDiario(BaseModel):
    fecha: date
    temp_promedio: float | None
    presion_promedio: float | None
    humedad_promedio: float | None
    mediciones: int


CAMPOS_LECTURA = "id,created_at,temp,presion,humedad,id_sensor"
SensorId = Query(..., min_length=1, max_length=128, description="ID del sensor (texto, p. ej. '123')")

lecturas_router = APIRouter(prefix="/api/lecturas", tags=["lecturas"])


@lecturas_router.get("/ultima", response_model=Lectura,
                     summary="Última medición de un sensor")
def ultima_lectura(sensor_id: str = SensorId):
    filas = supabase_get("datos_sensor", {
        "select": CAMPOS_LECTURA, "id_sensor": f"eq.{sensor_id}",
        "order": "created_at.desc,id.desc", "limit": 1,
    })
    if not filas:
        raise HTTPException(404, "No hay mediciones para ese sensor")
    return filas[0]


@lecturas_router.get("/promedios", response_model=list[PromedioDiario],
                     summary="Promedios diarios de un sensor")
def promedios_diarios(sensor_id: str = SensorId,
                      desde: date | None = Query(None, description="Fecha inicial incluida (por defecto, hace 30 días)"),
                      hasta: date | None = Query(None, description="Fecha final incluida (por defecto, hoy)")):
    hasta = hasta or datetime.utcnow().date()
    desde = desde or hasta - timedelta(days=30)
    if desde > hasta:
        raise HTTPException(422, "«desde» no puede ser posterior a «hasta»")
    if (hasta - desde).days > 366:
        raise HTTPException(422, "El rango no puede superar 366 días")

    filas, offset, pagina = [], 0, 1000
    while True:
        lote = supabase_get("datos_sensor", {
            "select": "created_at,temp,presion,humedad", "id_sensor": f"eq.{sensor_id}",
            "created_at": [f"gte.{desde.isoformat()}T00:00:00",
                           f"lt.{(hasta + timedelta(days=1)).isoformat()}T00:00:00"],
            "order": "created_at.asc", "limit": pagina, "offset": offset,
        })
        filas.extend(lote)
        if len(lote) < pagina:
            break
        offset += pagina
        if offset > 100_000:
            raise HTTPException(413, "Demasiadas mediciones; acote el rango de fechas")

    acumulado: dict[date, dict[str, list[float]]] = {}
    for fila in filas:
        dia = datetime.fromisoformat(fila["created_at"]).date()
        grupo = acumulado.setdefault(dia, {"temp": [], "presion": [], "humedad": []})
        for campo in ("temp", "presion", "humedad"):
            valor = fila.get(campo)
            if valor is not None:
                grupo[campo].append(valor)

    def promedio(valores):
        return sum(valores) / len(valores) if valores else None

    return [
        PromedioDiario(fecha=dia, temp_promedio=promedio(grupo["temp"]),
                       presion_promedio=promedio(grupo["presion"]),
                       humedad_promedio=promedio(grupo["humedad"]),
                       mediciones=max(len(grupo["temp"]), len(grupo["presion"]), len(grupo["humedad"])))
        for dia, grupo in sorted(acumulado.items())
    ]


@lecturas_router.get("", response_model=list[Lectura],
                     summary="Historial de mediciones con filtros de fecha y paginación")
def historial_lecturas(sensor_id: str = SensorId,
                       desde: datetime | None = Query(None, description="Fecha/hora inicial incluida (ISO 8601)"),
                       hasta: datetime | None = Query(None, description="Fecha/hora final incluida (ISO 8601)"),
                       limit: int = Query(20, ge=1, le=200), offset: int = Query(0, ge=0)):
    if desde and hasta and desde > hasta:
        raise HTTPException(422, "«desde» no puede ser posterior a «hasta»")
    params = {
        "select": CAMPOS_LECTURA, "id_sensor": f"eq.{sensor_id}",
        "order": "created_at.desc,id.desc", "limit": limit, "offset": offset,
    }
    condiciones = [f"gte.{desde.isoformat()}"] if desde else []
    if hasta:
        condiciones.append(f"lte.{hasta.isoformat()}")
    if condiciones:
        params["created_at"] = condiciones if len(condiciones) > 1 else condiciones[0]
    return supabase_get("datos_sensor", params)


app.include_router(lecturas_router)
app.include_router(crud_router(DatosSensor))
