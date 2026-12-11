import 'dotenv/config';

const cleanEnvUrl = (value: string | undefined, fallback: string): string =>
  (value || fallback).trim().replace(/^['"]+|['"]+$/g, '');

const parsePort = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const config = {
  port: parsePort(process.env['PORT'], 5000),
  mongoUri: process.env['MONGO_URI'] || 'mongodb://localhost:27017/djua_energy',
  jwtSecret: process.env['JWT_SECRET'] || 'super_secret_fallback_djua_energy_2026_key_senior_grade_protection',
  orangeEnergyApiUrl: cleanEnvUrl(process.env['ORANGE_ENERGY_API_URL'], 'https://orangeenergyapi.vercel.app'),
  iaApiUrl: cleanEnvUrl(process.env['IA_API_URL'], 'https://djua-energy-data-ai.onrender.com'),
  iaApiEndpoint: process.env['IA_API_ENDPOINT'] || '/ai/chat',
  brevo: {
    apiKey: (process.env['BREVO_API_KEY'] || '').trim(),
    senderEmail: (process.env['BREVO_SENDER_EMAIL'] || process.env['SMTP_FROM'] || '').trim(),
  },
  iot: {
    apiKey: process.env['IOT_API_KEY'] || '',
    authRequired: process.env['IOT_AUTH_REQUIRED'] !== 'false',
  },
  stream: {
    apiKey: process.env['STREAM_API_KEY'] || '',
    apiSecret: process.env['STREAM_API_SECRET'] || '',
  },
  mqtt: {
    port: parsePort(process.env['MQTT_PORT'], 1883),
    username: process.env['MQTT_USER'] ?? 'djua_device',
    password: process.env['MQTT_PASS'] ?? 'djua_pass_2026',
    clientId: 'DjuaExpressBackend_Listener',
    get brokerUrl(): string {
      return `mqtt://127.0.0.1:${String(this.port)}`;
    },
  },
  topics: { subscribe: 'djua/+/+' },
  history: { maxTelemetry: 100, maxAlerts: 100 },
};

export default config;