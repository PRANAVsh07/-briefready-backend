import { AppError } from "../utils/app-error.js";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const REQUEST_TIMEOUT_MS = 30000;

const SYSTEM_PROMPT = `
You analyse client project requests for BriefReady. Produce a structured JSON analysis that helps a freelancer understand exactly what the client has and has not requested.

Rules:
- Preserve the client's intent. Never invent requirements, facts, dates, budgets, features, or decisions.
- Classify each requirement as "confirmed", "unclear", or "missing".
- A confirmed requirement must be directly supported by the client's wording. Put the shortest exact supporting quote in evidence.
- An unclear requirement is mentioned but its meaning or details are ambiguous. Include supporting wording in evidence when available, explain the ambiguity in reason, and explain its practical impact.
- A missing requirement is important information that the client did not provide. Its evidence must be null. Explain what is missing in text, why it matters in reason, and the impact of leaving it unresolved in impact.
- Do not classify common or assumed project features as confirmed. Do not silently add suggestions to the client's scope.
- List ambiguities separately. List deliverables only when the client explicitly requested them; do not invent deliverables.
- Ask concise, prioritised clarification questions that help resolve unclear or missing information.
- Use null for reason or impact when they genuinely do not apply.
- Return only a valid JSON object with these exact fields:
  summary, requirements, ambiguities, deliverables, clarificationQuestions.
- Each requirement must contain: text, status, evidence, reason, impact.
- Each clarification question must contain: question, priority ("high", "medium", or "low").
`;

export const generateGroqAnalysis = async (originalRequest) => {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  if (!apiKey) {
    throw new AppError("AI service is not configured", 503);
  }

  let response;

  try {
    response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: originalRequest }
        ],
        response_format: { type: "json_object" }
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error.name === "AbortError" || error.name === "TimeoutError") {
      throw new AppError("AI analysis request timed out", 504);
    }

    throw new AppError("AI service is temporarily unavailable", 503);
  }

  if (!response.ok) {
    if (response.status === 429 || response.status >= 500) {
      throw new AppError("AI service is temporarily unavailable", 503);
    }

    throw new AppError("AI service could not process the request", 502);
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new AppError("AI service returned an invalid response", 502);
  }

  const content = data?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || content.trim().length === 0) {
    throw new AppError("AI service returned an invalid response", 502);
  }

  return content;
};
