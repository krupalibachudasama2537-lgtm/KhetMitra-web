# KhetMitra station firmware (ESP32)

`khetmitra_firmware_cloud/khetmitra_firmware_cloud.ino` is the teammates' sketch plus one thing: it sends every reading
to the dashboard (`/api/ingest`). Everything it did before still works (OLED-free local web page at the board's IP, `/data`).

## What it measures
| Sensor | Pin | Dashboard shows |
|---|---|---|
| Soil moisture (analog) | 34 | Soil moisture |
| DHT11 | 4 | Air temp, Air humidity (DHT11 measures **air**, not soil) |
| PIR | 14 | Movement alert |

## Before flashing (on your own computer, never commit these two)
1. `ssid` and `password`: your WiFi. Use a **2.4 GHz** network or a phone hotspot (the ESP32 cannot use 5 GHz).
2. `DEVICE_KEY`: the same text as `DEVICE_KEY` in the Vercel project settings.

Libraries: the same as before (DHT sensor library + Adafruit Unified Sensor). `HTTPClient` and `WiFiClientSecure` come with the ESP32 board package.

## Check that it works
Open Serial Monitor at 115200. Every 15 seconds you should see `CLOUD: HTTP 200`.

| Serial says | Meaning |
|---|---|
| `CLOUD: HTTP 200` | Saved. The dashboard shows "Live sensors" within about 10 seconds |
| `CLOUD: HTTP 401` | `DEVICE_KEY` in the sketch differs from the one in Vercel |
| `CLOUD: HTTP 503` | `DEVICE_KEY` is not set in Vercel yet (set it, then redeploy) |
| `CLOUD: HTTP 502` | Redis is not connected in Vercel |
| `CLOUD: HTTP -1` or another negative number | The board has no internet (hotspot without data, wrong password) |
| `CLOUD: set DEVICE_KEY first` | `DEVICE_KEY` still says `PASTE_DEVICE_KEY_HERE` |

## Redis usage
About 10 Redis commands a minute while the station runs (about 14,000 a day). The free plan has a monthly limit,
so switch the station off when it is not needed and look at the Usage page in Upstash now and then.
