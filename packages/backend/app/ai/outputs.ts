import { z } from "zod";

/**
 * Response shapes for each AI step, plus the checks a JSON schema can't
 * express. Shapes stay simple (see OpenAIService.structured); rules live in
 * the check functions so their messages can be fed back to the model.
 */

export const MIN_SCHEMAS = 3;
export const MAX_SCHEMAS = 10;

/**
 * Entity names become a folder name, a URL path and a Prisma model name
 * (capitalised), so they must be valid in all three.
 */
const ENTITY_NAME = /^[a-z][a-zA-Z0-9]*$/;
const FIELD_NAME = /^[a-z][a-zA-Z0-9]*$/;

export const ATTRIBUTE_TYPES = [
  "string",
  "text",
  "int",
  "float",
  "boolean",
  "datetime",
  "json",
] as const;

const duplicates = (values: string[]) =>
  [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];

// ---------------------------------------------------------------------------
// Step 1: draft schemas (the list of entities)

export const DraftSchemasOutput = z.object({
  schemas: z.array(
    z.object({
      schemaName: z
        .string()
        .describe("Singular lowerCamelCase entity name, e.g. orderItem"),
      description: z.string().describe("One sentence on what it stores"),
    })
  ),
});
export type DraftSchemasOutput = z.infer<typeof DraftSchemasOutput>;

export const checkDraftSchemas = (output: DraftSchemasOutput): string[] => {
  const issues: string[] = [];
  const names = output.schemas.map((s) => s.schemaName);

  if (names.length < MIN_SCHEMAS || names.length > MAX_SCHEMAS) {
    issues.push(
      `return between ${MIN_SCHEMAS} and ${MAX_SCHEMAS} schemas (got ${names.length})`
    );
  }

  [...new Set(names)]
    .filter((name) => !ENTITY_NAME.test(name))
    .forEach((name) =>
      issues.push(
        `schemaName "${name}" must be lowerCamelCase letters and digits only, starting with a lowercase letter (no slashes, hyphens or spaces)`
      )
    );

  duplicates(names).forEach((name) =>
    issues.push(`schemaName "${name}" is used more than once`)
  );

  output.schemas
    .filter((s) => !s.description.trim())
    .forEach((s) => issues.push(`schema "${s.schemaName}" needs a description`));

  return issues;
};

// ---------------------------------------------------------------------------
// Step 2: attributes for each schema

export const SchemaAttributesOutput = z.object({
  schemas: z.array(
    z.object({
      schemaName: z.string(),
      description: z.string(),
      attributes: z.array(
        z.object({
          name: z.string().describe("lowerCamelCase field name"),
          type: z.enum(ATTRIBUTE_TYPES),
          required: z.boolean(),
          unique: z.boolean(),
          references: z
            .string()
            .nullable()
            .describe(
              "For a foreign key (an int field such as userId), the schemaName it points to; otherwise null"
            ),
          description: z.string(),
        })
      ),
    })
  ),
});
export type SchemaAttributesOutput = z.infer<typeof SchemaAttributesOutput>;

export const checkSchemaAttributes =
  (expectedNames: string[]) =>
  (output: SchemaAttributesOutput): string[] => {
    const issues: string[] = [];
    const names = output.schemas.map((s) => s.schemaName);

    expectedNames
      .filter((name) => !names.includes(name))
      .forEach((name) => issues.push(`schema "${name}" is missing`));

    names
      .filter((name) => !expectedNames.includes(name))
      .forEach((name) =>
        issues.push(
          `schema "${name}" was not requested; use exactly these schemaNames: ${expectedNames.join(
            ", "
          )}`
        )
      );

    duplicates(names).forEach((name) =>
      issues.push(`schema "${name}" appears more than once`)
    );

    for (const schema of output.schemas) {
      const where = `schema "${schema.schemaName}"`;
      const attrNames = schema.attributes.map((a) => a.name);

      const id = schema.attributes.find((a) => a.name === "id");
      if (!id) {
        issues.push(`${where} needs an "id" attribute`);
      } else if (id.type !== "int") {
        issues.push(`${where}: the "id" attribute must have type "int"`);
      }

      attrNames
        .filter((name) => !FIELD_NAME.test(name))
        .forEach((name) =>
          issues.push(
            `${where}: attribute "${name}" must be lowerCamelCase letters and digits only`
          )
        );

      duplicates(attrNames).forEach((name) =>
        issues.push(`${where}: attribute "${name}" is defined more than once`)
      );

      for (const attr of schema.attributes) {
        if (attr.references === null) continue;

        if (!expectedNames.includes(attr.references)) {
          issues.push(
            `${where}: attribute "${attr.name}" references unknown schema "${attr.references}"`
          );
        }
        if (attr.type !== "int") {
          issues.push(
            `${where}: foreign key "${attr.name}" must have type "int" to match the referenced id`
          );
        }
      }
    }

    return issues;
  };

// ---------------------------------------------------------------------------
// Steps 3 and 4: generated code

export const PrismaModelsOutput = z.object({
  models: z
    .string()
    .describe(
      "Only the Prisma model blocks, without the generator or datasource blocks"
    ),
});
export type PrismaModelsOutput = z.infer<typeof PrismaModelsOutput>;

export const HandlerCodeOutput = z.object({
  code: z.string().describe("The complete TypeScript file"),
});
export type HandlerCodeOutput = z.infer<typeof HandlerCodeOutput>;

/** Prisma model name for a schemaName, e.g. orderItem -> OrderItem. */
export const toModelName = (schemaName: string) =>
  schemaName.charAt(0).toUpperCase() + schemaName.slice(1);
