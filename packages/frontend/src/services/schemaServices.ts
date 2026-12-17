import apiClient from "@/lib/apiClient";
import client from "@/lib/gqlRequest";

import { GET_SCHEMAS } from "@/queries/getSchemas";

import { Schema } from "@/types/schema";


export const createSchema = async (applicationId: string) => {
  const response = await apiClient.post("/schema", {
    applicationId,
  });

  return response.data;
};

export const getSchemas = async (applicationId: string) => {
  const response = (await client.request(GET_SCHEMAS, {
    id: applicationId,
  })) as { application_schemas: Schema[] };

  return response.application_schemas;
};

export const generateSchema = async (applicationId: string) => {
  const response = await apiClient.post("/schema/model", {
    applicationId,
  });

  return response.data;
};
