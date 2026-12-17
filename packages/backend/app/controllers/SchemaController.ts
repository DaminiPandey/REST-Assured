import { Request } from "express";
import { validationResult } from "express-validator";
import { Common } from "../common";
import applicationQueries from "../repositories/applicationQueries";
import OpenAIService from "../services/openai";
import SchemaQueries from "../repositories/schemaQueries";
import createRoute from "../services/createRoute";
import { prismaModelsMessages } from "../prompts/genrateModel";
import { schemaAttributesMessages } from "../prompts/schemaAttributes";
import { writeFile } from "fs/promises";
import { join } from "path";
import {
  PrismaModelsOutput,
  SchemaAttributesOutput,
  checkSchemaAttributes,
} from "../ai/outputs";
import { buildPrismaSchema, checkPrismaModels } from "../ai/validate-prisma";

class SchemaController {
  public static async createModelAndMigration(
    req: Request,
    res: any
  ): Promise<any> {
    try {
      const { applicationId } = req.body;

      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return Common.ValidationErrorResponse(res, errors.array());
      }

      const { data: applicationData } = await Common.GQLRequest({
        variables: { id: applicationId },
        query: applicationQueries.getApplicationById,
      });

      const application = applicationData?.data?.applications_by_pk;

      if (!application) {
        return Common.Response(res, false, "Application not found");
      }

      if (
        !application?.application_schemas ||
        !application?.application_schemas.length
      ) {
        return Common.Response(
          res,
          false,
          "Application schema not generated yet"
        );
      }

      const schemas = application?.application_schemas;

      const preparedSchemas = schemas.map((schema) => {
        return schema.json;
      });

      const { models } = await new OpenAIService().structured({
        task: "prisma models",
        schema: PrismaModelsOutput,
        messages: prismaModelsMessages(application.description, preparedSchemas),
        check: checkPrismaModels(
          preparedSchemas.map((schema) => schema.schemaName)
        ),
      });

      const parsedPrismaFile = buildPrismaSchema(models);
      const appPath = application.file_path;
      const prismaPath = join(appPath, "backend", "prisma");
      await writeFile(join(prismaPath, "schema.prisma"), parsedPrismaFile);

      return Common.Response(
        res,
        true,
        "Prisma file schema created successfully"
      );
    } catch (err: any) {
      return Common.Response(res, false, err?.message);
    }
  }

  public static async create(req: Request, res: any): Promise<any> {
    try {
      const { applicationId } = req.body;

      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return Common.ValidationErrorResponse(res, errors.array());
      }

      const { data: applicationData } = await Common.GQLRequest({
        variables: { id: applicationId },
        query: applicationQueries.getApplicationById,
      });

      const application = applicationData?.data?.applications_by_pk;

      if (!application) {
        return Common.Response(res, false, "Application not found");
      }

      if (!application?.application_draft_schemas?.[0]?.json) {
        return Common.Response(
          res,
          false,
          "Draft schema does not exists for this application"
        );
      }

      const draftSchema = application?.application_draft_schemas[0].json;

      const { schemas: schemaJson } = await new OpenAIService().structured({
        task: "schema attributes",
        schema: SchemaAttributesOutput,
        messages: schemaAttributesMessages(application.description, draftSchema),
        check: checkSchemaAttributes(
          draftSchema.map((schema) => schema.schemaName)
        ),
      });

      const variableObject = schemaJson.map((schemaInfo) => ({
        application_id: applicationId,
        name: schemaInfo.schemaName,
        json: schemaInfo,
        route_name: schemaInfo.schemaName,
      }));

      // create a controllers/<schema> folder for each schema
      await Promise.all(
        schemaJson.map((schemaInfo) =>
          createRoute(application.file_path, schemaInfo.schemaName)
        )
      );

      const { data: createdSchemas } = await Common.GQLRequest({
        variables: { objects: variableObject },
        query: SchemaQueries.createApplicationSchemas,
      });

      if (createdSchemas?.errors) {
        return Common.Response(res, false, createdSchemas?.errors[0].message);
      }

      if (!createdSchemas?.data?.insert_application_schemas?.returning) {
        return Common.Response(
          res,
          false,
          "Draft schemas not created, Error Occured!"
        );
      }

      return Common.Response(
        res,
        true,
        "Draft schemas created successfully",
        createdSchemas?.data?.insert_application_schemas?.returning
      );
    } catch (error) {
      return Common.Response(res, false, error?.message);
    }
  }
}

export default SchemaController;
