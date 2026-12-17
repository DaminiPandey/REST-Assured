import apiClient from "@/lib/apiClient";
import client from "@/lib/gqlRequest";

import { GET_DRAFT_SCHEMAS } from "@/queries/getDraftSchemas";

import { DraftSchema } from "@/types/draftSchema";


export const getDraftSchemas = async (applicationId: string) => {
  const result = (await client.request(GET_DRAFT_SCHEMAS, {
    applicationId,
  })) as { application_draft_schemas: DraftSchema[] };

  const data = result.application_draft_schemas?.[0];

  return data || null;
};

export const generateFeatures = async (applicationId: string) => {
  const response = await apiClient.post("/draft-schema", {
    applicationId,
  });

  return response.data;
};

export const updateDraftSchema = async ({
  draftSchemaId,
  feedback,
}: {
  draftSchemaId: string;
  feedback: string;
}) => {
  const response = await apiClient.put("/draft-schema", {
    draftSchemaId,
    feedback,
  });

  return response.data;
};
