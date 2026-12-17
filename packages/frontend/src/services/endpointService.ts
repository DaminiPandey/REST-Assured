import apiClient from "@/lib/apiClient";

import { Endpoint } from "@/types/endpoint";


export const getEndpoints = async (id: string) => {
  const response = await apiClient.post("/endpoints", {
    applicationId: id,
  });

  return response.data.data as Endpoint[];
};

export const createOperations = async (data: Endpoint[]) => {
  const response = await apiClient.post("/operation", {
    data,
  });

  return response.data;
};

export const createOperationEndpoints = async (applicationId: string) => {
  const response = await apiClient.post("/operation-endpoint", {
    applicationId,
  });

  return response.data;
};
