// Estación meteorológica BIU — firmware para ESP32 (simulado en Wokwi)
//
// Lee temperatura y humedad de un DHT22 y las envía cada INTERVALO_ENVIO_MS
// al backend FastAPI mediante POST /api/datos_sensor, autenticado con un JWT
// obtenido vía POST /api/login (endpoint protegido, requiere Authorization).
//
// Librerías requeridas (ver libraries.txt):
//   - DHT sensor library (Adafruit)
//   - Adafruit Unified Sensor
//   - ArduinoJson

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ---------- Red Wi-Fi (Wokwi usa una red simulada abierta) ----------
const char *WIFI_SSID = "Wokwi-GUEST";
const char *WIFI_PASSWORD = "";

// ---------- Backend ----------
// URL base sin barra final. Usa la URL real desplegada (Wokwi no puede
// alcanzar "localhost"); para pruebas locales expón tu backend con ngrok o
// similar y reemplaza este valor.
const char *API_BASE_URL = "http://biuestacionmeteorologica-env.eba-vv7ed3ik.us-east-1.elasticbeanstalk.com";

// Credenciales de un usuario de Supabase Auth AUTORIZADO para escribir (debe
// coincidir con el UID configurado en permisos.sql, policy biu_escritura).
// ADVERTENCIA: no subas credenciales reales a un repositorio público; si vas a
// publicar este sketch, muévelas a un secrets.h ignorado por git.
const char *API_EMAIL = "usuario-autorizado@example.com";
const char *API_PASSWORD = "contraseña-del-usuario-autorizado";

// Identificador de este dispositivo (debe coincidir con id_sensor en datos_sensor).
const char *SENSOR_ID = "123";

// ---------- Sensor DHT22 ----------
#define DHTPIN 15
#define DHTTYPE DHT22
DHT dht(DHTPIN, DHTTYPE);

// ---------- Sesión (JWT) ----------
String accessToken;
unsigned long tokenObtenidoEnMs = 0;
unsigned long tokenExpiraEnMs = 0;

// Intervalo de envío, documentado también en el informe (30 s).
const unsigned long INTERVALO_ENVIO_MS = 30000;
unsigned long ultimoEnvioMs = 0;

void conectarWiFi() {
  Serial.printf("Conectando a WiFi \"%s\"", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("WiFi conectado. IP: ");
  Serial.println(WiFi.localIP());
}

// POST /api/login: intercambia email/password por un JWT de Supabase Auth.
bool iniciarSesion() {
  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/login";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> cuerpo;
  cuerpo["email"] = API_EMAIL;
  cuerpo["password"] = API_PASSWORD;
  String payload;
  serializeJson(cuerpo, payload);

  Serial.println("POST /api/login ...");
  int codigo = http.POST(payload);
  String respuesta = http.getString();
  http.end();

  if (codigo != 200) {
    Serial.printf("Login falló (HTTP %d): %s\n", codigo, respuesta.c_str());
    return false;
  }

  StaticJsonDocument<2048> doc;
  DeserializationError err = deserializeJson(doc, respuesta);
  if (err) {
    Serial.print("No se pudo interpretar la respuesta de login: ");
    Serial.println(err.c_str());
    return false;
  }

  accessToken = doc["access_token"].as<String>();
  long expiresIn = doc["expires_in"] | 3600L;
  tokenObtenidoEnMs = millis();
  tokenExpiraEnMs = (unsigned long)expiresIn * 1000UL;
  Serial.println("Sesión iniciada correctamente.");
  return true;
}

// Renueva la sesión 60 s antes de que expire, por margen de seguridad.
bool tokenValido() {
  if (accessToken.length() == 0) return false;
  const unsigned long margenMs = 60000;
  unsigned long vigenciaUtil = (tokenExpiraEnMs > margenMs) ? (tokenExpiraEnMs - margenMs) : 0;
  return (millis() - tokenObtenidoEnMs) < vigenciaUtil;
}

// POST /api/datos_sensor con Authorization: Bearer <JWT>.
bool enviarLectura(float temp, float humedad, bool reintentar = true) {
  if (!tokenValido() && !iniciarSesion()) {
    Serial.println("No se pudo obtener un JWT válido; se omite el envío.");
    return false;
  }

  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/datos_sensor";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", "Bearer " + accessToken);

  StaticJsonDocument<256> cuerpo;
  cuerpo["temp"] = temp;
  cuerpo["humedad"] = humedad;
  cuerpo["id_sensor"] = SENSOR_ID;
  // presion se omite: el DHT22 no mide presión (columna opcional en la tabla).
  String payload;
  serializeJson(cuerpo, payload);

  Serial.print("POST /api/datos_sensor -> ");
  Serial.println(payload);
  int codigo = http.POST(payload);
  String respuesta = http.getString();
  http.end();

  if (codigo == 201) {
    Serial.printf("Lectura registrada (201): %s\n", respuesta.c_str());
    return true;
  }

  if (codigo == 401 && reintentar) {
    Serial.println("401 Unauthorized: renovando sesión y reintentando una vez...");
    accessToken = "";
    return enviarLectura(temp, humedad, false);
  }

  Serial.printf("Fallo al registrar (HTTP %d): %s\n", codigo, respuesta.c_str());
  return false;
}

void setup() {
  Serial.begin(115200);
  delay(500);
  dht.begin();
  conectarWiFi();
  iniciarSesion();
}

void loop() {
  if (millis() - ultimoEnvioMs >= INTERVALO_ENVIO_MS) {
    ultimoEnvioMs = millis();

    float humedad = dht.readHumidity();
    float temp = dht.readTemperature();

    if (isnan(humedad) || isnan(temp)) {
      Serial.println("Error leyendo el DHT22 (reintentará en el próximo ciclo).");
      return;
    }

    Serial.printf("Lectura DHT22 -> temp=%.1f°C humedad=%.1f%%\n", temp, humedad);
    enviarLectura(temp, humedad);
  }
}
