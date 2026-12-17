import express from "express";
import OperationController from "../controllers/operationController";
import authenticate from "../middleware/authenticate";
import DeploymentController from "../controllers/deploymentController";
import {
  authorizeApplication,
  authorizeApplicationSchemas,
} from "../middleware/authorize";

const router = express.Router();

router.post(
  "/operation",
  authenticate,
  authorizeApplicationSchemas,
  OperationController.create
);
router.post(
  "/operation-endpoint",
  authenticate,
  authorizeApplication,
  OperationController.createOperationEndpoint
);
router.post(
  "/deploy",
  authenticate,
  authorizeApplication,
  DeploymentController.create
);
router.post(
  "/endpoints",
  authenticate,
  authorizeApplication,
  OperationController.getEndpoints
);
// router.post("/operation", authenticate, OperationController.createOperation);
// router.post("/operation-update", authenticate, OperationController.updateOperation);
// router.post("/operation-delete", authenticate, OperationController.deleteOperation);

export default router;
