import { ChatCompletionMessageParam } from "openai/resources";
import { toModelName } from "../ai/outputs";

const TASKS: Record<string, { method: string; task: string }> = {
  read: {
    method: "GET /<route>",
    task: "Return all records of the model as a JSON array.",
  },
  create: {
    method: "POST /<route>",
    task: "Create a record from req.body and return it as JSON with status 201. Only pass known fields to Prisma, and return 400 for missing required fields.",
  },
  update: {
    method: "PUT /<route>/:id",
    task: "Update the record whose id is req.params.id (convert it with Number()) from req.body, and return it as JSON. Return 400 for a non-numeric id and 404 if the record doesn't exist.",
  },
  delete: {
    method: "DELETE /<route>/:id",
    task: "Delete the record whose id is req.params.id (convert it with Number()) and return it as JSON. Return 400 for a non-numeric id and 404 if the record doesn't exist.",
  },
};

const BOILERPLATE = `import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function (req, res) {
  try {
    // business logic
  } catch (error: any) {
    // handle error: respond with a status code and { error: message }
  } finally {
    await prisma.$disconnect();
  }
}`;

const getEndpointMessages = (
  appDescription: string,
  prismaSchema: string,
  schemaName: string,
  operation: string
): ChatCompletionMessageParam[] => {
  const spec = TASKS[operation];

  if (!spec) {
    throw new Error(`Unknown operation "${operation}"`);
  }

  return [
    {
      role: "system",
      content:
        "You write Express request handlers in TypeScript that use Prisma. You reply only with JSON in the requested format.",
    },
    {
      role: "user",
      content: `Write the "${operation}" handler for the ${toModelName(
        schemaName
      )} model. It serves ${spec.method.replace("<route>", schemaName)}.

Application description: "${appDescription}"

Prisma schema:
${prismaSchema}

Task: ${spec.task}

Put the complete file in "code", based on this boilerplate:

${BOILERPLATE}

Rules:
- Access the model with prisma.${schemaName}.
- Keep the default export an async function taking (req, res).
- Import only from '@prisma/client'. Don't create an Express app or call listen().
- Return plain TypeScript with no markdown code fences.`,
    },
  ];
};

export default getEndpointMessages;
