# Crawl audit: Nedaam and Radar

> Historical audit of the former Holm-runtime crawler. The owner subsequently clarified that collection must run locally. Generation 6 now serves owner-published snapshots without source networking; see [the current refresh guide](MANUAL_REFRESH.md) and [deployment evidence](DEPLOYMENT.md). The old permission request was withdrawn.

Inspected on 27 November 2026. This was a diagnostic audit, not a deployment or permission change.

## Conclusion

Nedaam's immediate production failure is an **unapproved Holm outbound-host request**, not a demonstrated HTML-parser failure. The existing crawler completed a real, isolated local crawl of the configured pension portal and extracted five schemes. The deployed Holm app remains blocked before its first source HTTP response.

For the requested one-site, manual-refresh pilot, the existing architecture is adequate for bounded public HTML extraction once its hosting permission is provisioned. Replacing the parser or renaming the network API will not grant outbound access.

## Verified Nedaam evidence

### Production

- App: https://mer-nedaam.fazt.sh (`holm_app_1QwYiYLKg0g9`).
- `GET /api/refresh` reported `failed / HOLM_NETWORK_PENDING`.
- The attempted URL was `https://welfarepension.lsgkerala.gov.in/robots.txt`.
- `httpStatus` and `lastSuccessAt` were null; zero schemes were extracted.
- Read-only inspection with `holm @zyt-space request show req_0o5D5bZWQ7tw --format json` confirmed `status: pending`, kind `net`, target `welfarepension.lsgkerala.gov.in`, for this app.

The error message is therefore reporting a real hosting-policy decision. It is not a permission demanded by the government website or a browser CORS failure.

### Existing code path

1. `web/app.js` handles the explicit Refresh button.
2. `web/lib/refresh.js::performRefresh` sends `start`, then bounded `step` requests to `/api/refresh`.
3. `api/main.js` routes these requests to `refreshAction`.
4. `api/pension-refresh.js::fetchPage` uses `env.holm.net.fetch`.
5. `holm.json` declares the pension hostname in `net.hosts`. This declaration requests access; it does not itself approve access for this Space deployment.
6. Parsed, validated results are stored in `pension_state`; ordinary catalogue/status reads do not contact the source.

There is no active crawler worker, source-crawl schedule or GitHub Action. `scripts/manual-refresh.mjs` is a driver for the same Holm API, not an independent crawler. `/api/import` is deliberately retired with HTTP 410.

### Real local source test

The diagnostic invoked the existing `refreshAction` and parser with real Node HTTPS requests, the normal source allowlist and pacing, and **isolated in-memory storage**. No historical HTML fixture responses were used. No catalogue was uploaded to the live app.

| Source path | HTTP | Outcome |
| --- | --- | --- |
| `/robots.txt` | 200 | `User-agent: *`, `Allow: /` |
| `/index.aspx` | 200 | Allowed links discovered |
| `/Schemes.aspx` | 200 | Five scheme descriptions extracted |
| `/FAQs.aspx` | 200 | Public criteria page fetched |
| `/FAQs.aspx?pentypeid=1` | 200 | Criteria attached to pension 1 |
| `/FAQs.aspx?pentypeid=2` | 200 | Criteria attached to pension 2 |
| `/FAQs.aspx?pentypeid=3` | 200 | Criteria attached to pension 3 |
| `/FAQsEng.aspx?pentypeid=5` | 200 | Criteria attached to pension 5 |
| `/FAQs.aspx?pentypeid=6` | 200 | Criteria attached to pension 6 |
| `/FAQsEng.aspx` | 200 | Discovered English criteria page fetched |

Result: `completed`, five schemes, no crawl error. Schemes cover agricultural labourers, old age, disability, unmarried women over 50, and widows. Original Malayalam titles were retained; eligibility rules remain incomplete, as designed.

This supersedes the earlier maintenance observation **for this local test only**. It does not establish that the Holm server can reach the source after approval, or that the source will remain available. The diagnostic report was saved outside the deployment at `/tmp/nedaam-audit-live-crawl.json` (temporary local evidence).

`npm test` also passed all 33 existing tests. Those tests largely use fixtures; the real local crawl above is separate evidence.

## What Radar actually exposes

Public evidence inspected:

- https://radar.zyt.app/
- Its referenced public JavaScript bundle: `/assets/app/app-af23c8de08d3e7798605.js`.
- Its referenced Kerala aggregate: `/assets/app/kerala-d68c7efd988ad2853178.json`.
- https://radar.zyt.app/api/jobs?hub=kerala

Both the Kerala aggregate and jobs API reported **`snapshot: 2026-11-11`**. The jobs API returned **922 imported jobs** and **zero native posts** at inspection. The home configuration also identified the San Francisco and Berlin snapshots as 2026-11-11.

The Kerala aggregate lists Infopark (428), Technopark (298), Prathidhwani (190), Cyberpark (5) and Mitsogo (1). Radar's UI describes reading job-board listings on the snapshot date; for its international markets it names employers' Greenhouse, Lever and Ashby boards.

The visible flow is:

```text
Previously collected market data
  -> versioned aggregate JSON / jobs API
  -> browser filtering, matching and display
```

The browser reads same-origin JSON and APIs. Its visible market/jobs loading code does not initiate a new job-board crawl. Re-fetching an app API is not evidence of re-crawling upstream websites. Radar also has separate first-party employer-post features; those should not be confused with imported job-board freshness.

**Limit:** Radar's crawler/backend source and deployment grants are not available in this workspace or the accessible Space app list. Its public assets establish snapshot-based delivery, but do not reveal the crawler runtime, scheduler, import mechanism or whether an administrator previously granted networking. It would be incorrect to claim that Radar requires no Holm permission, uses a particular external runner, or continuously refreshes its scraped data based on this evidence alone.

## What was incomplete, versus what already works

- **Incomplete production provisioning:** the app was published with a Refresh action whose required network request was still pending. No successful deployed end-to-end extraction was established.
- **Not the immediate defect:** the GET-only parser/crawler implementation works against the currently accessible source in a local diagnostic.
- **Already matches phase one:** one hostname, explicit manual refresh, bounded discovery, saved results, and no source crawl on ordinary page load.
- **Operational limitation:** the tab drives the steps and must remain open, or a visitor must resume the run. It is not a durable background job.
- **Extraction limitation:** only specified public HTML page families are followed. Downloads, government orders, PDFs, postback-only navigation and complete machine-readable eligibility rules are not implemented.

## Recommended next step

Keep the current manual-only design for this pilot. The node owner should review the existing narrow host request through their own administrator access. Do not request or share an admin token. After approval, perform a real Refresh from the deployed app and verify saved schemes, criteria, successful-check timestamps and failure retention. Local success is not a substitute for that acceptance test.

If operating without Holm outbound access is a firm hosting requirement, that requires an explicitly provisioned, separately authorized crawler service and a secure job/result integration—not an app-only parser change or an unapproved proxy. That is a larger architecture decision. Obtain Radar's crawler repository/deployment description before claiming to reproduce its collection pipeline.

No runtime code, host grants, live catalogue or deployed app was changed during this audit.
