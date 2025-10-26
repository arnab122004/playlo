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

//checking metatag error
// (async () => {
//   const key = "videos/1761263520972_6646595-hd_1080_1920_30fps.mp4";
//   try {
//     const metadata = await s3Client.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
//     console.log("Metadata fetched:", metadata);
//   } catch (err) {
//     console.error(" Metadata fetch failed:", err);
//   }
// })();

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
      partSize: 10 * 1024 * 1024,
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
// helper first
const streamToString = async (stream) => {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};

// --- Simple in-memory cache with 10 min TTL ---
const CACHE_TTL = 1000 * 60 * 10; // 10 minutes
const metadataCache = new Map();

const getFromCache = (key) => {
  const entry = metadataCache.get(key);
  if (!entry) return null;
  const { data, timestamp } = entry;
  if (Date.now() - timestamp > CACHE_TTL) {
    metadataCache.delete(key); // expired
    return null;
  }
  return data;
};

const setToCache = (key, data) => {
  metadataCache.set(key, { data, timestamp: Date.now() });
};

export const getVideoMetadata = async (key) => {
  const cacheKey = `videos/${key}`;
  const cached = getFromCache(cacheKey);
  if (cached) return cached;

  try {
    console.log("DEBUG: Fetching metadata for:", cacheKey);
    const command = new HeadObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: cacheKey,
    });

    const metadata = await s3Client.send(command);
    setToCache(cacheKey, metadata);

    return metadata;
  } catch (err) {
    console.error("Error fetching S3 metadata:", err.message);
    throw new Error("Could not fetch video metadata");
  }
};

export const getVideoStream = async (key, rangeHeader, videoSize) => {
  try {
    const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB
    const start = Number(rangeHeader?.match(/bytes=(\d+)-/)?.[1] || 0);
    const end = Math.min(start + CHUNK_SIZE - 1, videoSize - 1);

    const command = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: `videos/${key}`,
      Range: `bytes=${start}-${end}`,
    });

    const response = await s3Client.send(command);
    return { stream: response.Body, start, end };
  } catch (err) {
    console.error("Error streaming video:", err.message);
    throw new Error("Failed to fetch video stream");
  }
};

