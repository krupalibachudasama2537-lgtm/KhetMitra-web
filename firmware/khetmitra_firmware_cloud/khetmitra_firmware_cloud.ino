
#include <WiFi.h>
#include <WebServer.h>
#include "DHT.h"
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// =====================================
// KHETMITRA - SMART AGRICULTURE SYSTEM
// =====================================

// WIFI DETAILS
// Type your own WiFi here on your computer. Do NOT commit the real password to GitHub.
// Use a 2.4 GHz network or a phone hotspot (the ESP32 cannot use 5 GHz).
const char* ssid = "YOUR_WIFI_NAME";
const char* password = "YOUR_WIFI_PASSWORD";

// SENSOR PINS
#define SOIL_PIN 34
#define DHT_PIN 4
#define PIR_PIN 14

#define DHTTYPE DHT11

DHT dht(DHT_PIN, DHTTYPE);
WebServer server(80);

// SOIL CALIBRATION
const int DRY_RAW = 2530;
const int WET_RAW = 2340;

// SENSOR VARIABLES
int soilRaw = 0;
int soilMoisture = 0;
int pirValue = 0;

float temperature = NAN;
float humidity = NAN;

bool pirReady = false;

unsigned long startTime = 0;
unsigned long lastRead = 0;

// =====================================
// CLOUD (sends readings to the KhetMitra dashboard)
// =====================================
const char* INGEST_URL = "https://khet-mitra-web.vercel.app/api/ingest";
const char* DEVICE_KEY = "PASTE_DEVICE_KEY_HERE";   // must be the same text as DEVICE_KEY in Vercel
const unsigned long CLOUD_INTERVAL_MS = 15000;      // send every 15 seconds (keeps the free Redis plan going)

unsigned long lastCloudSend = 0;
unsigned long lastWifiTry = 0;
bool lastMotionSent = false;
bool haveReading = false;
bool warnedNoKey = false;

// =====================================
// SOIL SENSOR FUNCTION
// =====================================

int getAverageSoilRaw() {

  long total = 0;

  for (int i = 0; i < 10; i++) {
    total += analogRead(SOIL_PIN);
    delay(20);
  }

  return total / 10;
}

int calculateMoisture(int raw) {

  int value = map(
    raw,
    DRY_RAW,
    WET_RAW,
    0,
    100
  );

  return constrain(value, 0, 100);
}

// =====================================
// PROFESSIONAL WEB DASHBOARD
// =====================================

const char webpage[] PROGMEM = R"rawliteral(

<!DOCTYPE html>
<html lang="en">

<head>

<meta charset="UTF-8">

<meta name="viewport"
content="width=device-width, initial-scale=1">

<title>KHETMITRA | Smart Agriculture</title>

<style>

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Arial, sans-serif;
  background: #f3f6f3;
  color: #193b2b;
}

.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: 230px;
  background: #123b2a;
  color: white;
  padding: 28px 18px;
}

.logo {
  font-size: 25px;
  font-weight: bold;
  letter-spacing: 1px;
}

.logo span {
  color: #a3e635;
}

.tagline {
  font-size: 11px;
  color: #a9c7b3;
  margin-top: 7px;
}

.nav {
  margin-top: 55px;
}

.nav-item {
  padding: 15px;
  margin-bottom: 10px;
  background: #24533c;
  border-radius: 9px;
  font-size: 14px;
}

.main {
  margin-left: 230px;
  padding: 30px;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 30px;
}

h1 {
  margin: 0;
  font-size: 27px;
}

.subtitle {
  color: #75877a;
  margin-top: 8px;
  font-size: 13px;
}

.connection {
  background: #dcfce7;
  color: #15803d;
  padding: 10px 15px;
  border-radius: 25px;
  font-size: 12px;
  font-weight: bold;
}

.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 18px;
}

.card {
  background: white;
  border-radius: 15px;
  padding: 23px;
  box-shadow: 0 3px 14px rgba(0,0,0,.04);
  border: 1px solid #edf1ed;
}

.card-title {
  color: #718176;
  font-size: 12px;
  font-weight: bold;
  letter-spacing: .5px;
}

.icon {
  font-size: 25px;
  margin-bottom: 17px;
}

.value {
  font-size: 31px;
  font-weight: bold;
  margin-top: 13px;
  color: #173e2b;
}

.unit {
  font-size: 15px;
}

.description {
  font-size: 12px;
  color: #89968c;
  margin-top: 12px;
}

.progress {
  width: 100%;
  height: 7px;
  background: #e7eee8;
  border-radius: 10px;
  margin-top: 16px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  width: 0%;
  background: #2695d0;
  border-radius: 10px;
  transition: width .5s;
}

.section {
  margin-top: 25px;
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 18px;
}

.section h3 {
  margin-top: 0;
  font-size: 17px;
}

.chart {
  width: 100%;
  height: 190px;
}

canvas {
  width: 100%;
  height: 160px;
}

.info {
  line-height: 2.5;
  font-size: 13px;
  color: #68796d;
}

.footer {
  margin-top: 25px;
  text-align: center;
  color: #859287;
  font-size: 12px;
}

@media(max-width: 1000px) {

  .grid {
    grid-template-columns: repeat(2, 1fr);
  }

}

@media(max-width: 650px) {

  .sidebar {
    position: relative;
    width: 100%;
    padding: 17px;
  }

  .nav {
    display: none;
  }

  .main {
    margin-left: 0;
    padding: 18px;
  }

  .grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }

  .card {
    padding: 15px;
  }

  .value {
    font-size: 24px;
  }

  .section {
    grid-template-columns: 1fr;
  }

  h1 {
    font-size: 21px;
  }

}

@media(max-width: 380px) {

  .grid {
    grid-template-columns: 1fr;
  }

}

</style>

</head>

<body>

<div class="sidebar">

  <div class="logo">
    KHET<span>MITRA</span>
  </div>

  <div class="tagline">
    SMART AGRICULTURE SYSTEM
  </div>

  <div class="nav">

    <div class="nav-item">
      ▣ Dashboard
    </div>

    <div class="nav-item">
      ◉ Sensor Monitoring
    </div>

    <div class="nav-item">
      ▤ System Information
    </div>

  </div>

</div>

<div class="main">

  <div class="topbar">

    <div>

      <h1>Farm Overview</h1>

      <div class="subtitle">
        Smart Agriculture Monitoring Dashboard
      </div>

    </div>

    <div class="connection" id="connection">
      ● CONNECTING
    </div>

  </div>

  <!-- SENSOR CARDS -->

  <div class="grid">

    <div class="card">

      <div class="icon">💧</div>

      <div class="card-title">
        SOIL MOISTURE
      </div>

      <div class="value">
        <span id="soil">--</span>
        <span class="unit">%</span>
      </div>

      <div class="progress">
        <div class="progress-bar"
        id="soilBar"></div>
      </div>

      <div class="description" id="soilStatus">
        Waiting for sensor
      </div>

    </div>

    <div class="card">

      <div class="icon">🌡️</div>

      <div class="card-title">
        TEMPERATURE
      </div>

      <div class="value">
        <span id="temp">--</span>
        <span class="unit">°C</span>
      </div>

      <div class="description">
        DHT11 Temperature Sensor
      </div>

    </div>

    <div class="card">

      <div class="icon">☁️</div>

      <div class="card-title">
        AIR HUMIDITY
      </div>

      <div class="value">
        <span id="humidity">--</span>
        <span class="unit">%</span>
      </div>

      <div class="description">
        DHT11 Humidity Sensor
      </div>

    </div>

    <div class="card">

      <div class="icon">🚨</div>

      <div class="card-title">
        MOVEMENT DETECTION
      </div>

      <div class="value"
      style="font-size:20px"
      id="movement">

        WAITING

      </div>

      <div class="description">
        PIR Motion Sensor
      </div>

    </div>

  </div>

  <!-- LOWER SECTION -->

  <div class="section">

    <div class="card">

      <h3>Soil Moisture Monitoring</h3>

      <div class="description">
        Recent readings from soil sensor
      </div>

      <div class="chart">

        <canvas id="chart"></canvas>

      </div>

    </div>

    <div class="card">

      <h3>System Information</h3>

      <div class="info">

        <div>
          Device: ESP32
        </div>

        <div>
          Soil Raw: <span id="raw">--</span>
        </div>

        <div>
          PIR Status: <span id="pir">--</span>
        </div>

        <div>
          Sensor: <span id="sensorStatus">--</span>
        </div>

        <div>
          Last Update: <span id="updated">--</span>
        </div>

      </div>

    </div>

  </div>

  <div class="footer">

    KHETMITRA © Smart Agriculture Monitoring System

  </div>

</div>

<script>

// ===== CHART =====

const canvas = document.getElementById("chart");

const ctx = canvas.getContext("2d");

let history = [];

function drawChart() {

  const w = canvas.width =
    canvas.clientWidth * window.devicePixelRatio;

  const h = canvas.height =
    canvas.clientHeight * window.devicePixelRatio;

  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = "#e5eee7";
  ctx.lineWidth = 1;

  for (let i = 1; i <= 4; i++) {

    let y = h - (i / 4) * h;

    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

  }

  if (history.length < 2) return;

  ctx.beginPath();

  history.forEach((value, i) => {

    let x = (i / 19) * w;
    let y = h - (value / 100) * h;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }

  });

  ctx.strokeStyle = "#2389c9";
  ctx.lineWidth = 3;
  ctx.stroke();

}

window.addEventListener("resize", drawChart);

// ===== UPDATE DASHBOARD =====

async function updateDashboard() {

  try {

    const response = await fetch("/data");

    if (!response.ok) throw new Error("Server error");

    const data = await response.json();

    document.getElementById("connection").innerText =
      "● CONNECTED";

    document.getElementById("soil").innerText =
      data.soilMoisture;

    document.getElementById("soilBar").style.width =
      data.soilMoisture + "%";

    let soilText = "Moderate";

    if (data.soilMoisture < 30) {
      soilText = "Low moisture";
    } else if (data.soilMoisture >= 60) {
      soilText = "High moisture";
    }

    document.getElementById("soilStatus").innerText =
      soilText;

    document.getElementById("temp").innerText =
      data.temperature === null ? "ERROR" : data.temperature;

    document.getElementById("humidity").innerText =
      data.humidity === null ? "ERROR" : data.humidity;

    document.getElementById("movement").innerText =
      data.movement;

    document.getElementById("raw").innerText =
      data.soilRaw;

    document.getElementById("pir").innerText =
      data.pirValue;

    document.getElementById("sensorStatus").innerText =
      data.pirReady ? "READY" : "CALIBRATING";

    document.getElementById("updated").innerText =
      new Date().toLocaleTimeString();

    history.push(data.soilMoisture);

    if (history.length > 20) {
      history.shift();
    }

    drawChart();

  }

  catch(error) {

    document.getElementById("connection").innerText =
      "● DISCONNECTED";

  }

}

updateDashboard();

setInterval(updateDashboard, 2000);

</script>

</body>

</html>

)rawliteral";

// =====================================
// WEB SERVER ROUTES
// =====================================

void handleRoot() {

  server.send_P(
    200,
    "text/html",
    webpage
  );

}

void handleData() {

  String tempValue = isnan(temperature)
    ? "null"
    : String(temperature, 1);

  String humidityValue = isnan(humidity)
    ? "null"
    : String(humidity, 1);

  String movement = "CALIBRATING";

  if (pirReady) {

    movement = pirValue == HIGH
      ? "MOVEMENT DETECTED"
      : "NO MOVEMENT";

  }

  String json = "{";

  json += "\"soilRaw\":" + String(soilRaw) + ",";

  json += "\"soilMoisture\":" + String(soilMoisture) + ",";

  json += "\"temperature\":" + tempValue + ",";

  json += "\"humidity\":" + humidityValue + ",";

  json += "\"pirValue\":" + String(pirValue) + ",";

  json += "\"movement\":\"" + movement + "\",";

  json += "\"pirReady\":";
  json += pirReady ? "true" : "false";

  json += "}";

  server.send(
    200,
    "application/json",
    json
  );

}

// =====================================
// SEND ONE READING TO THE CLOUD
// =====================================

void sendToCloud() {

  if (WiFi.status() != WL_CONNECTED) return;

  if (String(DEVICE_KEY) == "PASTE_DEVICE_KEY_HERE") {

    if (!warnedNoKey) {
      Serial.println("CLOUD: set DEVICE_KEY first (see README).");
      warnedNoKey = true;
    }
    return;

  }

  WiFiClientSecure client;
  client.setInsecure();   // skips the certificate check: fine for a prototype

  HTTPClient http;
  http.setTimeout(5000);

  if (!http.begin(client, INGEST_URL)) {
    Serial.println("CLOUD: could not start request");
    return;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_KEY);

  String tempValue = isnan(temperature) ? "null" : String(temperature, 1);
  String humidityValue = isnan(humidity) ? "null" : String(humidity, 1);
  bool motionNow = pirReady && pirValue == HIGH;

  String body = "{";
  body += "\"deviceId\":\"AS-01\",";
  body += "\"soilRaw\":" + String(soilRaw) + ",";
  body += "\"soilMoisture\":" + String(soilMoisture) + ",";
  body += "\"temperature\":" + tempValue + ",";
  body += "\"humidity\":" + humidityValue + ",";
  body += "\"motion\":" + String(motionNow ? 1 : 0) + ",";
  body += "\"pirReady\":";
  body += pirReady ? "true" : "false";
  body += "}";

  int code = http.POST(body);

  Serial.print("CLOUD: HTTP ");
  Serial.println(code);   // 200 = saved, 401 = wrong DEVICE_KEY, negative = no internet

  http.end();

}

// =====================================
// SETUP
// =====================================

void setup() {

  Serial.begin(115200);

  analogReadResolution(12);

  pinMode(PIR_PIN, INPUT);

  dht.begin();

  startTime = millis();

  Serial.println();
  Serial.println("================================");
  Serial.println("     KHETMITRA SYSTEM");
  Serial.println("================================");

  WiFi.mode(WIFI_STA);

  WiFi.begin(ssid, password);

  Serial.print("Connecting to WiFi");

  unsigned long wifiStart = millis();

  while (
    WiFi.status() != WL_CONNECTED &&
    millis() - wifiStart < 20000
  ) {

    delay(500);

    Serial.print(".");

  }

  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("WIFI CONNECTED");

    Serial.print("IP ADDRESS: ");

    Serial.println(WiFi.localIP());

  } else {

    Serial.println("WIFI CONNECTION FAILED");

  }

  server.on("/", handleRoot);

  server.on("/data", handleData);

  server.begin();

  Serial.println("WEB SERVER STARTED");

}

// =====================================
// MAIN LOOP
// =====================================

void loop() {

  server.handleClient();

  // RECONNECT IF WIFI DROPPED
  if (
    WiFi.status() != WL_CONNECTED &&
    millis() - lastWifiTry >= 15000
  ) {

    lastWifiTry = millis();

    Serial.println("WiFi lost. Reconnecting...");

    WiFi.disconnect();

    WiFi.begin(ssid, password);

  }

  // PIR SENSOR
  pirValue = digitalRead(PIR_PIN);

  if (
    !pirReady &&
    millis() - startTime >= 60000
  ) {

    pirReady = true;

    Serial.println("PIR CALIBRATION COMPLETE");

  }

  // SENSOR UPDATE EVERY 2 SECONDS

  if (millis() - lastRead >= 2000) {

    lastRead = millis();

    soilRaw = getAverageSoilRaw();

    soilMoisture =
      calculateMoisture(soilRaw);

    temperature = dht.readTemperature();

    humidity = dht.readHumidity();

    haveReading = true;

    Serial.println();
    Serial.println("===== KHETMITRA DATA =====");

    Serial.print("Soil Moisture: ");
    Serial.print(soilMoisture);
    Serial.println("%");

    Serial.print("Temperature: ");
    Serial.println(temperature);

    Serial.print("Humidity: ");
    Serial.println(humidity);

    Serial.print("Movement: ");

    if (!pirReady) {

      Serial.println("CALIBRATING");

    } else if (pirValue == HIGH) {

      Serial.println("MOVEMENT DETECTED");

    } else {

      Serial.println("NO MOVEMENT");

    }

  }

  // SEND TO THE DASHBOARD: every 15 s, and at once when movement starts
  bool motionNow = pirReady && pirValue == HIGH;

  if (
    haveReading &&
    (
      millis() - lastCloudSend >= CLOUD_INTERVAL_MS ||
      (motionNow && !lastMotionSent)
    )
  ) {

    lastCloudSend = millis();

    sendToCloud();

  }

  lastMotionSent = motionNow;

  server.handleClient();

}
