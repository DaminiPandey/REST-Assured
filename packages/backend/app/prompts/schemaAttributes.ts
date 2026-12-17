import { ChatCompletionMessageParam } from "openai/resources";
import { ATTRIBUTE_TYPES } from "../ai/outputs";

export const schemaAttributesMessages = (
  appDescription: string,
  draftSchemas: unknown
): ChatCompletionMessageParam[] => [
  {
    role: "system",
    content:
      "You design database tables for REST APIs. You reply only with JSON in the requested format.",
  },
  {
    role: "user",
    content: `Define the attributes (fields) of each schema for this application.

Application description: "${appDescription}"

Schemas:
${JSON.stringify(draftSchemas, null, 2)}

Rules:
- Return exactly these schemas, using the same schemaName values, and no others.
- Every schema has an "id" attribute of type "int"; it is the primary key.
- Attribute names are lowerCamelCase identifiers: letters and digits only.
- type is one of: ${ATTRIBUTE_TYPES.join(", ")}. Use "text" for long text and "datetime" for dates and times.
- For a relationship, add a foreign key attribute of type "int" named after the target (for example "userId") and set references to the target schemaName. Set references to null for every other attribute.
- required is true when a record can't exist without the value; unique is true for values such as emails or slugs.
- Don't add createdAt or updatedAt; they are added automatically.`,
  },
];
