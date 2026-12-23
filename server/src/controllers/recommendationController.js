import { recommendClubs, recommendEvents, HYBRID_LAMBDA } from "../utils/recommendationEngine.js";

export const getRecommendedClubs = async (req, res, next) => {
  try {
    const rows = await recommendClubs(req.user, 6);
    return res.status(200).json({
      recommendations: rows.map((r) => ({
        club: r.club,
        scores: {
          content: r.contentScore,
          collaborative: r.collaborativeScore,
          hybrid: r.recommendationScore,
        },
        reason: r.reason,
      })),
      meta: { lambda: HYBRID_LAMBDA, strategy: "hybrid (content + collaborative)" },
    });
  } catch (error) {
    next(error);
  }
};

export const getRecommendedEvents = async (req, res, next) => {
  try {
    const rows = await recommendEvents(req.user, 5);
    return res.status(200).json({
      recommendations: rows.map((r) => ({
        event: r.event,
        clubName: r.clubName,
        registeredCount: r.registeredCount,
        scores: {
          content: r.contentScore,
          popularity: r.popularityScore,
          hybrid: r.recommendationScore,
        },
        reason: r.reason,
      })),
      meta: { lambda: HYBRID_LAMBDA, strategy: "hybrid (content + popularity)" },
    });
  } catch (error) {
    next(error);
  }
};
