import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import dotenv from "dotenv";

dotenv.config();

// Initialize S3 Client
export const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

/**
 * Upload a file buffer/stream to S3
 */
export async function uploadToS3(fileData, bucketName, key, contentType) {
  try {
    const upload = new Upload({
      client: s3Client,
      params: {
        Bucket: bucketName,
        Key: key,
        Body: fileData,
        ContentType: contentType,
      },
      queueSize: 4,
      partSize: 5 * 1024 * 1024,
    });

    upload.on("httpUploadProgress", (progress) => {
      console.log("Upload progress:", progress);
    });

    await upload.done();
    return `https://${bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
  } catch (err) {
    console.error("S3 Upload Error:", err);
    throw err;
  }
}

/**
 * Get metadata (size, type) for a video stored in S3
 */
export const getVideoMetadata = async (key) => {
  try {
    const command = new HeadObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: `videos/${key}`,
    });

    return await s3Client.send(command);
  } catch (err) {
    console.error("Error fetching S3 metadata:", err);
    throw new Error("Could not fetch video metadata");
  }
};

/**
 * Get video chunk (stream) from S3 using Range header
 */
export const getVideoStream = async (key, rangeHeader, videoSize) => {
  try {
    // Dynamically choose chunk size
    const DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
    const CHUNK_SIZE = Math.min(DEFAULT_CHUNK_SIZE, videoSize); // full video if small

    // Parse start byte
    const startMatch = rangeHeader?.match(/bytes=(\d+)-/);
    const start = startMatch ? parseInt(startMatch[1], 10) : 0;
    const end = Math.min(start + CHUNK_SIZE - 1, videoSize - 1);

    const command = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: `videos/${key}`,
      Range: `bytes=${start}-${end}`,
    });

    const response = await s3Client.send(command);

    return {
      stream: response.Body,
      start,
      end,
    };
  } catch (err) {
    console.error("Error streaming video from S3:", err);
    throw new Error("Failed to fetch video stream");
  }
};
