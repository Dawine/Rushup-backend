import express, { type Express } from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { initDB } from "./config/db";
import campaignsRouter from "./compagnes/compagnes.routes";
import stripeRouter from "./stripe/stripe.route";
import webhookstripe from "./stripe/stripeWebhook.route";
require("dotenv").config();

const app: Express = express();
app.use(cors());
app.use(express.json());
app.use(bodyParser.json());
app.use(express.urlencoded({ extended: true }));
initDB();
app.use(
  "/stripe/webhook",
  express.raw({ type: "application/json" }),
  webhookstripe
);
app.get("/", (req, res) => {
  return res.send("API is running");
});

app.use("/campaigns", campaignsRouter);
app.use("/stripe", stripeRouter);
export { app };
