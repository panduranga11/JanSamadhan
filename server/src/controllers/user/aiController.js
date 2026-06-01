const { analyzeComplaint } = require('../../services/aiAnalysisService');
const { sendSuccess, sendError } = require('../../utils/responseHelper');

/**
 * POST /api/ai/analyze-complaint
 * Body: { description: string }
 * Returns structured AI analysis result.
 */
const analyze = async (req, res, next) => {
  try {
    const { description } = req.body;

    if (!description || typeof description !== 'string' || description.trim().length < 30) {
      return sendError(res, 'Description must be at least 30 characters.', 400);
    }

    const result = await analyzeComplaint(description.trim());

    if (!result) {
      return sendError(res, 'AI analysis is temporarily unavailable. Please categorize manually.', 503);
    }

    return sendSuccess(res, result, 'Analysis complete.');
  } catch (err) {
    next(err);
  }
};

module.exports = { analyze };
