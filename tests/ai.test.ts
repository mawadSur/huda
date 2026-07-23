// Tests for src/lib/ai.ts — the Anthropic Claude wrapper.
// We mock the SDK client so no real network calls are made.
// Key concerns: generateObject retry-on-parse-fail, generateArray retry,
// generateText plain completion, exhausted retries → throw, TextBlock filter.

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the Anthropic SDK before importing ai.ts.
const mockCreate = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: mockCreate };
  },
}));

// Provide the API key so requireAnthropicKey() doesn't throw.
vi.mock("@/lib/env", () => ({
  requireAnthropicKey: () => "test-key",
}));

import { generateObject, generateArray, generateText } from "@/lib/ai";

// Build a fake Anthropic messages.create response with one TextBlock.
function makeResponse(text: string) {
  return {
    content: [{ type: "text", text }],
  };
}

// A response with a non-text block mixed in (should be filtered out).
function makeResponseWithMixedBlocks(text: string) {
  return {
    content: [
      { type: "tool_use", id: "x", name: "fn", input: {} },
      { type: "text", text },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// generateObject — happy path
// ---------------------------------------------------------------------------
describe("generateObject — happy path", () => {
  it("returns a parsed object on the first attempt", async () => {
    mockCreate.mockResolvedValue(makeResponse('{"key":"value","num":42}'));
    const result = await generateObject({ system: "sys", user: "usr" });
    expect(result).toEqual({ key: "value", num: 42 });
    expect(mockCreate).toHaveBeenCalledOnce();
  });

  it("filters out non-text content blocks", async () => {
    mockCreate.mockResolvedValue(makeResponseWithMixedBlocks('{"ok":true}'));
    const result = await generateObject({ system: "sys", user: "usr" });
    expect(result).toEqual({ ok: true });
  });
});

// ---------------------------------------------------------------------------
// generateObject — retry on parse fail
// ---------------------------------------------------------------------------
describe("generateObject — retry", () => {
  it("retries once with a JSON nudge when the first response is not parseable", async () => {
    mockCreate
      .mockResolvedValueOnce(makeResponse("not json"))
      .mockResolvedValueOnce(makeResponse('{"retried":true}'));

    const result = await generateObject({ system: "sys", user: "usr" });
    expect(result).toEqual({ retried: true });
    expect(mockCreate).toHaveBeenCalledTimes(2);
    // The second call should append the JSON nudge to the user prompt.
    const secondCall = mockCreate.mock.calls[1][0];
    expect(secondCall.messages[0].content).toMatch(/ONLY valid JSON/);
  });

  it("throws after two failed attempts", async () => {
    mockCreate.mockResolvedValue(makeResponse("still not json"));
    await expect(generateObject({ system: "sys", user: "usr" })).rejects.toThrow(
      /parseable JSON object/,
    );
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it("throws when the top-level JSON is an array, not an object", async () => {
    mockCreate.mockResolvedValue(makeResponse("[1,2,3]"));
    await expect(generateObject({ system: "sys", user: "usr" })).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// generateArray — happy path
// ---------------------------------------------------------------------------
describe("generateArray — happy path", () => {
  it("returns a parsed array on the first attempt", async () => {
    mockCreate.mockResolvedValue(makeResponse('[{"a":1},{"a":2}]'));
    const result = await generateArray({ system: "sys", user: "usr" });
    expect(result).toEqual([{ a: 1 }, { a: 2 }]);
    expect(mockCreate).toHaveBeenCalledOnce();
  });

  it("returns an empty array when the model responds with []", async () => {
    mockCreate.mockResolvedValue(makeResponse("[]"));
    const result = await generateArray({ system: "sys", user: "usr" });
    expect(result).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// generateArray — retry
// ---------------------------------------------------------------------------
describe("generateArray — retry", () => {
  it("retries once when the first response is not parseable", async () => {
    mockCreate
      .mockResolvedValueOnce(makeResponse("nope"))
      .mockResolvedValueOnce(makeResponse('[{"ok":true}]'));

    const result = await generateArray({ system: "sys", user: "usr" });
    expect(result).toEqual([{ ok: true }]);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it("throws after two failed attempts", async () => {
    mockCreate.mockResolvedValue(makeResponse("not an array"));
    await expect(generateArray({ system: "sys", user: "usr" })).rejects.toThrow(
      /parseable JSON array/,
    );
  });

  it("throws when the top-level JSON is an object, not an array", async () => {
    mockCreate.mockResolvedValue(makeResponse('{"key":"val"}'));
    await expect(generateArray({ system: "sys", user: "usr" })).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// generateText
// ---------------------------------------------------------------------------
describe("generateText", () => {
  it("returns the raw text without parsing", async () => {
    mockCreate.mockResolvedValue(makeResponse("Great job! Keep going."));
    const result = await generateText({ system: "sys", user: "usr" });
    expect(result).toBe("Great job! Keep going.");
    expect(mockCreate).toHaveBeenCalledOnce();
  });

  it("returns empty string when model returns no text blocks", async () => {
    mockCreate.mockResolvedValue({ content: [{ type: "tool_use", id: "x", name: "f", input: {} }] });
    const result = await generateText({ system: "sys", user: "usr" });
    expect(result).toBe("");
  });

  it("joins multiple text blocks", async () => {
    mockCreate.mockResolvedValue({
      content: [
        { type: "text", text: "Hello, " },
        { type: "text", text: "world!" },
      ],
    });
    const result = await generateText({ system: "sys", user: "usr" });
    expect(result).toBe("Hello, world!");
  });
});

// ---------------------------------------------------------------------------
// Forwarded options
// ---------------------------------------------------------------------------
describe("generateObject — model/token/temperature options", () => {
  it("passes maxTokens and temperature to the SDK", async () => {
    mockCreate.mockResolvedValue(makeResponse('{"x":1}'));
    await generateObject({ system: "sys", user: "usr", maxTokens: 512, temperature: 0.2 });
    const call = mockCreate.mock.calls[0][0];
    expect(call.max_tokens).toBe(512);
    expect(call.temperature).toBe(0.2);
  });
});
