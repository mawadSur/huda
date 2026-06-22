import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { log } from "@/lib/log";

describe("log", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("log.info calls console.log with JSON containing level=info and event", () => {
    log.info("test.event", { foo: "bar" });
    expect(console.log).toHaveBeenCalledOnce();
    const arg = (console.log as ReturnType<typeof vi.spyOn>).mock.calls[0][0];
    const parsed = JSON.parse(arg);
    expect(parsed.level).toBe("info");
    expect(parsed.event).toBe("test.event");
    expect(parsed.foo).toBe("bar");
  });

  it("log.warn calls console.warn (not console.log)", () => {
    log.warn("warn.event", { reason: "slow" });
    expect(console.warn).toHaveBeenCalledOnce();
    expect(console.log).not.toHaveBeenCalled();
    const arg = (console.warn as ReturnType<typeof vi.spyOn>).mock.calls[0][0];
    const parsed = JSON.parse(arg);
    expect(parsed.level).toBe("warn");
    expect(parsed.event).toBe("warn.event");
  });

  it("log.error calls console.error (not console.log)", () => {
    log.error("error.event", { error: "boom" });
    expect(console.error).toHaveBeenCalledOnce();
    expect(console.log).not.toHaveBeenCalled();
    const arg = (console.error as ReturnType<typeof vi.spyOn>).mock.calls[0][0];
    const parsed = JSON.parse(arg);
    expect(parsed.level).toBe("error");
    expect(parsed.event).toBe("error.event");
    expect(parsed.error).toBe("boom");
  });

  it("emits valid JSON even with no detail object", () => {
    log.info("bare.event");
    const arg = (console.log as ReturnType<typeof vi.spyOn>).mock.calls[0][0];
    expect(() => JSON.parse(arg)).not.toThrow();
    const parsed = JSON.parse(arg);
    expect(parsed.event).toBe("bare.event");
  });

  it("merges all detail keys into the top-level JSON object", () => {
    log.error("merge.test", { userId: "u1", lessonId: "l1", code: 500 });
    const arg = (console.error as ReturnType<typeof vi.spyOn>).mock.calls[0][0];
    const parsed = JSON.parse(arg);
    expect(parsed.userId).toBe("u1");
    expect(parsed.lessonId).toBe("l1");
    expect(parsed.code).toBe(500);
  });

  it("serializes nested objects in detail", () => {
    log.info("nested", { meta: { a: 1, b: [2, 3] } });
    const arg = (console.log as ReturnType<typeof vi.spyOn>).mock.calls[0][0];
    const parsed = JSON.parse(arg);
    expect(parsed.meta).toEqual({ a: 1, b: [2, 3] });
  });
});
