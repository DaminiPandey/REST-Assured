import { env } from "../providers/locals";

const Config = {
  APP_PORT: env("APP_PORT", 4000),
  JWT_SECRET_KEY: env("JWT_SECRET_KEY", "secret"),
  JWT_EXPIRES_IN: env("JWT_EXPIRES_IN", "1d"),
  HASURA_GRAPHQL_URL: env(
    "HASURA_GRAPHQL_URL",
    "http://localhost:8080/v1/graphql"
  ),
  HASURA_GRAPHQL_ADMIN_SECRET: env("HASURA_GRAPHQL_ADMIN_SECRET", "secret"),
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
