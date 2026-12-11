import type { Request } from 'express';

interface AuthIdentity {
  _id: string;
  nom?: string;
  prenom?: string;
  postNom?: string;
  identifier?: string;
  role: 'admin' | 'administration' | 'commercial' | 'kitireceveur' | 'shop_manager' | 'technician';
  zone?: string;
  shopId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthIdentity;
    }
  }

  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV?: 'development' | 'test' | 'production';
      PORT?: string;
      MONGO_URI?: string;
      JWT_SECRET?: string;
      ORANGE_ENERGY_API_URL?: string;
      IA_API_URL?: string;
      IA_API_ENDPOINT?: string;
      BREVO_API_KEY?: string;
      BREVO_SENDER_EMAIL?: string;
      SMTP_FROM?: string;
      IOT_API_KEY?: string;
      IOT_AUTH_REQUIRED?: string;
      STREAM_API_KEY?: string;
      STREAM_API_SECRET?: string;
      MQTT_PORT?: string;
      MQTT_USER?: string;
      MQTT_PASS?: string;
      SWAGGER_ENABLED?: string;
      BACKEND_URL?: string;
    }
  }
}

export type AuthenticatedRequest = Request & { user: AuthIdentity };
export {};
