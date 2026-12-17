import { ChatCompletionMessageParam } from "openai/resources";
import { toModelName } from "../ai/outputs";

export const prismaModelsMessages = (
  appDescription: string,
  schemas: Array<{ schemaName: string }>
): ChatCompletionMessageParam[] => [
  {
    role: "system",
    content:
      "You write Prisma schema files for PostgreSQL. You reply only with JSON in the requested format.",
  },
  {
    role: "user",
    content: `Write the Prisma models for this application.

Application description: "${appDescription}"

Schemas, with their attributes:
${JSON.stringify(schemas, null, 2)}

Rules:
- Return only model blocks in "models". The generator and datasource blocks (PostgreSQL) are added for you.
- Write exactly one model per schema, named: ${schemas
      .map((s) => `${s.schemaName} -> ${toModelName(s.schemaName)}`)
      .join(", ")}.
- Keep every attribute, with the same field names.
- id is \`Int @id @default(autoincrement())\`.
- Map types: string -> String, text -> String, int -> Int, float -> Float, boolean -> Boolean, datetime -> DateTime, json -> Json.
- Fields with required: false are optional (\`?\`). Fields with unique: true get \`@unique\`.
- For an attribute with references, add the relation field and the back-relation list on the referenced model, using @relation(fields: [...], references: [id]).
- Add \`createdAt DateTime @default(now())\` and \`updatedAt DateTime @updatedAt\` to every model.
- The result must pass \`prisma validate\`.`,
  },
];
