import type { Ask } from "./vworld";

/** A thousand buildings are about 0.4 MB of text. */
const MOST = 16 * 1024 * 1024;

/**
 * VWorld sends no CORS header with its building data, so a page cannot read them with
 * fetch (measured 2026-12-25). It offers them as a script that calls a function instead.
 * A script from another server could do anything on this page, so each one gets a frame
 * that may run scripts and nothing else: from in there it does not reach the page or what
 * the page has stored, and only text comes out.
 *
 * A srcdoc frame also inherits this page's Content-Security-Policy, so next.config.ts has
 * to allow api.vworld.kr in script-src as well; default-src 'self' there keeps the frame
 * from being sent to another site.
 *
 * From taehyeonglim/jb-edu-map (MIT), commits 14bfc4d and a4ec00b.
 */
export const askInFrame: Ask = (address, signal) => new Promise((resolve, reject) => {
  signal.throwIfAborted();
  const frame = document.createElement("iframe");
  const end = () => {
    removeEventListener("message", hear);
    signal.removeEventListener("abort", leave);
    // This also cancels a request that is still under way.
    frame.remove();
  };
  const leave = () => { end(); reject(signal.reason); };
  const hear = ({ source, data }: MessageEvent) => {
    if (!source || source !== frame.contentWindow) return;
    end();
    if (typeof data === "string" && data.length <= MOST) resolve(data);
    else reject(new Error("VWorld gave no answer"));
  };
  addEventListener("message", hear);
  signal.addEventListener("abort", leave);
  frame.setAttribute("sandbox", "allow-scripts");
  frame.hidden = true;
  // A script that loads without calling `answer`, such as an error page, fails at `onload`: the first message counts.
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://api.vworld.kr">
<script>const tell = (text) => parent.postMessage(text, "*"), answer = (data) => tell(JSON.stringify(data));</script>
<script src="${address}&callback=answer" referrerpolicy="no-referrer" onload="tell()" onerror="tell()"></script>`;
  document.body.append(frame);
});
