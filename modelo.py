from pydantic import BaseModel, ConfigDict, Field


class DatosSensor(BaseModel):
    __tablename__ = "datos_sensor"
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    # temp y humedad son NOT NULL en la tabla; presion es la única medición opcional.
    temp: float
    humedad: float
    presion: float | None = None
    # id_sensor es character varying en la tabla (texto, no numérico). Si se omite al
    # crear, la columna aplica su propio valor por defecto en Supabase.
    id_sensor: str | None = Field(None, min_length=1, max_length=128)
