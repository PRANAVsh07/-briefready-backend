import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { generateGroqAnalysis } from "../src/services/groq.service.js";

const originalApiKey = process.env.GROQ_API_KEY;
const originalModel = process.env.GROQ_MODEL;

const mockResponse = (content, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue({
    choices: [{ message: { content } }]
  })
});

describe("Groq service", () => {
  beforeEach(() => {
    process.env.GROQ_API_KEY = "test-groq-key";
    process.env.GROQ_MODEL = "openai/gpt-oss-20b";
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();

    if (originalApiKey === undefined) {
      delete process.env.GROQ_API_KEY;
    } else {
      process.env.GROQ_API_KEY = originalApiKey;
    }

    if (originalModel === undefined) {
      delete process.env.GROQ_MODEL;
    } else {
      process.env.GROQ_MODEL = originalModel;
    }

    delete global.fetch;
  });

  test("sends the request to Groq and returns its response content", async () => {
    const content = JSON.stringify({ summary: "A project summary" });
    global.fetch.mockResolvedValue(mockResponse(content));

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .resolves.toBe(content);

    const [url, options] = global.fetch.mock.calls[0];
    const requestBody = JSON.parse(options.body);
    const systemPrompt = requestBody.messages[0].content;

    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(options.method).toBe("POST");
    expect(options.headers.Authorization).toBe("Bearer test-groq-key");
    expect(requestBody).toMatchObject({
      model: "openai/gpt-oss-20b",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: expect.stringContaining("Never invent requirements") },
        { role: "user", content: "Build a simple portfolio website" }
      ]
    });
    expect(systemPrompt).toContain("text, evidence, reason, impact");
    expect(systemPrompt).toContain("Do not omit evidence or impact from ambiguity objects");
    expect(systemPrompt).toContain("Convert distinct requested pages, components, or features into concise deliverable names");
    expect(systemPrompt).toContain("Separate a confirmed high-level requirement from its unclear details when appropriate");
    expect(systemPrompt).toContain("every unclear requirement must have a corresponding ambiguity");
    expect(systemPrompt).toContain("every ambiguity must correspond to an unclear requirement");
    expect(systemPrompt).toContain('Only include items with status "unclear" in the ambiguities array');
    expect(systemPrompt).toContain('Never include items with status "missing" in ambiguities');
    expect(systemPrompt).toContain("Keep the deliverables list concise and non-duplicative");
    expect(systemPrompt).toContain('do not add "mobile optimization" as another deliverable');
    expect(systemPrompt).toContain("Do not ask the client to choose routine technical implementation details");
    expect(systemPrompt).toContain("Do not suggest implementation features in examples");
    expect(systemPrompt).toContain("Clarification questions must not propose technologies, security mechanisms, or implementation features");
    expect(systemPrompt).toContain("do not suggest CAPTCHA or other anti-spam mechanisms");
    expect(systemPrompt).toContain("Keep gallery clarification questions open-ended and client-focused");
    expect(systemPrompt).toContain("without listing suggested layouts, interactions, technologies, or implementation options");
    expect(systemPrompt).toContain("Apply priority conservatively and consistently");
    expect(systemPrompt).toContain("Do not label every unclear requirement high by default");
    expect(systemPrompt).toContain("Each question must clearly resolve one of those items");
    expect(systemPrompt).toContain("Do not use clarification questions to suggest new features");
    expect(systemPrompt).toContain("Do not add functionality, content, integrations, or other scope that the client did not request");
    expect(systemPrompt).toContain("Do not treat every unmentioned detail as missing");
    expect(systemPrompt).toContain("Do not classify the supply of About page copy, images, biography, or other ordinary content as unclear solely because the client has not said who will provide it");
    expect(systemPrompt).toContain("Do not invent an ambiguity about whether a separate mobile-only site");
    expect(systemPrompt).toContain("Do not assume that unmentioned assets, copy, branding, or other materials do not exist");
    expect(systemPrompt).toContain("Do not add speculative requirements for branding assets");
    expect(systemPrompt).toContain("Name deliverables at the level the client requested");
    expect(systemPrompt).toContain('name the deliverable "Contact form", not "Contact page with form"');
    expect(systemPrompt).toContain("Do not turn a requested component into a separate page");
    expect(systemPrompt).toContain("Do not ask about information that is merely unmentioned");
    expect(systemPrompt).toContain("Set question priority consistently");
    expect(systemPrompt).toContain("high when the answer blocks scope agreement");
    expect(options.signal).toBeDefined();
  });

  test("uses the default model when GROQ_MODEL is not set", async () => {
    delete process.env.GROQ_MODEL;
    global.fetch.mockResolvedValue(mockResponse("{}"));

    await generateGroqAnalysis("Build a simple portfolio website");

    const requestBody = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(requestBody.model).toBe("openai/gpt-oss-20b");
  });

  test("rejects when the API key is missing without making a request", async () => {
    delete process.env.GROQ_API_KEY;

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 503 });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("maps Groq rate limits to a service-unavailable error", async () => {
    global.fetch.mockResolvedValue(mockResponse("", 429));

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 503 });
  });

  test("maps other Groq HTTP errors to a gateway error", async () => {
    global.fetch.mockResolvedValue(mockResponse("", 400));

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 502 });
  });

  test("maps provider server errors to a service-unavailable error", async () => {
    global.fetch.mockResolvedValue(mockResponse("", 500));

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 503 });
  });

  test("maps request timeouts to a gateway-timeout error", async () => {
    const timeoutError = new Error("Timed out");
    timeoutError.name = "TimeoutError";
    global.fetch.mockRejectedValue(timeoutError);

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 504 });
  });

  test("maps network errors to a service-unavailable error", async () => {
    global.fetch.mockRejectedValue(new Error("Network details"));

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 503 });
  });

  test("rejects invalid JSON returned by Groq", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockRejectedValue(new Error("Invalid JSON"))
    });

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 502 });
  });

  test("rejects a response without generated content", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({ choices: [] })
    });

    await expect(generateGroqAnalysis("Build a simple portfolio website"))
      .rejects.toMatchObject({ statusCode: 502 });
  });
});
