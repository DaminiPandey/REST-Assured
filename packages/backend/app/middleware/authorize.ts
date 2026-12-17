import { Common } from "../common";
import ownershipQueries from "../repositories/ownershipQueries";

/**
 * Ownership checks. Run these after `authenticate`, which sets `req.user`.
 *
 * Resources owned by someone else get the same 404 as resources that don't
 * exist, so callers can't tell which IDs are in use.
 */

const notFound = (res: any, message: string) =>
  res.status(404).json({ success: false, message });

const badRequest = (res: any, message: string) =>
  res.status(400).json({ success: false, message });

/** Requires `req.body.applicationId` to be an application the user owns. */
export const authorizeApplication = async (req: any, res: any, next: any) => {
  const applicationId = req.body?.applicationId;

  if (applicationId === undefined || applicationId === null || applicationId === "") {
    return badRequest(res, "Application ID is required");
  }

  const { data } = await Common.GQLRequest({
    variables: { id: applicationId },
    query: ownershipQueries.applicationOwner,
  });

  const application = data?.data?.applications_by_pk;

  if (!application || application.user_id !== req.user?.id) {
    return notFound(res, "Application not found");
  }

  return next();
};

/** Requires `req.body.draftSchemaId` to belong to one of the user's applications. */
export const authorizeDraftSchema = async (req: any, res: any, next: any) => {
  const draftSchemaId = req.body?.draftSchemaId;

  if (draftSchemaId === undefined || draftSchemaId === null || draftSchemaId === "") {
    return badRequest(res, "Draft schema ID is required");
  }

  const { data } = await Common.GQLRequest({
    variables: { id: draftSchemaId },
    query: ownershipQueries.draftSchemaOwner,
  });

  const ownerId =
    data?.data?.application_draft_schemas_by_pk?.application?.user_id;

  if (!ownerId || ownerId !== req.user?.id) {
    return notFound(res, "Draft schema not found");
  }

  return next();
};

/**
 * Requires every `applicationSchemaId` in `req.body.data` to belong to one of
 * the user's applications. Shape checks on `data` are left to the controller.
 */
export const authorizeApplicationSchemas = async (
  req: any,
  res: any,
  next: any
) => {
  const items = req.body?.data;

  if (!Array.isArray(items) || !items.length) {
    return next();
  }

  const rawIds = items.map((item: any) => item?.applicationSchemaId);

  if (rawIds.some((id) => id === undefined || id === null || id === "")) {
    return badRequest(res, "Each item needs an applicationSchemaId");
  }

  const ids = [...new Set(rawIds.map(Number))];

  if (ids.some((id) => !Number.isInteger(id))) {
    return badRequest(res, "applicationSchemaId must be an integer");
  }

  const { data } = await Common.GQLRequest({
    variables: { ids, userId: req.user?.id },
    query: ownershipQueries.ownedApplicationSchemas,
  });

  if (data?.errors) {
    return badRequest(res, data.errors[0].message);
  }

  const owned = new Set(
    (data?.data?.application_schemas ?? []).map((schema: any) => String(schema.id))
  );

  if (ids.some((id) => !owned.has(String(id)))) {
    return notFound(res, "Application schema not found");
  }

  return next();
};
