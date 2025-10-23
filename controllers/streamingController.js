// controllers/streamingController.js
import { getVideoMetadata, getVideoStream } from "../services/s3Service.js";

export const streamVideo = async (req, res) => {
  try {
    const range = req.headers.range;
    if (!range) return res.status(400).send("Requires Range header");

    const key = req.params.key; // file key (e.g. "1761199934766_6646595-hd_1080_1920_30fps.mp4")

    const metadata = await getVideoMetadata(key);
    const videoSize = metadata.ContentLength;

    const { stream, start, end } = await getVideoStream(key, range, videoSize);

    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${videoSize}`,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      "Content-Type": "video/mp4",
    });

    stream.pipe(res);
  } catch (err) {
    console.error("Stream error:", err);
    res.status(500).json({ error: "Video streaming failed" });
  }
};
