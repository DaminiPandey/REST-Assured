// Load packages/backend/.env, then the root .env for shared secrets.
// Values already set (by the shell or the first file) are never overwritten.
require("dotenv").config();
require("dotenv").config({
  path: require("path").resolve(process.cwd(), "../../.env"),
});
require("express-async-errors");
import express, { Application, NextFunction } from "express";
import { Request, Response } from "express";
import authRoutes from "./app/routes/api-auth";
import cors from "cors";
import Config from "./app/config";
import applicationRouter from "./app/routes/api-application";
import schemaRouter from "./app/routes/api-schema";
import operationRouter from "./app/routes/api-operation";

const app: Application = express();
app.use(cors());
app.use(express.json());

app.use((err: any, req: Request, res: any, next: any) => {
  console.log("--kyu hawa nikal gayi---", err.message);
  return res.json({ success: false, error: err?.message });
});

app.use(authRoutes);
app.use(applicationRouter);
app.use(schemaRouter);
app.use(operationRouter);

app.get("/", (req: Request, res: any) => {
  res.json({ message: "Hello World" });
});

const PORT = Config.APP_PORT;

app.listen(PORT, () => {
  console.log(`App listening on port ${PORT}`);
});
