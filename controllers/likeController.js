import Video from "../models/video.js";
import Like from "../models/like.js";
import User from "../models/user.js";

// Toggle Like
export const toggleLike = async (req, res) => {
  const { videoId } = req.params;
  const userId = req.session.user?._id || req.session.user?.id;

  try {
    const video = await Video.findById(videoId);
    if (!video) return res.status(404).json({ message: "Video not found" });

    const existingReaction = await Like.findOne({ video: videoId, user: userId });

    let ops = []; // array of DB operations

    if (existingReaction && existingReaction.isLike) {
      // Remove like
      ops.push(
        Video.updateOne({ _id: videoId }, { $inc: { likeCount: -1 } }),
        Like.deleteOne({ _id: existingReaction._id }),
        User.updateOne({ _id: userId }, { $pull: { likedVideos: videoId } })
      );
    } else if (existingReaction && existingReaction.isLike === false) {
      // Switch from dislike to like
      ops.push(
        Video.updateOne(
          { _id: videoId },
          { $inc: { likeCount: 1, dislikeCount: -1 } }
        ),
        Like.updateOne({ _id: existingReaction._id }, { isLike: true }),
        User.updateOne({ _id: userId }, { $addToSet: { likedVideos: videoId } })
      );
    } else {
      // New like
      ops.push(
        Video.updateOne({ _id: videoId }, { $inc: { likeCount: 1 } }),
        Like.create({ video: videoId, user: userId, isLike: true }),
        User.updateOne({ _id: userId }, { $addToSet: { likedVideos: videoId } })
      );
    }

    await Promise.all(ops); // run all DB updates in parallel

    const updatedVideo = await Video.findById(videoId).select("likeCount dislikeCount");

    res.json({
      success: true,
      likeCount: updatedVideo.likeCount,
      dislikeCount: updatedVideo.dislikeCount,
    });
  } catch (err) {
    console.error("Error toggling like:", err);
    res.status(500).json({ message: "Server error" });
  }
};


// Toggle Dislike
export const toggleDislike = async (req, res) => {
  const { videoId } = req.params;
  const userId = req.session.user?._id || req.session.user?.id;

  try {
    const video = await Video.findById(videoId);
    if (!video) return res.status(404).json({ message: "Video not found" });

    const existingReaction = await Like.findOne({ video: videoId, user: userId });

    let ops = [];

    if (existingReaction && existingReaction.isLike === false) {
      // Remove dislike
      ops.push(
        Video.updateOne({ _id: videoId }, { $inc: { dislikeCount: -1 } }),
        Like.deleteOne({ _id: existingReaction._id })
      );
    } else if (existingReaction && existingReaction.isLike) {
      // Switch from like to dislike
      ops.push(
        Video.updateOne(
          { _id: videoId },
          { $inc: { likeCount: -1, dislikeCount: 1 } }
        ),
        Like.updateOne({ _id: existingReaction._id }, { isLike: false }),
        User.updateOne({ _id: userId }, { $pull: { likedVideos: videoId } })
      );
    } else {
      // New dislike
      ops.push(
        Video.updateOne({ _id: videoId }, { $inc: { dislikeCount: 1 } }),
        Like.create({ video: videoId, user: userId, isLike: false })
      );
    }

    await Promise.all(ops);

    const updatedVideo = await Video.findById(videoId).select("likeCount dislikeCount");

    res.json({
      success: true,
      likeCount: updatedVideo.likeCount,
      dislikeCount: updatedVideo.dislikeCount,
    });
  } catch (err) {
    console.error("Error toggling dislike:", err);
    res.status(500).json({ message: "Server error" });
  }
};
