import {
  afterEach,
  describe,
  expect,
  jest,
  test
} from "@jest/globals";

const analysisFindOne = jest.fn();
const completionFindOne = jest.fn();
const completionCreate = jest.fn();

jest.unstable_mockModule("../src/models/ai-analysis.model.js", () => ({
  default: { findOne: analysisFindOne }
}));

jest.unstable_mockModule("../src/models/brief-completion.model.js", () => ({
  default: {
    findOne: completionFindOne,
    create: completionCreate
  }
}));

const {
  startBriefCompletion,
  getBriefCompletion,
  updateBriefCompletion
} = await import("../src/services/brief-completion.service.js");

const ownerId = "65f000000000000000000001";
const analysisId = "65f000000000000000000002";
const itemId = "65f000000000000000000003";

const approvedAnalysis = () => ({
  status: "approved",
  clarificationQuestions: [
    { question: "Which payment gateway should be used?" }
  ],
  requirements: [
    { text: "Online payments", status: "unclear" },
    { text: "Responsive layout", status: "confirmed" }
  ]
});

const makeCompletion = () => ({
  _id: "65f000000000000000000004",
  status: "in_progress",
  items: [{
    _id: itemId,
    question: "Which payment gateway should be used?",
    answer: null,
    answerStatus: "unresolved"
  }],
  save: jest.fn().mockResolvedValue(undefined)
});

describe("Brief completion service", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("startBriefCompletion", () => {
    test("creates a completion from an approved analysis", async () => {
      analysisFindOne.mockResolvedValue(approvedAnalysis());
      completionFindOne.mockResolvedValue(null);
      completionCreate.mockImplementation(async (data) => data);

      const result = await startBriefCompletion(analysisId, ownerId);

      expect(analysisFindOne).toHaveBeenCalledWith({ _id: analysisId, owner: ownerId });
      expect(completionCreate).toHaveBeenCalledWith(expect.objectContaining({
        analysis: analysisId,
        owner: ownerId,
        items: expect.arrayContaining([
          expect.objectContaining({
            question: "Which payment gateway should be used?",
            source: "freelancer_provided",
            confirmationStatus: "awaiting_client_confirmation"
          }),
          expect.objectContaining({ question: "Online payments" })
        ])
      }));
      expect(result.items).toHaveLength(2);
    });

    test("returns an existing completion instead of creating a duplicate", async () => {
      const existing = makeCompletion();
      analysisFindOne.mockResolvedValue(approvedAnalysis());
      completionFindOne.mockResolvedValue(existing);

      const result = await startBriefCompletion(analysisId, ownerId);

      expect(result).toBe(existing);
      expect(completionCreate).not.toHaveBeenCalled();
    });

    test("returns the completion created by a concurrent request", async () => {
      const existing = makeCompletion();
      analysisFindOne.mockResolvedValue(approvedAnalysis());
      completionFindOne.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
      completionCreate.mockRejectedValue({ code: 11000 });

      await expect(startBriefCompletion(analysisId, ownerId)).resolves.toBe(existing);
      expect(completionCreate).toHaveBeenCalledTimes(1);
      expect(completionFindOne).toHaveBeenCalledTimes(2);
    });

    test("rejects an invalid analysis ID", async () => {
      await expect(startBriefCompletion("invalid", ownerId))
        .rejects.toMatchObject({ statusCode: 400 });
      expect(analysisFindOne).not.toHaveBeenCalled();
    });

    test("rejects an invalid owner ID", async () => {
      await expect(startBriefCompletion(analysisId, "invalid"))
        .rejects.toMatchObject({ statusCode: 401 });
    });

    test("rejects an analysis that does not belong to the user", async () => {
      analysisFindOne.mockResolvedValue(null);

      await expect(startBriefCompletion(analysisId, ownerId))
        .rejects.toMatchObject({ statusCode: 404 });
      expect(completionCreate).not.toHaveBeenCalled();
    });

    test("requires the analysis to be approved", async () => {
      analysisFindOne.mockResolvedValue({
        ...approvedAnalysis(),
        status: "pending_review"
      });

      await expect(startBriefCompletion(analysisId, ownerId))
        .rejects.toMatchObject({ statusCode: 409 });
      expect(completionCreate).not.toHaveBeenCalled();
    });
  });

  describe("getBriefCompletion", () => {
    test("returns the completion belonging to the user", async () => {
      const completion = makeCompletion();
      completionFindOne.mockResolvedValue(completion);

      await expect(getBriefCompletion(analysisId, ownerId)).resolves.toBe(completion);
      expect(completionFindOne).toHaveBeenCalledWith({ analysis: analysisId, owner: ownerId });
    });

    test("returns not found when the user has no matching completion", async () => {
      completionFindOne.mockResolvedValue(null);

      await expect(getBriefCompletion(analysisId, ownerId))
        .rejects.toMatchObject({ statusCode: 404 });
    });

    test("rejects an invalid analysis ID", async () => {
      await expect(getBriefCompletion("invalid", ownerId))
        .rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe("updateBriefCompletion", () => {
    test("saves an answer and marks it answered", async () => {
      const completion = makeCompletion();
      completion.items.id = (id) => id === itemId ? completion.items[0] : null;
      completionFindOne.mockResolvedValue(completion);

      const result = await updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answer: " Razorpay " }]
      });

      expect(result.items[0].answer).toBe("Razorpay");
      expect(result.items[0].answerStatus).toBe("answered");
      expect(result.save).toHaveBeenCalled();
    });

    test("allows the freelancer to leave an answer unresolved", async () => {
      const completion = makeCompletion();
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answerStatus: "unresolved" }]
      });

      expect(completion.items[0].answerStatus).toBe("unresolved");
    });

    test("updates the completion workflow status", async () => {
      const completion = makeCompletion();
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await updateBriefCompletion(analysisId, ownerId, { status: "completed" });

      expect(completion.status).toBe("completed");
    });

    test("rejects an invalid completion status", async () => {
      completionFindOne.mockResolvedValue(makeCompletion());

      await expect(updateBriefCompletion(analysisId, ownerId, {
        status: "approved"
      })).rejects.toMatchObject({ statusCode: 400 });
    });

    test("rejects a non-array items update", async () => {
      completionFindOne.mockResolvedValue(makeCompletion());

      await expect(updateBriefCompletion(analysisId, ownerId, {
        items: {}
      })).rejects.toMatchObject({ statusCode: 400 });
    });

    test("rejects an item that is not part of the completion", async () => {
      const completion = makeCompletion();
      completion.items.id = () => null;
      completionFindOne.mockResolvedValue(completion);

      await expect(updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answer: "Razorpay" }]
      })).rejects.toMatchObject({ statusCode: 400 });
    });

    test("rejects an invalid answer status", async () => {
      const completion = makeCompletion();
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await expect(updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answerStatus: "client_confirmed" }]
      })).rejects.toMatchObject({ statusCode: 400 });
    });

    test("rejects marking an empty answer as answered", async () => {
      const completion = makeCompletion();
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await expect(updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answer: "   ", answerStatus: "answered" }]
      })).rejects.toMatchObject({ statusCode: 400 });
      expect(completion.save).not.toHaveBeenCalled();
    });

    test("automatically marks a blank answer unresolved", async () => {
      const completion = makeCompletion();
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answer: "   " }]
      });

      expect(completion.items[0].answer).toBeNull();
      expect(completion.items[0].answerStatus).toBe("unresolved");
    });

    test("clears a previous answer when the item is marked unresolved", async () => {
      const completion = makeCompletion();
      completion.items[0].answer = "Razorpay";
      completion.items[0].answerStatus = "answered";
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answerStatus: "unresolved" }]
      });

      expect(completion.items[0].answer).toBeNull();
      expect(completion.items[0].answerStatus).toBe("unresolved");
    });

    test("rejects an answer longer than 5000 characters", async () => {
      const completion = makeCompletion();
      completion.items.id = () => completion.items[0];
      completionFindOne.mockResolvedValue(completion);

      await expect(updateBriefCompletion(analysisId, ownerId, {
        items: [{ itemId, answer: "a".repeat(5001) }]
      })).rejects.toMatchObject({ statusCode: 400 });
    });
  });
});
