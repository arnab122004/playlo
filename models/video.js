import mongoose from "mongoose";

const videoSchema = new mongoose.Schema({
  title: String,
  description: String,
  tags: [String],
  category: String,
  fileUrl: String,       // Optional fallback, full S3 URL
  s3Key: { type: String, required: true }, // <-- NEW: S3 object key for streaming
  thumbnailUrl: { type: String, default: "" },
  views: { type: Number, default: 0 },

  likeCount: { type: Number, default: 0 },
  dislikeCount: { type: Number, default: 0 },

  // Reference to the user who uploaded the video
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("Video", videoSchema);
