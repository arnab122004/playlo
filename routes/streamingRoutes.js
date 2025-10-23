// routes/streamingRoutes.js
import express from "express";
import { streamVideo } from "../controllers/streamingController.js";

const router = express.Router();

// GET /stream/:key
router.get("/:key", streamVideo);

export default router;
