# Live view of the local browser in the Studio

Status: accepted (2026-11-12, issues [#83](https://github.com/Garzafox/PerfectGenlabs/issues/83) and
[#84](https://github.com/Garzafox/PerfectGenlabs/issues/84))

A patchright script runs on the operator's Mac (`pnpm live:browser`). The Studio page "Navegador" shows a live view of
its page and lets the operator take control. This is the base for an assisted Instagram sign-up. It does not change
[ADR 0002](0002-semi-automated-channel-setup-in-the-portal.md) yet: the script does not fill the sign-up form.

## How it works

1. The helper starts `Page.startScreencast` through a CDP session and sends each JPEG frame over a WebSocket on
   `127.0.0.1:4777`.
2. The Studio draws the frames on a canvas. It connects again every 2 seconds when the helper is not running.
3. In `script` mode the script runs its steps, and the helper ignores Studio input.
4. In `person` mode the script waits before its next step. Studio clicks, scroll, keys and pasted text go to the page
   through `page.mouse` and `page.keyboard`, in the order the person gave them.
5. Each key message has the held modifiers, and the helper syncs its own modifier state to them. Then shortcuts such as
   Cmd+A work also when Cmd was down before the canvas had focus.

## Considered options

- **noVNC of a container desktop.** Full two-way sync, but Instagram sees a datacenter IP, and we must host it.
- **A hosted browser service.** The least work, but it costs money for each session and a third party gets the sessions.
- **Frames through Convex.** It works from any computer, but each frame is a database write.

## Consequences

- The Studio and the helper must run on the same computer. The page connects to `ws://127.0.0.1`.
- The helper accepts only the Studio origins. Other web pages cannot control the signed-in browser. Add an origin with
  `LIVE_BROWSER_ORIGINS`.
- Chrome allows `ws://127.0.0.1` from an HTTPS page. Safari can block it, so use Chrome for the Studio.
- The Chrome window must stay open. Chrome can stop new frames for a minimized window.
- File dialogs, drag and drop, and the browser's own popups (for example permission prompts) do not show in the live
  view. Use the Chrome window for them.
