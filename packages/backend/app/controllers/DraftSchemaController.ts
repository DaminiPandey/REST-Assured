import { Request } from "express";
import { Common } from "../common";
import ApplicationQueries from "../repositories/applicationQueries";
import OpenAIService from "../services/openai";
import DraftSchemaQueries from "../repositories/draftSchemaQueries";
import { validationResult } from "express-validator";
import { DraftSchemasOutput, checkDraftSchemas } from "../ai/outputs";
import {
  draftSchemaMessages,
  reviseDraftSchemaMessages,
} from "../prompts/draftSchema";

class DraftSchemaController {
  public static async update(req: Request, res: any): Promise<any> {
    const { draftSchemaId, feedback } = req.body;
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return Common.ValidationErrorResponse(res, errors.array());
    }

    // get previous schema from database
    const { data: draftSchemaData } = await Common.GQLRequest({
      variables: { id: draftSchemaId },
      query: DraftSchemaQueries.getDraftSchemaById,
    });

    if (
      !draftSchemaData?.data?.application_draft_schemas_by_pk ||
      draftSchemaData.errors
    ) {
      return Common.Response(
        res,
        false,
        "Draft schema not found or Error Occured!"
      );
    }

    const draftSchema = draftSchemaData?.data?.application_draft_schemas_by_pk;

    const appDescription = draftSchema?.application?.description;
    const previousSchema = draftSchema?.json;

    let schemaJson;
    try {
      const output = await new OpenAIService().structured({
        task: "revise draft schemas",
        schema: DraftSchemasOutput,
        messages: reviseDraftSchemaMessages(appDescription, previousSchema, feedback),
        check: checkDraftSchemas,
      });
      schemaJson = output.schemas;
    } catch (error) {
      return Common.Response(res, false, error?.message);
    }

    const { data: updatedSchema } = await Common.GQLRequest({
      variables: {
        id: draftSchemaId,
        json: schemaJson,
        status: "draft",
      },
      query: DraftSchemaQueries.updateDraftSchema,
    });

    if (updatedSchema?.errors) {
      return Common.Response(res, false, updatedSchema?.errors[0].message);
    }

    if (!updatedSchema?.data?.update_application_draft_schemas_by_pk) {
      return Common.Response(
        res,
        false,
        "Draft schema not updated, Error Occured!"
      );
    }

    return Common.Response(
      res,
      true,
      "Draft schema updated successfully",
      updatedSchema?.data?.update_application_draft_schemas_by_pk
    );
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
        query: ApplicationQueries.getApplicationById,
      });

      const application = applicationData?.data?.applications_by_pk;

      if (!application) {
        return Common.Response(res, false, "!Application not found");
      }

      if (application?.application_draft_schema) {
        return Common.Response(
          res,
          false,
          "Draft schema already exists for this application"
        );
      }

      const { schemas: schemaJson } = await new OpenAIService().structured({
        task: "draft schemas",
        schema: DraftSchemasOutput,
        messages: draftSchemaMessages(application.description),
        check: checkDraftSchemas,
      });

      const { data: createdSchema } = await Common.GQLRequest({
        variables: {
          applicationId: applicationId,
          json: schemaJson,
          status: "draft",
        },
        query: DraftSchemaQueries.createDraftSchema,
      });

      if (createdSchema?.errors) {
        return Common.Response(res, false, createdSchema?.errors[0].message);
      }

      if (!createdSchema?.data?.insert_application_draft_schemas_one) {
        return Common.Response(
          res,
          false,
          "Draft schema not created, Error Occured!"
        );
      }

      return Common.Response(
        res,
        true,
        "Draft schema created successfully",
        createdSchema?.data?.insert_application_draft_schemas_one
      );
    } catch (error) {
      return Common.Response(res, false, error?.message);
    }
  }
}

export default DraftSchemaController;
