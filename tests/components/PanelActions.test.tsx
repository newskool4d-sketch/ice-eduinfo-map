import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import PanelActions from "@/components/panels/PanelActions";

const csv = vi.fn(() => "\uFEFF\"학교명\"\r\n");
const open = (disabled = false) => {
  const user = userEvent.setup();
  render(<PanelActions csvLabel="목록 CSV 저장" filename="인천_학교목록_2026-04-01.csv" csv={csv} disabled={disabled} />);
  return user;
};
afterEach(() => { vi.restoreAllMocks(); csv.mockClear(); });

describe("PanelActions", () => {
  it("makes the file only when it is asked for, under the given name", async () => {
    let saved: { name: string; href: string } | null = null;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { saved = { name: this.download, href: this.href }; });
    URL.createObjectURL = vi.fn(() => "blob:csv");
    URL.revokeObjectURL = vi.fn();
    const user = open();
    expect(csv).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "목록 CSV 저장" }));
    expect(csv).toHaveBeenCalledOnce();
    expect(saved).toEqual({ name: "인천_학교목록_2026-04-01.csv", href: "blob:csv" });
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("does not offer an empty file", () => {
    open(true);
    expect(screen.getByRole("button", { name: "목록 CSV 저장" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "링크 복사" })).toBeEnabled();
  });

  it("copies the address of the screen and says so", async () => {
    const user = open();
    await user.click(screen.getByRole("button", { name: "링크 복사" }));
    expect(await navigator.clipboard.readText()).toBe(window.location.href);
    expect(screen.getByRole("status")).toHaveTextContent("복사했습니다");
    expect(screen.queryByLabelText("공유 주소")).toBeNull();
  });

  it("shows the address to copy by hand where the clipboard is closed", async () => {
    const user = open();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    await user.click(screen.getByRole("button", { name: "링크 복사" }));
    expect(screen.getByLabelText("공유 주소")).toHaveValue(window.location.href);
    expect(screen.getByRole("status")).toHaveTextContent("선택해 복사");
  });
});
