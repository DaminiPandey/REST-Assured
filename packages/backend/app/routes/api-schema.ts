import express from "express";
import DraftSchemaController from "../controllers/DraftSchemaController";
import DraftSchemaValidator from "../validators/draftSchema";
import SchemaController from "../controllers/SchemaController";
import authenticate from "../middleware/authenticate";
import {
  authorizeApplication,
  authorizeDraftSchema,
} from "../middleware/authorize";

const router = express.Router();

router.post(
  "/draft-schema",
  authenticate,
  DraftSchemaValidator.create,
  authorizeApplication,
  DraftSchemaController.create
);
router.put(
  "/draft-schema",
  authenticate,
  DraftSchemaValidator.update,
  authorizeDraftSchema,
  DraftSchemaController.update
);

router.post(
  "/schema",
  authenticate,
  authorizeApplication,
  SchemaController.create
);
router.post(
  "/schema/model",
  authenticate,
  authorizeApplication,
  SchemaController.createModelAndMigration
);

export default router;
