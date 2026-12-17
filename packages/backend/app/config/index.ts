import { env } from "../providers/locals";

/**
 * Secrets that were once committed to this repo, now public. Refuse them.
 */
const PUBLISHED_SECRETS = [
  "secret",
  "admin-secret",
  "jeetenge_hum_hum_hi_jeetenge_qwertyuiopasdfghjklzxcvbnm",
];

const requireSecret = (key: string, minLength = 1): string => {
  const value = env(key);
  const problem = !value
    ? "is not set"
    : PUBLISHED_SECRETS.includes(value) || /^change-me/.test(value)
    ? "is a placeholder or a publicly known value"
    : value.length < minLength
    ? `must be at least ${minLength} characters`
    : null;

  if (problem) {
    throw new Error(
      `${key} ${problem}. Set it in the root .env (see .env.example); generate one with: openssl rand -hex 32`
    );
  }

  return value;
};

const Config = {
  APP_PORT: env("APP_PORT", 4000),
  // HS256 keys shorter than 32 characters are rejected by Hasura.
  JWT_SECRET_KEY: requireSecret("JWT_SECRET_KEY", 32),
  JWT_EXPIRES_IN: env("JWT_EXPIRES_IN", "1d"),
  HASURA_GRAPHQL_URL: env(
    "HASURA_GRAPHQL_URL",
    "http://localhost:8080/v1/graphql"
  ),
  HASURA_GRAPHQL_ADMIN_SECRET: requireSecret("HASURA_GRAPHQL_ADMIN_SECRET"),
  OPENAI_SECRET_KEY: env("OPENAI_SECRET_KEY"),
  // Must support structured outputs (json_schema response format).
  OPENAI_MODEL: env("OPENAI_MODEL", "gpt-4o"),
  // Network-level retries (rate limits, timeouts, 5xx), handled by the SDK.
  OPENAI_MAX_RETRIES: Number(env("OPENAI_MAX_RETRIES", 3)),
  OPENAI_TIMEOUT_MS: Number(env("OPENAI_TIMEOUT_MS", 120000)),
  // Attempts per task when the output fails validation.
  LLM_MAX_ATTEMPTS: Number(env("LLM_MAX_ATTEMPTS", 3)),
};

export default Config;
