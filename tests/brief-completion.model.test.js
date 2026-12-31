import { describe, expect, test } from "@jest/globals";
import mongoose from "mongoose";
import BriefCompletion from "../src/models/brief-completion.model.js";

describe("BriefCompletion model", () => {
  const validCompletion = () => ({
    owner: new mongoose.Types.ObjectId(),
    analysis: new mongoose.Types.ObjectId(),
    items: [{
      question: "Which payment gateway should be used?",
      answer: "Razorpay",
      answerStatus: "answered"
    }]
  });

  test("applies defaults and accepts freelancer-provided answers", () => {
    const completion = new BriefCompletion(validCompletion());

    expect(completion.status).toBe("in_progress");
    expect(completion.items[0].inputType).toBe("text");
    expect(completion.items[0].source).toBe("freelancer_provided");
    expect(completion.items[0].confirmationStatus).toBe("awaiting_client_confirmation");
    expect(completion.items[0].answerStatus).toBe("answered");
    expect(completion.validateSync()).toBeUndefined();
  });

  test("allows an unanswered item to remain unresolved", () => {
    const completion = new BriefCompletion({
      ...validCompletion(),
      items: [{ question: "What is the target launch date?" }]
    });

    expect(completion.items[0].answer).toBeNull();
    expect(completion.items[0].answerStatus).toBe("unresolved");
    expect(completion.validateSync()).toBeUndefined();
  });

  test("rejects a completion without an owner", () => {
    const data = validCompletion();
    delete data.owner;

    const completion = new BriefCompletion(data);

    expect(completion.validateSync().errors.owner).toBeDefined();
  });

  test("rejects a completion without an analysis reference", () => {
    const data = validCompletion();
    delete data.analysis;

    const completion = new BriefCompletion(data);

    expect(completion.validateSync().errors.analysis).toBeDefined();
  });

  test("rejects an unsupported completion status", () => {
    const completion = new BriefCompletion({
      ...validCompletion(),
      status: "approved"
    });

    expect(completion.validateSync().errors.status).toBeDefined();
  });

  test("rejects an unsupported answer status", () => {
    const completion = new BriefCompletion({
      ...validCompletion(),
      items: [{
        question: "Which gateway?",
        answerStatus: "confirmed"
      }]
    });

    expect(completion.validateSync().errors["items.0.answerStatus"]).toBeDefined();
  });

  test("does not allow freelancer answers to be marked client-confirmed", () => {
    const completion = new BriefCompletion({
      ...validCompletion(),
      items: [{
        question: "Which gateway?",
        confirmationStatus: "client_confirmed"
      }]
    });

    expect(completion.validateSync().errors["items.0.confirmationStatus"]).toBeDefined();
  });

  test("rejects an unsupported input type", () => {
    const completion = new BriefCompletion({
      ...validCompletion(),
      items: [{
        question: "Which gateway?",
        inputType: "date"
      }]
    });

    expect(completion.validateSync().errors["items.0.inputType"]).toBeDefined();
  });
});
