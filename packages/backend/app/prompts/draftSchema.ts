import { ChatCompletionMessageParam } from "openai/resources";
import { MAX_SCHEMAS, MIN_SCHEMAS } from "../ai/outputs";

const SYSTEM =
  "You design data models for REST APIs. You reply only with JSON in the requested format.";

const rules = `Rules:
- Return between ${MIN_SCHEMAS} and ${MAX_SCHEMAS} schemas, each a core entity the application stores.
- schemaName is a singular lowerCamelCase identifier: letters and digits only, starting with a lowercase letter (for example "user", "orderItem"). No slashes, hyphens, spaces or "Schema" suffix.
- Each description is one concise sentence on what the entity stores.
- Every schemaName is unique.`;

export const draftSchemaMessages = (
  appDescription: string
): ChatCompletionMessageParam[] => [
  { role: "system", content: SYSTEM },
  {
    role: "user",
    content: `List the data schemas (entities) for this application.

Application description: "${appDescription}"

${rules}`,
  },
];

export const reviseDraftSchemaMessages = (
  appDescription: string,
  previousSchemas: unknown,
  feedback: string
): ChatCompletionMessageParam[] => [
  { role: "system", content: SYSTEM },
  {
    role: "user",
    content: `Revise the data schemas (entities) for this application based on the user's feedback.

Application description: "${appDescription}"

Current schemas:
${JSON.stringify(previousSchemas, null, 2)}

User feedback: "${feedback}"

Return the full revised list, not only the changes.

${rules}`,
  },
];
