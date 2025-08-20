import * as dotenv from 'dotenv';

// Load environment variables from a .env file in development only.  In production
// environments the container should receive variables via secrets injection.
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

export interface DatabaseConfig {
  connectionString: string;
  ssl: boolean;
}

export interface JwtConfig {
  accessTokenTTL: string; // e.g. '15m'
  refreshTokenTTL: string; // e.g. '7d'
  signingKey: string;
}

export interface AppConfig {
  port: number;
  pepper: string;
  dek: string;
  jwt: JwtConfig;
  database: DatabaseConfig;
}

/**
 * Returns the application configuration from environment variables.  Throws
 * descriptive errors if required variables are missing.  Secrets should be
 * injected into the environment at runtime via a secrets manager; they are
 * never committed to source control.
 */
export function getConfig(): AppConfig {
  const required = [
    'PEPPER',
    'DATA_ENCRYPTION_KEY',
    'DB_CONNECTION_STRING',
    'JWT_SIGNING_KEY',
  ];
  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Missing required environment variable ${key}`);
    }
  }
  return {
    port: parseInt(process.env.PORT || '3000', 10),
    pepper: process.env.PEPPER!,
    dek: process.env.DATA_ENCRYPTION_KEY!,
    jwt: {
      accessTokenTTL: process.env.ACCESS_TOKEN_TTL || '15m',
      refreshTokenTTL: process.env.REFRESH_TOKEN_TTL || '7d',
      signingKey: process.env.JWT_SIGNING_KEY!,
    },
    database: {
      connectionString: process.env.DB_CONNECTION_STRING!,
      ssl: process.env.DB_SSL === 'true',
    },
  };
}