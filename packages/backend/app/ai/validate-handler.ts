import * as ts from "typescript";

const FILE_NAME = "handler.ts";
const ALLOWED_IMPORTS = ["@prisma/client"];

/**
 * Syntax and grammar errors (TS1xxx), such as unbalanced braces or `await`
 * outside an async function. Type errors are not reported: the generated
 * app's Prisma client types don't exist until it is deployed.
 */
const grammarErrors = (code: string): string[] => {
  const sourceFile = ts.createSourceFile(
    FILE_NAME,
    code,
    ts.ScriptTarget.ES2019,
    true,
    ts.ScriptKind.TS
  );

  const options: ts.CompilerOptions = {
    noLib: true,
    noResolve: true,
    types: [],
    target: ts.ScriptTarget.ES2019,
    module: ts.ModuleKind.CommonJS,
  };

  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name) => (name === FILE_NAME ? sourceFile : undefined);
  host.fileExists = (name) => name === FILE_NAME;
  host.readFile = (name) => (name === FILE_NAME ? code : undefined);

  const program = ts.createProgram([FILE_NAME], options, host);

  return [
    ...program.getSyntacticDiagnostics(sourceFile),
    ...program.getSemanticDiagnostics(sourceFile),
  ]
    .filter((d) => d.code >= 1000 && d.code < 2000)
    .map((d) => {
      const message = ts.flattenDiagnosticMessageText(d.messageText, "\n");
      if (d.start === undefined) return message;
      const { line, character } = sourceFile.getLineAndCharacterOfPosition(d.start);
      return `line ${line + 1}:${character + 1}: ${message}`;
    });
};

const hasModifier = (node: ts.Node, kind: ts.SyntaxKind) =>
  !!(ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === kind));

/** Finds the default export and reports whether it's an async function. */
const defaultExport = (
  sourceFile: ts.SourceFile
): "async" | "sync" | "other" | "missing" => {
  for (const statement of sourceFile.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      hasModifier(statement, ts.SyntaxKind.ExportKeyword) &&
      hasModifier(statement, ts.SyntaxKind.DefaultKeyword)
    ) {
      return hasModifier(statement, ts.SyntaxKind.AsyncKeyword) ? "async" : "sync";
    }

    if (ts.isExportAssignment(statement) && !statement.isExportEquals) {
      const expr = statement.expression;
      if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
        return hasModifier(expr, ts.SyntaxKind.AsyncKeyword) ? "async" : "sync";
      }
      return "other";
    }
  }
  return "missing";
};

/**
 * Checks a generated Express handler for one CRUD operation on one model.
 */
export const checkHandlerCode =
  ({ schemaName, operation }: { schemaName: string; operation: string }) =>
  ({ code }: { code: string }): string[] => {
    const issues: string[] = [];

    if (!code.trim()) return ["the code is empty"];

    if (/^\s*(```|''')/m.test(code)) {
      issues.push("return plain TypeScript without markdown code fences");
      return issues;
    }

    issues.push(...grammarErrors(code));

    const sourceFile = ts.createSourceFile(FILE_NAME, code, ts.ScriptTarget.ES2019, true);

    sourceFile.statements
      .filter(ts.isImportDeclaration)
      .map((s) => (s.moduleSpecifier as ts.StringLiteral).text)
      .filter((module) => !ALLOWED_IMPORTS.includes(module))
      .forEach((module) =>
        issues.push(`remove the import of "${module}"; only @prisma/client may be imported`)
      );

    if (/\brequire\s*\(/.test(code)) {
      issues.push("don't use require(); only import from @prisma/client");
    }

    switch (defaultExport(sourceFile)) {
      case "missing":
        issues.push("the file must have a default export: `export default async function (req, res) { ... }`");
        break;
      case "other":
        issues.push("the default export must be the request handler function itself");
        break;
      case "sync":
        issues.push("the default exported handler must be async: `export default async function (req, res)`");
        break;
    }

    if (!new RegExp(`\\bprisma\\.${schemaName}\\.`).test(code)) {
      issues.push(
        `use the Prisma client accessor for this model: prisma.${schemaName}`
      );
    }

    if ((operation === "update" || operation === "delete") && !/req\.params/.test(code)) {
      issues.push(`the ${operation} handler must read the record id from req.params.id`);
    }

    if (/\.listen\s*\(|express\s*\(\s*\)/.test(code)) {
      issues.push("don't create an Express app or server; only export the handler");
    }

    return issues;
  };
