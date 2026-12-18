import type { Metadata } from "next";
import Link from "next/link";
import { siteTitle } from "./shareMetadata";

export const metadata: Metadata = { title: `페이지를 찾을 수 없습니다 | ${siteTitle}` };

export default function NotFound() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 bg-paper px-6 text-center text-ink">
      <h1 className="text-lg font-semibold">페이지를 찾을 수 없습니다</h1>
      <p className="text-sm text-ink-muted">주소가 바뀌었거나 잘못 입력되었을 수 있습니다.</p>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium">
        {siteTitle}로 돌아가기
      </Link>
    </main>
  );
}
