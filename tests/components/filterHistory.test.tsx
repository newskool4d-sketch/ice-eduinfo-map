import { act, fireEvent, render, screen } from "@testing-library/react";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { afterFilterUpdate, trackFilterUpdate } from "@/lib/state/filterHistory";
import { useMapQuery } from "@/lib/state/urlState";

// After taehyeonglim/jb-edu-map's filterHistory and historyRaces tests (MIT).
describe("a navigation right after typing", () => {
  const pending = () => {
    const deferred = Promise.withResolvers<URLSearchParams>();
    trackFilterUpdate(deferred.promise);
    return deferred;
  };

  it("waits for the typed filter, and is dropped when the user goes Back meanwhile", async () => {
    const write = pending();
    const navigate = vi.fn(), dropped = vi.fn();
    afterFilterUpdate(navigate);
    expect(navigate).not.toHaveBeenCalled();
    write.resolve(new URLSearchParams("q=신정"));
    await write.promise;
    expect(navigate).toHaveBeenCalledOnce();

    const second = pending();
    afterFilterUpdate(dropped);
    window.dispatchEvent(new PopStateEvent("popstate"));
    second.resolve(new URLSearchParams("q=신정"));
    await second.promise;
    expect(dropped).not.toHaveBeenCalled();
  });

  it("does not follow a failed write, and the next one runs at once", async () => {
    const write = pending();
    const navigate = vi.fn();
    afterFilterUpdate(navigate);
    write.reject(new Error("history write failed"));
    await write.promise.catch(() => undefined);
    expect(navigate).not.toHaveBeenCalled();
    afterFilterUpdate(navigate);
    expect(navigate).toHaveBeenCalledOnce();
  });
});

function Harness() {
  const query = useMapQuery();
  return <>
    <output>{query.search}/{query.schoolLevel}</output>
    <button onClick={() => query.setSearch("전")}>prefix</button>
    <button onClick={() => query.setSearch("전주초등학교")}>complete</button>
    <button onClick={() => query.setSchoolLevel("elem")}>elementary</button>
    <button onClick={() => query.setView("statistics")}>statistics</button>
    <button onClick={() => query.setIssue("special-education")}>special</button>
    <button onClick={() => query.setIndicator("teachers_total")}>teachers</button>
    <button onClick={() => query.setRegion("52110")}>select</button>
    <button onClick={() => query.resetFilters()}>reset</button>
  </>;
}

describe("the search in the address", () => {
  let clockStart = 0;
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    // nuqs keeps its last flush time across adapters, so the mocked clock has to move on between tests.
    clockStart += 1000;
    await vi.advanceTimersByTimeAsync(clockStart);
  });
  afterEach(() => vi.useRealTimers());

  const open = (searchParams = "") => {
    const onUrlUpdate = vi.fn();
    render(<Harness />, { wrapper: withNuqsTestingAdapter({ searchParams, hasMemory: true, rateLimitFactor: 1, onUrlUpdate }) });
    return {
      press: async (name: string, ms = 1) => { fireEvent.click(screen.getByText(name)); await act(() => vi.advanceTimersByTimeAsync(ms)); },
      entries: () => onUrlUpdate.mock.calls.map(([update]) => ({ url: update.searchParams as URLSearchParams, history: update.options.history as string })),
    };
  };

  it("reaches the old entry before a click pushes a new one", async () => {
    const { press, entries } = open();
    await press("prefix");
    await press("complete");
    await press("statistics", 200);
    expect(entries().map(({ url, history }) => [url.get("q"), url.get("view"), history])).toEqual([
      ["전", null, "replace"],
      ["전주초등학교", null, "replace"],
      ["전주초등학교", "statistics", "push"],
    ]);
  });

  it("is cleared together with the level and the district by one entry", async () => {
    const { press, entries } = open("?q=전주&schoolLevel=elem&region=52110");
    expect(screen.getByRole("status")).toHaveTextContent("전주/elem");
    await press("reset", 200);
    expect(entries()).toHaveLength(1);
    expect(entries()[0].history).toBe("push");
    expect([...entries()[0].url.keys()]).toEqual([]);
    // With nothing left to clear, no entry is added that Back would have to go through.
    await press("reset", 200);
    expect(entries()).toHaveLength(1);
  });

  it("starts anew with another topic, but stays with another indicator or district", async () => {
    const { press, entries } = open("?q=전주&schoolLevel=elem");
    await press("teachers", 200);
    await press("select", 200);
    expect(entries().at(-1)!.url.get("q")).toBe("전주");
    await press("special", 200);
    expect(entries().at(-1)!.url.get("q")).toBeNull();
    expect(entries().at(-1)!.url.get("schoolLevel")).toBeNull();
    await press("complete", 200);
    await press("teachers", 200);
    expect(entries().at(-1)!.url.get("q")).toBeNull();
  });
});
