# Job Poster Automator — Chrome Extension

A Chrome Extension (Manifest V3) that automates posting a job on **LinkedIn** (and, best-effort, other portals like **Naukri**). Click one button in the popup and the extension opens the job-posting page, fills the form across every step, and publishes the job.

Currently uses **hardcoded mock job data**. Backend integration is planned (see *Future Work*).

---

## How It Works (end to end)

```
Popup (Post Job button)
        │  chrome.runtime.sendMessage({ action: 'START_JOB_POSTING' })
        ▼
Background service worker
        │  - If the active tab is already a supported portal → inject there
        │  - Otherwise open the default LinkedIn job-posting URL, wait for load
        │  - chrome.scripting.executeScript → inject dist/content.js
        ▼
Content script (dist/content.js) runs in the page
        │  1. getActiveConfig()  → detect portal from hostname
        │  2. Adaptive engine loop (max 15 rounds):
        │        - stop if on error page
        │        - stop if on "posted" confirmation page
        │        - fill any configured fields present on the page
        │        - click the best Forward / Terminal button
        │  3. On terminal button → markJobPosted(id) → "Job Posted Successfully"
        ▼
On-page status banner + console logs show progress
```

### Why an adaptive loop instead of fixed steps?
LinkedIn's job-posting flow differs **per account** (some show Company, some don't; the AI auto-drafts a description, step order varies). Other portals differ entirely. So instead of hardcoding "fill title → click Next → fill description...", the engine repeats:

1. **Fill** whatever known fields exist on the current page.
2. **Click** the highest-priority navigation button (publish button preferred over next/continue).
3. **Wait**, then repeat — stopping on success, an error page, or two rounds with no progress.

This makes the same code drive any step order and (best-effort) any portal.

---

## Key Behaviors / Edge Cases Handled

- **Per-account UI variance** — Company field filled only if present; missing fields skipped, not fatal.
- **Typeahead fields** (title, company, location) — types the value, then picks the first dropdown suggestion. Stale draft values (e.g. a leftover "frotend") are cleared before typing.
- **Overwrite fields** — title, company, and description are marked `overwrite` so our data replaces any saved draft / AI-generated text.
- **LinkedIn AI description** — if LinkedIn auto-drafts a description, the engine clicks **Stop**, then replaces the text with `jobData.description` using `execCommand('insertText')` (so rich editors register it). Description must be **≥200 characters** or LinkedIn blocks Continue.
- **Error page detection** — if LinkedIn redirects to `client-error/?state=draft_failed`, the engine stops with a clear message instead of looping.
- **Confirmation detection** — stops and marks posted when a "job is live / posted" screen appears.
- **No-progress guard** — after 2 idle rounds, pauses and dumps a `PAGE DISCOVERY` log of all buttons/inputs/labels to the console for debugging.

---

## Build

The content script is authored as ES modules under `src/content/` and bundled
by **esbuild** into one self-contained file that the extension injects.

```bash
npm install      # one-time
npm run build    # src/content/index.js → dist/content.js
npm run watch    # rebuild on change
```

`dist/content.js` is the shipped artifact — **rebuild it after editing anything
under `src/content/`**. There is no more hand-maintained bundle; `src/` is the
single source of truth.

---

## Folder Structure

```
Extension/
├── manifest.json                 # MV3 manifest: permissions, background, popup
├── package.json                  # esbuild + build scripts
├── README.md                     # this file
├── dist/
│   └── content.js                # ★ generated bundle — the injected script
└── src/
    ├── popup/
    │   ├── popup.html             # popup UI (title + Post Job button)
    │   ├── popup.css              # popup styling
    │   └── popup.js               # sends START_JOB_POSTING to background
    ├── background/
    │   └── background.js          # opens/targets tab, injects dist/content.js
    ├── content/
    │   ├── index.js               # injected entry point (wait → load job → run)
    │   ├── engine.js              # portal-agnostic multi-step loop
    │   ├── config.js              # per-portal field/button config (add portals here)
    │   ├── fields.js              # locate + fill text/rich/select/typeahead fields
    │   ├── dom.js                 # low-level DOM helpers (find, set value, visibility)
    │   ├── page-state.js          # error/success/discovery detection
    │   ├── ui.js                  # on-page status banner
    │   └── timing.js              # tunable delays
    ├── services/
    │   ├── jobService.js          # job data + markJobPosted (mock; future API)
    │   └── syncService.js         # status sync (future backend)
    ├── data/
    │   └── mockJobData.js         # placeholder job data
    └── utils/
        ├── logger.js              # log() helper
        └── delay.js               # sleep(ms)
```

> The injected code is generated — edit modules under `src/content/`, then
> `npm run build`. `dist/content.js` must be present in the packaged extension.

---

## What It Uses

| Area | Technology |
|------|------------|
| Platform | Chrome Extension **Manifest V3** |
| Language | JavaScript (ES6+), `async`/`await` only |
| Background | Service worker (`chrome.runtime`, `chrome.tabs`, `chrome.scripting`) |
| Injection | `chrome.scripting.executeScript` |
| DOM readiness | `MutationObserver` + polling (`waitForElement`) |
| React inputs | Native value setter + dispatched `input`/`change` events |
| Rich editors | `document.execCommand('insertText')` with `innerHTML` fallback |
| Selectors | aria-labels, placeholders, visible text, label-for — **no brittle CSS classes** |
| Permissions | `tabs`, `scripting`; hosts: `linkedin.com`, `*.naukri.com` |

---

## Configuration

### Job data
Edit `src/data/mockJobData.js` (consumed by `JobService.getJobData()`), then
`npm run build`:

```js
const mockJobData = {
  id: 1,
  title: "Frontend Developer",
  company: "Tech Corp",
  description: "≥200 characters required by LinkedIn ...",
  location: "Bangalore",
  jobType: "Full-time",
  experienceLevel: "Mid-Senior level"
};
```

### Adding / tuning a portal
Add an entry to `SITE_CONFIGS` in `src/content/config.js`, then `npm run build`.
Also add the host to `SUPPORTED_HOSTS` in `background.js` and to
`host_permissions` in `manifest.json`:

```js
{
  match: 'example.com',          // hostname substring
  name: 'Example',
  fields: [
    { key: 'title',       hints: ['Job Title'], overwrite: true },
    { key: 'description', hints: ['Description'], type: 'rich', overwrite: true },
    { key: 'location',    hints: ['Location'], typeahead: true },
    // type: 'select' for native <select> dropdowns
  ],
  forward:  ['Next', 'Continue', 'Save'],   // step-advance buttons
  terminal: ['Post Job', 'Publish'],        // final publish buttons
  successText: ['job posted', 'now live']   // confirmation page text
}
```

Unknown portals fall back to `GENERIC_CONFIG` (heuristic label matching).

---

## Load the Extension (Chrome Developer Mode)

0. Run `npm install && npm run build` so `dist/content.js` exists.
1. Open `chrome://extensions`.
2. Toggle **Developer mode** (top-right) ON.
3. Click **Load unpacked**.
4. Select the `Extension/` project folder (the one containing `manifest.json`).
5. Pin the extension. Make sure you are **logged into LinkedIn** (employer/posting access).
6. Click the extension icon → **Post Job**.

After any code change, run `npm run build` (or keep `npm run watch` running),
then click the **reload** ↻ icon on the extension in `chrome://extensions`.

---

## Debugging

- Open **DevTools → Console** on the job-posting tab.
- All logs are prefixed `[Job Poster]`.
- On an unknown page, the engine prints a **PAGE DISCOVERY** dump (every button, input, label) — use it to extend the portal config.
- A status banner at the top of the page shows the current step / failure reason.

---

## Future Work (backend integration)

- `services/jobService.js` `getJobData()` → fetch real jobs from API.
- `markJobPosted(id)` → POST status back to backend.
- `services/syncService.js` → sync posting status / results.
- Replace `mockJobData` with backend-provided job objects.

---

## Limitations (honest)

- Browser DOM automation is **inherently fragile** — portals change markup, throttle bots, and this usage may violate site Terms of Service.
- Cannot pass **login, captcha, or company verification** — you must be logged in first.
- **Custom (non-native) dropdowns** (div-based, common on Naukri) aren't handled generically yet — they need a per-portal click-then-pick handler.
- Naukri field hints are **unverified guesses** until tuned against its real DOM (use the PAGE DISCOVERY log).
- `execCommand` is deprecated but remains the most reliable way to write into rich editors in Chrome today.
