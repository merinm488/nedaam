# Superseded implementation — reference only

The owner replaced daily multi-portal GitHub crawling with a manual, pension-only Holm crawl. Files in this directory describe the previous design and must not be followed as current setup instructions.

- The archived Actions YAML is outside `.github/workflows/` and is not an active workflow.
- The previous signing-key importer now returns HTTP 410. Old publishing keys cannot update the current catalogue.
- No GitHub or Hugging Face token is required for manual refresh.
- Archived scripts have not been adapted to their new directory and are not supported entry points.
- The old public catalogue remains in Holm storage so existing private bookmarks/notes can still resolve. It is excluded from current discovery.

See the root README and `docs/MANUAL_REFRESH.md` for the current design.
