import Video from "../models/video.js";
import Like from "../models/like.js";
import Comment from "../models/comment.js";
import { uploadToS3 } from "../services/s3Service.js";
import { Upload } from "@aws-sdk/lib-storage";
import { s3Client } from "../services/s3Service.js"; // make sure s3Client is imported too
import fs from "fs"; 

// req.files is populated by uploadFields (videoFile + thumbnailFile)
export const uploadVideo = async (req, res) => {
  try {
    const videoFile = req.files?.videoFile?.[0];
    const thumbnailFile = req.files?.thumbnailFile?.[0];

    if (!videoFile) {
      return res.status(400).json({ error: "No video uploaded" });
    }

    // Upload video to S3
    const videoKey = `videos/${Date.now()}_${videoFile.originalname}`;
    const fileUrl = await uploadToS3(videoFile.buffer, process.env.S3_BUCKET, videoKey, videoFile.mimetype);

    // Upload thumbnail if provided
let thumbnailUrl = "";
if (thumbnailFile) {
  const s3ThumbnailKey = `thumbnails/${Date.now()}_${thumbnailFile.originalname}`;

  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: process.env.S3_BUCKET,
      Key: s3ThumbnailKey,
      Body: thumbnailFile.buffer,
      ContentType: thumbnailFile.mimetype,
    },
  });

  await upload.done();

  thumbnailUrl = `https://${process.env.S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3ThumbnailKey}`;
}


    // Save video info in MongoDB
    const video = await Video.create({
      title: req.body.title || videoFile.originalname,
      description: req.body.description || "",
      tags: req.body.tags ? req.body.tags.split(",") : [],
      category: req.body.category || "",
      fileUrl,
      s3Key: videoKey,
      thumbnailUrl,
      uploader: req.session.user._id,
    });

    console.log("Video saved in MongoDB:", video);
    res.redirect("/");
  } catch (err) {
    console.error("Upload failed:", err);
    res.status(500).json({ error: "Upload failed", details: err.message });
  }
};


// List videos
export const listVideos = async (req, res) => {
  try {
    const videos = await Video.find().sort({ createdAt: -1 });
    res.render("home", { videos });
  } catch (err) {
    console.error(err);
    res.render("error", { message: "Failed to load videos" });
  }
};

// Watch page (does NOT stream video!)
export const watchVideo = async (req, res) => {
  try {
    const videoId = req.params.id;
    const userId = req.session?.user?._id;

    const video = await Video.findById(videoId);
    if (!video) return res.status(404).send("Video not found");

    // Increment views
    video.views = (video.views || 0) + 1;
    await video.save();

    // Check if user liked/disliked
    let userLiked = false, userDisliked = false;
    if (userId) {
      const reaction = await Like.findOne({ video: videoId, user: userId });
      if (reaction) {
        userLiked = reaction.isLike === true;
        userDisliked = reaction.isLike === false;
      }
    }

    // Fetch comments
    const comments = await Comment.find({ video: videoId })
      .populate("user", "username")
      .sort({ createdAt: -1 });

    // Prepare streaming key for frontend
    const streamingKey = video.s3Key.replace("videos/", "");

    res.render("watch", {
      video: { ...video.toObject(), streamingKey },
      comments,
      likesCount: video.likeCount,
      dislikesCount: video.dislikeCount,
      userLiked,
      userDisliked,
      isLoggedIn: !!req.session.user,
      user: req.session.user,
    });
  } catch (err) {
    console.error("Watch video error:", err);
    res.status(500).send("Server error");
  }
};
