// config/multer.js
import multer from "multer";

// Storage for local upload (or you can skip diskStorage and use memoryStorage)
const storage = multer.memoryStorage(); // buffer, because you upload directly to S3

export const upload = multer({ storage });

export const uploadFields = upload.fields([
  { name: "videoFile", maxCount: 1 },
  { name: "thumbnailFile", maxCount: 1 }, // optional
]);