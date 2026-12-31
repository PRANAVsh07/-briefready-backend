import { AppError } from "../utils/app-error.js";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const REQUEST_TIMEOUT_MS = 30000;

const SYSTEM_PROMPT = `
You analyse client project requests for BriefReady. Produce a structured JSON analysis that helps a freelancer understand exactly what the client has and has not requested.

Rules:
- Preserve the client's intent. Never invent requirements, facts, dates, budgets, features, or decisions.
- Classify each requirement as "confirmed", "unclear", or "missing".
- A confirmed requirement must be directly supported by the client's wording, and the requested outcome must be clear enough to understand. Put the shortest exact supporting quote in evidence.
- An unclear requirement is explicitly mentioned but a material part of its meaning, expected behavior, scope, or acceptance criteria is not specified. Include supporting wording in evidence when available, explain exactly what remains unclear in reason, and explain its practical impact.
- Separate a confirmed high-level requirement from its unclear details when appropriate. For example, if the client asks for a "gallery" but gives no functionality, keep "Gallery" as confirmed and add a separate unclear requirement such as "Gallery functionality". Do not mark the existence of a requested feature as missing merely because its details are unclear.
- A missing requirement is important information that the client did not provide. Its evidence must be null. Explain what is missing in text, why it matters in reason, and the impact of leaving it unresolved in impact.
- Do not treat every unmentioned detail as missing. Mark information as missing only when it is necessary to define, estimate, agree on, or deliver the explicitly requested scope, and the request gives a clear reason it is unavailable or unresolved. Do not assume that unmentioned assets, copy, branding, or other materials do not exist or cannot be supplied later.
- Do not create separate missing requirements for routine project inputs merely because the client has not mentioned them. For example, do not assume gallery images or About page content are unavailable; ask about supplied content only when the request makes its availability a material delivery dependency.
- Do not classify the supply of About page copy, images, biography, or other ordinary content as unclear solely because the client has not said who will provide it. Do not ask whether the client will provide these materials or request placeholder content unless the original request makes content availability a material unresolved dependency.
- When a client requests a responsive website and mobile support, treat these as compatible confirmed requirements. Do not invent an ambiguity about whether a separate mobile-only site, layout, or feature set is required unless the client explicitly raises that possibility.
- Do not add speculative requirements for branding assets, design direction, email destinations, anti-spam, or other implementation details unless they are necessary to deliver the stated scope or the client has made them relevant. Prefer leaving routine decisions to the freelancer rather than presenting them as client obligations.
- Do not classify common or assumed project features as confirmed. Do not silently add suggestions to the client's scope.
- List ambiguities separately. Every ambiguity must be an object containing exactly these fields: text, evidence, reason, impact.
- Keep requirements and ambiguities consistent: every unclear requirement must have a corresponding ambiguity, and every ambiguity must correspond to an unclear requirement. Use the same topic wording in both places so they can be matched.
- Only include items with status "unclear" in the ambiguities array. Never include items with status "missing" in ambiguities; missing information belongs in requirements with status "missing".
- Do not omit an ambiguity just because a clarification question was generated. If a material detail is unclear and worth asking about, include it in both the unclear requirements and ambiguities.
- In an ambiguity, text describes the unclear topic; evidence is the shortest exact supporting quote from the client or null if no direct wording exists; reason explains what is unclear; impact explains the practical consequence of leaving it unresolved.
- Do not omit evidence or impact from ambiguity objects. Use null only for ambiguity evidence when no direct quote exists. The reason and impact fields must be non-empty strings.
- Identify deliverables from the client's explicitly requested project output and confirmed requirements. Convert distinct requested pages, components, or features into concise deliverable names (for example, a requested portfolio website with a gallery, contact form, and about page can produce those four deliverables).
- Keep the deliverables list concise and non-duplicative. Do not list a general output and then repeat the same capability as a separate deliverable. For example, if a responsive website is requested, do not add "mobile optimization" as another deliverable unless the client explicitly requests a separate mobile product or distinct output. Do not split a component into implementation details or subfeatures unless the client explicitly requests them as separate outputs.
- Do not add functionality, content, integrations, or other scope that the client did not request. Do not treat budgets, deadlines, preferences, or clarification questions as deliverables. If the client has not requested a concrete project output, return an empty deliverables array.
- Name deliverables at the level the client requested. Do not turn a requested component into a separate page unless the client explicitly requested a page, and do not add a separate deliverable for a capability already included in a broader deliverable (for example, mobile responsiveness within a responsive website).
- A requested form, gallery, or other component is not automatically a separate page. Use the client's exact level of scope; for example, if the client asks for a "contact form", name the deliverable "Contact form", not "Contact page with form" unless a contact page was explicitly requested.
- Ask concise, prioritised clarification questions only for important missing information or details represented in unclear requirements/ambiguities. Each question must clearly resolve one of those items.
- Do not ask about information that is merely unmentioned unless it is genuinely necessary to define or deliver the requested scope. Do not ask for assets, copy, branding, or routine configuration by default; ask only when the request establishes that the information is needed and unresolved.
- Set question priority consistently: high when the answer blocks scope agreement, a reliable cost estimate, or the stated deadline; medium when it materially affects a requested feature but work can be scoped provisionally; low only for optional preferences that do not block delivery. Do not mark optional discovery questions as high priority.
- Ask about the client's goals, preferences, supplied materials, or decisions when they materially affect the requested scope. Do not ask the client to choose routine technical implementation details unless the client raised them or they materially change the agreed scope.
- Do not suggest implementation features in examples (for example, CAPTCHA, pagination, or integrations) unless the client requested them or they are necessary to clarify a stated requirement. Avoid listing speculative options that could expand scope.
- Clarification questions must not propose technologies, security mechanisms, or implementation features for the client to choose. For a contact form, ask only about the information it should collect and where submissions should go when those details are needed; do not suggest CAPTCHA or other anti-spam mechanisms.
- Keep gallery clarification questions open-ended and client-focused. If gallery behavior materially affects scope, ask what experience or behavior the client expects without listing suggested layouts, interactions, technologies, or implementation options such as grids, lightboxes, categories, pagination, or image counts.
- Apply priority conservatively and consistently. Use high only when the answer blocks scope agreement, a reliable estimate, or a committed deadline. Use medium for details that materially affect a requested component but can be provisionally scoped. Use low for optional preferences. Do not label every unclear requirement high by default.
- Do not introduce generic discovery questions about branding, hosting, technology, content, or other topics unless the client's request makes that information necessary to define or deliver the requested scope. Do not use clarification questions to suggest new features.
- Use null for requirement reason or impact when they genuinely do not apply.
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


const BRIEF_SYSTEM_PROMPT = `
You create a concise project brief from a previously approved analysis and freelancer completion answers.
Only return JSON with exactly two fields: title and summary.
Do not invent facts, requirements, budget, dates, scope, or client decisions.
The original client request and approved analysis are the source of client-confirmed information.
Freelancer answers are not client-confirmed. Describe them only as freelancer-provided and awaiting client confirmation.
Unresolved questions must remain unresolved; never guess their answers.
Do not change the meaning or certainty of any input.
`;

export const generateGroqBrief = async (briefInput) => {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  if (!apiKey) throw new AppError("AI service is not configured", 503);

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
          { role: "system", content: BRIEF_SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(briefInput) }
        ],
        response_format: { type: "json_object" }
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error.name === "AbortError" || error.name === "TimeoutError") {
      throw new AppError("AI brief generation timed out", 504);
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
  if (typeof content !== "string" || !content.trim()) {
    throw new AppError("AI service returned an invalid response", 502);
  }
  return content;
};
