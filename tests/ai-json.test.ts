import { describe, it, expect } from "vitest";
import { parseModelObject, parseModelArray } from "@/lib/ai-json";

// ---------------------------------------------------------------------------
// parseModelObject
// ---------------------------------------------------------------------------
describe("parseModelObject", () => {
  it("parses a plain JSON object string", () => {
    const result = parseModelObject('{"key":"value","num":42}');
    expect(result).toEqual({ key: "value", num: 42 });
  });

  it("strips ```json fences before parsing", () => {
    const fenced = '```json\n{"a":1}\n```';
    expect(parseModelObject(fenced)).toEqual({ a: 1 });
  });

  it("strips plain ``` fences before parsing", () => {
    const fenced = "```\n{\"b\":2}\n```";
    expect(parseModelObject(fenced)).toEqual({ b: 2 });
  });

  it("extracts an embedded object when surrounded by prose", () => {
    const prose = 'Here is the result: {"x":99} — enjoy!';
    expect(parseModelObject(prose)).toEqual({ x: 99 });
  });

  it("returns null for an array at the top level", () => {
    expect(parseModelObject("[1,2,3]")).toBeNull();
  });

  it("returns null for a bare string", () => {
    expect(parseModelObject('"just a string"')).toBeNull();
  });

  it("returns null for invalid JSON with no recoverable object", () => {
    expect(parseModelObject("not json at all")).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(parseModelObject("")).toBeNull();
  });

  it("handles deeply nested objects", () => {
    const obj = { outer: { inner: { deep: true } } };
    expect(parseModelObject(JSON.stringify(obj))).toEqual(obj);
  });

  it("returns null when the embedded blob is itself invalid JSON", () => {
    // Looks like an object block but is malformed inside.
    expect(parseModelObject("some text {not: valid json}")).toBeNull();
  });

  it("ignores leading/trailing whitespace", () => {
    expect(parseModelObject('  { "ok": true }  ')).toEqual({ ok: true });
  });
});

// ---------------------------------------------------------------------------
// parseModelArray
// ---------------------------------------------------------------------------
describe("parseModelArray", () => {
  it("parses a plain JSON array string", () => {
    expect(parseModelArray("[1,2,3]")).toEqual([1, 2, 3]);
  });

  it("strips ```json fences before parsing", () => {
    expect(parseModelArray('```json\n[{"a":1}]\n```')).toEqual([{ a: 1 }]);
  });

  it("strips plain ``` fences before parsing", () => {
    expect(parseModelArray("```\n[true,false]\n```")).toEqual([true, false]);
  });

  it("extracts an embedded array when surrounded by prose", () => {
    const prose = 'Result: [{"q":"a"},{"q":"b"}] — done.';
    expect(parseModelArray(prose)).toEqual([{ q: "a" }, { q: "b" }]);
  });

  it("returns null for an object at the top level", () => {
    expect(parseModelArray('{"key":"value"}')).toBeNull();
  });

  it("returns null for a bare number", () => {
    expect(parseModelArray("42")).toBeNull();
  });

  it("returns null for invalid JSON with no recoverable array", () => {
    expect(parseModelArray("not json")).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(parseModelArray("")).toBeNull();
  });

  it("parses an array of mixed types", () => {
    const arr = [1, "two", null, { three: 3 }];
    expect(parseModelArray(JSON.stringify(arr))).toEqual(arr);
  });

  it("returns null when the embedded blob is malformed", () => {
    expect(parseModelArray("here [not, valid]")).toBeNull();
  });
});
