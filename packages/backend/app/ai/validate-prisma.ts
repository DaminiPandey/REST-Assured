import { execFile } from "child_process";
import { mkdtemp, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { toModelName } from "./outputs";

/** Fixed header for every generated schema.prisma; the model only writes models. */
export const PRISMA_HEADER = `generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
`;

export const buildPrismaSchema = (models: string) =>
  `${PRISMA_HEADER}\n${models.trim()}\n`;

const stripAnsi = (text: string) => text.replace(/\u001b\[[0-9;]*m/g, "");

/**
 * Runs `prisma validate` on a schema file. Returns the error lines, or an
 * empty list if the schema is valid. Runs offline; no database is needed.
 */
const runPrismaValidate = async (schema: string): Promise<string[]> => {
  const dir = await mkdtemp(join(tmpdir(), "rest-assured-prisma-"));
  const file = join(dir, "schema.prisma");

  try {
    await writeFile(file, schema);

    const cli = require.resolve("prisma/build/index.js");

    return await new Promise<string[]>((resolve, reject) => {
      execFile(
        process.execPath,
        [cli, "validate", "--schema", file],
        {
          timeout: 60000,
          env: {
            ...process.env,
            DATABASE_URL: "postgresql://validate@localhost:5432/validate",
            PRISMA_HIDE_UPDATE_MESSAGE: "1",
            NO_COLOR: "1",
            FORCE_COLOR: "0",
          },
        },
        (error, stdout, stderr) => {
          if (!error) return resolve([]);

          // The CLI couldn't run at all: that's our problem, not the model's.
          if ((error as any).killed || typeof (error as any).code !== "number") {
            return reject(new Error(`prisma validate failed to run: ${error.message}`));
          }

          const output = stripAnsi(`${stderr}\n${stdout}`);
          const errors = output
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => /^error:/i.test(line))
            .map((line) => line.replace(/^error:\s*/i, ""))
            .filter((line) => !/^Prisma schema validation/i.test(line));

          resolve(
            errors.length
              ? errors
              : [output.trim().split("\n").slice(-15).join("\n")]
          );
        }
      );
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

/**
 * Checks generated Prisma models: the full file must pass `prisma validate`
 * and must define one model per schema.
 */
export const checkPrismaModels =
  (schemaNames: string[]) =>
  async ({ models }: { models: string }): Promise<string[]> => {
    const issues: string[] = [];

    if (/^\s*(generator|datasource)\s+\w+\s*\{/m.test(models)) {
      issues.push(
        "return only model blocks; the generator and datasource blocks are added automatically"
      );
      return issues;
    }

    const defined = [...models.matchAll(/^\s*model\s+(\w+)\s*\{/gm)].map(
      (m) => m[1]
    );

    schemaNames
      .map(toModelName)
      .filter((model) => !defined.includes(model))
      .forEach((model) => issues.push(`model "${model}" is missing`));

    const prismaErrors = await runPrismaValidate(buildPrismaSchema(models));
    prismaErrors.forEach((error) => issues.push(`prisma validate: ${error}`));

    return issues;
  };
