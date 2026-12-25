import { afterEach, describe, expect, it } from "vitest";

import { askInFrame } from "@/lib/buildings/frame";

// After taehyeonglim/jb-edu-map's tests/components/buildingFrame.test.ts (MIT).
const ADDRESS = "https://api.vworld.kr/req/data?key=public-key&domain=https%3A%2F%2Fmap.example";
const frames = () => [...document.querySelectorAll("iframe")];
/** What `from` sends to the page. */
const say = (data: unknown, from: Window | null) => window.dispatchEvent(new MessageEvent("message", { data, source: from }));
const ask = (signal = new AbortController().signal) => {
  const answer = askInFrame(ADDRESS, signal);
  answer.catch(() => {});
  return { answer, frame: frames().at(-1)! };
};
const stillOpen = (promise: Promise<unknown>) => Promise.race([promise.then(() => false, () => false), new Promise((done) => setTimeout(() => done(true), 20))]);

afterEach(() => { for (const frame of frames()) frame.remove(); });

describe("the frame that runs VWorld's script", () => {
  it("may run scripts and nothing else, is not shown, and does not say who asks", () => {
    const { frame } = ask();
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.hidden).toBe(true);
    const inside = new DOMParser().parseFromString(frame.srcdoc, "text/html");
    expect(inside.querySelector("meta")!.outerHTML).toContain("default-src 'none'; script-src 'unsafe-inline' https://api.vworld.kr");
    const script = inside.querySelector<HTMLScriptElement>("script[src]")!;
    expect(script.getAttribute("src")).toBe(`${ADDRESS}&callback=answer`);
    expect(script.referrerPolicy || script.getAttribute("referrerpolicy")).toBe("no-referrer");
  });

  it("gives back the text and is gone", async () => {
    const { answer, frame } = ask();
    say('{"response":{}}', frame.contentWindow);
    expect(await answer).toBe('{"response":{}}');
    expect(frames()).toEqual([]);
  });

  it("is the only one that is listened to", async () => {
    const one = ask(), other = ask();
    say("from the page", window);
    say("from nowhere", null);
    say("from the other frame", other.frame.contentWindow);
    expect(await other.answer).toBe("from the other frame");
    expect(await stillOpen(one.answer)).toBe(true);
    say("its own", one.frame.contentWindow);
    expect(await one.answer).toBe("its own");
  });

  it.each([
    ["the script did not come or called nothing", undefined],
    ["something other than text comes out", { response: {} }],
    ["the text is far too long", "x".repeat(16 * 1024 * 1024 + 1)],
  ])("fails at once when %s", async (_when, data) => {
    const { answer, frame } = ask();
    say(data, frame.contentWindow);
    await expect(answer).rejects.toThrow("VWorld gave no answer");
    expect(frames()).toEqual([]);
  });

  it("goes, and the question with it, when the tile leaves the screen", async () => {
    const left = new AbortController();
    const { answer } = ask(left.signal);
    left.abort(new Error("gone"));
    await expect(answer).rejects.toThrow("gone");
    await expect(askInFrame(ADDRESS, AbortSignal.abort(new Error("already gone")))).rejects.toThrow("already gone");
    expect(frames()).toEqual([]);
  });
});
