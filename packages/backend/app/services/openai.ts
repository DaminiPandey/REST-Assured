import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { ChatCompletionMessageParam } from "openai/resources";
import { z } from "zod";
import Config from "../config";

/**
 * Checks a parsed model response and returns a list of problems, or an empty
 * list when the response is acceptable. Problems are sent back to the model,
 * so write them as instructions it can act on.
 */
export type OutputCheck<T> = (output: T) => string[] | Promise<string[]>;

/** Thrown when the model's output is still invalid after every attempt. */
export class LLMOutputError extends Error {
  constructor(
    public readonly task: string,
    public readonly attempts: number,
    public readonly issues: string[]
  ) {
    super(
      `AI output for "${task}" failed validation after ${attempts} attempt(s): ${issues
        .slice(0, 5)
        .join("; ")}`
    );
    this.name = "LLMOutputError";
  }
}

const formatZodIssues = (error: z.ZodError) =>
  error.issues.map(
    (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`
  );

class OpenAIService {
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: Config.OPENAI_SECRET_KEY,
      // The SDK retries rate limits, timeouts and 5xx errors with backoff.
      maxRetries: Config.OPENAI_MAX_RETRIES,
      timeout: Config.OPENAI_TIMEOUT_MS,
    });
  }

  /** Free-form chat completion. Prefer `structured` for anything you parse. */
  public async prompt(data: Array<ChatCompletionMessageParam>) {
    return await this.openai.chat.completions.create({
      model: Config.OPENAI_MODEL,
      messages: data,
    });
  }

  /**
   * Gets a response that matches `schema`, using OpenAI structured outputs.
   *
   * The response is then checked with `schema` and with `check` (for rules a
   * JSON schema can't express, such as "names must be unique" or "this Prisma
   * file must compile"). If anything fails, the problems are sent back to the
   * model and it tries again, up to `maxAttempts` times in total.
   *
   * Keep `schema` to plain objects, arrays, strings, numbers, booleans, enums
   * and nullable fields; put length limits, patterns and cross-field rules in
   * `check`, because strict structured outputs reject many JSON schema
   * keywords.
   */
  public async structured<T>({
    task,
    schema,
    messages,
    check,
    maxAttempts = Config.LLM_MAX_ATTEMPTS,
  }: {
    task: string;
    schema: z.ZodType<T>;
    messages: Array<ChatCompletionMessageParam>;
    check?: OutputCheck<T>;
    maxAttempts?: number;
  }): Promise<T> {
    const conversation: ChatCompletionMessageParam[] = [...messages];
    const responseFormat = zodResponseFormat(schema, task.replace(/\W+/g, "_"));
    let issues: string[] = [];

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const completion = await this.openai.chat.completions.create({
        model: Config.OPENAI_MODEL,
        messages: conversation,
        response_format: responseFormat,
      });

      const choice = completion.choices[0];
      const content = choice?.message?.content ?? "";

      if (choice?.message?.refusal) {
        // A refusal won't change on retry, so stop here.
        throw new LLMOutputError(task, attempt, [
          `the model refused: ${choice.message.refusal}`,
        ]);
      }

      issues = [];

      if (choice?.finish_reason === "length") {
        issues.push(
          "the response was cut off because it was too long; return a shorter response"
        );
      } else {
        let json: unknown;

        try {
          json = JSON.parse(content);
        } catch {
          issues.push("the response was not valid JSON");
        }

        if (!issues.length) {
          const parsed = schema.safeParse(json);

          if (!parsed.success) {
            issues.push(...formatZodIssues(parsed.error));
          } else {
            issues.push(...((await check?.(parsed.data)) ?? []));

            if (!issues.length) {
              if (attempt > 1) {
                console.log(`[ai] ${task}: valid on attempt ${attempt}`);
              }
              return parsed.data;
            }
          }
        }
      }

      console.warn(
        `[ai] ${task}: attempt ${attempt}/${maxAttempts} failed validation:\n  - ${issues.join(
          "\n  - "
        )}`
      );

      conversation.push(
        { role: "assistant", content: content || "(empty response)" },
        {
          role: "user",
          content: `Your response failed validation:\n- ${issues.join(
            "\n- "
          )}\n\nFix every problem listed and return the complete corrected response.`,
        }
      );
    }

    throw new LLMOutputError(task, maxAttempts, issues);
  }
}

export default OpenAIService;
