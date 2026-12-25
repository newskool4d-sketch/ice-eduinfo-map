"use client";

import { useEffect, useState } from "react";

import { downloadCsv } from "@/lib/export";

const BUTTON = "min-h-11 rounded-lg border border-line bg-surface px-3 text-xs font-medium hover:bg-paper disabled:cursor-not-allowed disabled:opacity-50";

/**
 * What to take away from a panel: its table as a CSV file, and a link to the same view.
 * The address holds the indicator, district, school, tab and search; the position of the
 * map is not part of it.
 */
export default function PanelActions({ csvLabel, filename, csv, disabled = false }: {
  csvLabel: string;
  filename: string;
  /** Called when the button is pressed, not on every render. */
  csv: () => string;
  disabled?: boolean;
}) {
  const [status, setStatus] = useState("");
  /** Set when the browser gives no access to the clipboard: the address is shown to copy by hand. */
  const [address, setAddress] = useState<string | null>(null);

  useEffect(() => {
    if (!status || address) return;
    const timer = setTimeout(() => setStatus(""), 5000);
    return () => clearTimeout(timer);
  }, [status, address]);

  const copy = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setAddress(null);
      setStatus("현재 화면의 링크를 복사했습니다.");
    } catch {
      setAddress(url);
      setStatus("아래 주소를 선택해 복사하세요.");
    }
  };

  return (
    <div className="ice-panel-actions space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BUTTON} disabled={disabled} onClick={() => { downloadCsv(filename, csv()); setAddress(null); setStatus("CSV 파일 저장을 시작했습니다."); }}>{csvLabel}</button>
        <button type="button" className={BUTTON} onClick={copy}>링크 복사</button>
      </div>
      <p role="status" className={status ? "text-xs text-ink-muted" : "sr-only"}>{status}</p>
      {address && (
        <label className="block text-xs">
          공유 주소
          <input
            readOnly
            type="url"
            value={address}
            onFocus={(event) => event.target.select()}
            className="mt-1 min-h-11 w-full rounded-lg border border-line bg-surface px-2"
          />
        </label>
      )}
    </div>
  );
}
