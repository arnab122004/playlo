import express from "express";
import multer from "multer"; // <-- add this
import { uploadToS3 } from "../services/s3Service.js";
import { uploadVideo, watchVideo, listVideos } from "../controllers/videoController.js";
import { ensureAuth } from "../middleware/authMiddleware.js";
import { uploadFields } from "../config/multer.js";

const router = express.Router();

// Setup multer memory storage
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Upload page
router.get("/upload", ensureAuth, (req, res) => res.render("upload"));

// POST upload video
router.post("/upload", ensureAuth,uploadFields,uploadVideo);

// Watch video
router.get("/watch/:id", watchVideo);

// List videos (optional)
router.get("/list", ensureAuth, listVideos);

export default router;
