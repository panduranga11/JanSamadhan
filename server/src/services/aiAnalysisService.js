/**
 * aiAnalysisService.js
 * Calls Google Gemini to analyze a complaint description and returns
 * structured metadata: department, priority, location, summary, confidence.
 */
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pool = require('../config/db');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Fetch all active categories from DB so Gemini can map to real IDs.
 * Cached briefly to avoid repeated DB hits on the same server process.
 */
let _categoryCache = null;
let _categoryCacheTime = 0;

async function getCategories() {
  const now = Date.now();
  if (_categoryCache && now - _categoryCacheTime < 60_000) return _categoryCache;

  const [rows] = await pool.query(
    'SELECT id, name FROM categories WHERE is_active = 1 ORDER BY id ASC'
  );
  _categoryCache    = rows;
  _categoryCacheTime = now;
  return rows;
}

/**
 * Core analysis function.
 * @param {string} description  — the raw complaint text from the user
 * @returns {Object|null}       — structured AI result, or null on failure
 */
async function analyzeComplaint(description) {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('[AI] GEMINI_API_KEY not set — skipping analysis.');
    return null;
  }

  const categories = await getCategories();
  const categoryList = categories.map(c => `${c.id}: ${c.name}`).join('\n');

  const prompt = `
You are an AI assistant for JanSamadhan, a citizen grievance redressal portal in India.
Analyze the following citizen complaint and extract structured information.

AVAILABLE CATEGORIES (id: name):
${categoryList}

COMPLAINT TEXT:
"${description}"

Respond with ONLY a valid JSON object (no markdown, no explanation) in this exact structure:
{
  "category_id": <integer matching one of the category IDs above>,
  "category_name": "<matching category name>",
  "priority": "<one of: Low, Medium, High, Critical>",
  "location": "<extracted location string, or empty string if none mentioned>",
  "summary": "<one-sentence summary of the complaint, max 100 chars>",
  "confidence": <integer 0-100 representing confidence in this prediction>,
  "reasoning": "<brief 1-line explanation of why this category and priority were chosen>"
}

Priority guidelines:
- Critical: immediate threat to life, safety, or large-scale infrastructure failure
- High: significant disruption affecting daily life, health hazards, major road damage
- Medium: moderate inconvenience, partial service disruption
- Low: minor issues, aesthetic problems, non-urgent requests
`.trim();

  try {
    const model  = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(prompt);
    const text   = result.response.text().trim();

    // Strip markdown code fences if Gemini wraps the JSON
    const jsonText = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed   = JSON.parse(jsonText);

    // Validate the category_id is real
    const validCat = categories.find(c => c.id === parsed.category_id);
    if (!validCat) {
      // Fall back to the closest name match
      const fallback = categories.find(c =>
        c.name.toLowerCase().includes((parsed.category_name || '').toLowerCase().split(' ')[0])
      ) || categories[0];
      parsed.category_id   = fallback.id;
      parsed.category_name = fallback.name;
    }

    return {
      category_id:   parsed.category_id,
      category_name: parsed.category_name,
      priority:      ['Low', 'Medium', 'High', 'Critical'].includes(parsed.priority)
                       ? parsed.priority : 'Medium',
      location:      (parsed.location || '').slice(0, 500),
      summary:       (parsed.summary  || '').slice(0, 150),
      confidence:    Math.min(100, Math.max(0, parseInt(parsed.confidence) || 70)),
      reasoning:     (parsed.reasoning || '').slice(0, 300),
    };
  } catch (err) {
    console.error('[AI] analyzeComplaint error:', err.message);
    return null;
  }
}

module.exports = { analyzeComplaint };
