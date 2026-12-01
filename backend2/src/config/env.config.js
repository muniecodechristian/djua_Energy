import 'dotenv/config';

const cleanEnvUrl = (val, fallback) =>
  (val || fallback).trim().replace(/^['"]+|['"]+$/g, '');

const legacyGmailSmtp = Boolean(process.env.SMTP_APP_PASSWORD && !process.env.SMTP_HOST);
const smtpPort = parseInt(process.env.SMTP_PORT, 10) || (legacyGmailSmtp ? 465 : 2525);

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/djua_energy',
  jwtSecret: process.env.JWT_SECRET || 'super_secret_fallback_djua_energy_2026_key_senior_grade_protection',
  orangeEnergyApiUrl: cleanEnvUrl(process.env.ORANGE_ENERGY_API_URL, 'https://orangeenergyapi.vercel.app'),

  // URL de l'API externe d'IA (fournie par votre collègue)
  // Ex: https://djua-energy-data-ai.onrender.com
  iaApiUrl: cleanEnvUrl(process.env.IA_API_URL, 'https://djua-energy-data-ai.onrender.com'),
  iaApiEndpoint: process.env.IA_API_ENDPOINT || '/ai/chat',
  smtp: {
    host: (process.env.SMTP_HOST || (legacyGmailSmtp ? 'smtp.gmail.com' : 'smtp-relay.brevo.com')).trim(),
    port: smtpPort,
    secure: process.env.SMTP_SECURE === undefined
      ? smtpPort === 465
      : process.env.SMTP_SECURE.toLowerCase() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    password: (process.env.SMTP_PASS || process.env.SMTP_APP_PASSWORD || '').trim().replace(/\s+/g, ''),
    from: (process.env.SMTP_FROM || process.env.SMTP_USER || '').trim(),
  },
  iot: {
    apiKey: process.env.IOT_API_KEY || '',
    authRequired: process.env.IOT_AUTH_REQUIRED !== 'false',
  },
  stream: {
    apiKey: process.env.STREAM_API_KEY || '',
    apiSecret: process.env.STREAM_API_SECRET || '',
  },

  mqtt: {
    port: parseInt(process.env.MQTT_PORT, 10) || 1883,
    username: process.env.MQTT_USER ?? 'djua_device',
    password: process.env.MQTT_PASS ?? 'djua_pass_2026',
    clientId: 'DjuaExpressBackend_Listener',
    get brokerUrl() {
      return `mqtt://127.0.0.1:${this.port}`;
    },
  },


  topics: {
    subscribe: 'djua/+/+',
  },


  history: {
    maxTelemetry: 100,
    maxAlerts: 100,
  },
};

export default config;