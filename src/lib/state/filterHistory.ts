/**
 * Typing replaces the current history entry a moment later (nuqs throttles the URL).
 * A click right after it pushes a new entry, and without this it would do so before the
 * query reached the old one: Back then came to a page that had lost the search.
 *
 * From taehyeonglim/jb-edu-map (MIT), commit e499006.
 */
let pendingFilters: Promise<URLSearchParams> | null = null;

export function trackFilterUpdate(update: Promise<URLSearchParams>): void {
  pendingFilters = update;
  const clear = () => {
    if (pendingFilters === update) pendingFilters = null;
  };
  void update.then(clear, clear);
}

/** Runs a navigation that pushes an entry, once the filters typed before it are in the URL. */
export function afterFilterUpdate(navigate: () => void): void {
  if (!pendingFilters) {
    navigate();
    return;
  }
  let cancelled = false;
  const cancel = () => { cancelled = true; };
  // Back/Forward cancels an intent that has not reached the URL yet.
  window.addEventListener("popstate", cancel, { once: true });
  const cleanup = () => window.removeEventListener("popstate", cancel);
  void pendingFilters.then(() => {
    cleanup();
    if (!cancelled) navigate();
  }, cleanup);
}
