# Activate daily GitHub crawling (translation deferred)

Repository: https://github.com/merinm488/nedaam

GitHub Actions can run the crawler daily without an always-on laptop. Holm hosts the live app. Automatic model translation is now deferred at the owner's request: the scheduled workflow uses `--no-translate`, requires no Hugging Face account/token and downloads no translation model.

## Current status

The repository's original `LICENSE` is preserved. App/workflow changes remain local and unpushed. The earlier push dry run returned 403. Authentication must be configured before publishing the prepared code; merely editing a local workflow does not activate its schedule.

## Restrict write access to Nedaam only

`gh auth login --web --scopes workflow` uses GitHub OAuth scopes. Those scopes are **not a one-repository permission boundary**. Cancel the browser authorization and press Ctrl+C in Terminal if it has not been approved. If already approved and unwanted, review/revoke **GitHub CLI** in GitHub Settings → Applications → Authorized OAuth Apps; revoking it can affect other CLI sessions that use that authorization.

Create a **fine-grained personal access token**, not a classic token:

1. Open https://github.com/settings/personal-access-tokens/new .
2. Set a descriptive name, e.g. `Nedaam setup`, and a short expiry such as 30 days.
3. Choose resource owner **merinm488**.
4. Under Repository access select **Only select repositories**, then **nedaam** only.
5. Grant these repository permissions:

| Permission | Access | Needed for |
| --- | --- | --- |
| Contents | Read and write | Push the app code |
| Workflows | Read and write | Push `.github/workflows/crawl.yml` |
| Metadata | Read-only (automatic) | Basic repository access |

Do not grant account/organization permissions or select all repositories. The token may still read publicly available information, but it must not have write access to other repositories.

Optional only if using CLI/API instead of the GitHub website for setup: **Secrets: read/write** lets the CLI add the upload signing secret; **Actions: read/write** lets it trigger/manage the first workflow run. These remain restricted to the selected repository. Neither is needed merely to push code and operate the Actions/Secrets browser UI.

Token permissions, not `gh auth setup-git`, control repository access. There is no need to run a hostname-wide `gh auth setup-git` here.

### Use the token without browser OAuth

GitHub recommends `GH_TOKEN` for a fine-grained token. In macOS's default zsh Terminal, this prompts without echoing the token or putting its value into shell history:

```sh
read -s "GH_TOKEN?Paste the Nedaam-only token (hidden): "
printf '\n'
export GH_TOKEN
```

Do not type `export GH_TOKEN=<actual-token>` into history, save it in the repo, or paste it into chat. This environment variable is available only to commands launched from that Terminal. It does **not** automatically authenticate a separate coding-agent process.

## Review and push the code from that same Terminal

```sh
cd /Users/merin/Developer/nedaam
git status --short
git add .
git diff --cached --stat
# Confirm .local/, artifacts/, .venv/ and node_modules/ are absent.
git commit -m "Build Nedaam bilingual Kerala benefits finder"
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main
```

The one-off Git credential helper uses `GH_TOKEN` for this command without replacing global Git settings or writing the token into the remote URL. Configure your Git author name/email if Git asks. If remote work has appeared, fetch and reconcile it; do not force push.

## Add the single required Actions secret

Open https://github.com/merinm488/nedaam/settings/secrets/actions → **New repository secret**.

- Name: **`NEDAAM_IMPORT_PRIVATE_KEY`**
- Value: the complete existing key from `.local/import-private.pem`.

To copy the key on this Mac without printing it:

```sh
cd /Users/merin/Developer/nedaam
pbcopy < .local/import-private.pem
```

Paste it only into GitHub's secret-value field, save it, then clear the clipboard:

```sh
printf '' | pbcopy
```

If the fine-grained token also has the optional repository **Secrets** permission, the CLI can upload the file directly instead of using the clipboard:

```sh
gh secret set NEDAAM_IMPORT_PRIVATE_KEY \
  --repo merinm488/nedaam < .local/import-private.pem
```

Do not generate another key: this one matches the public key deployed in `api/import-key.json`. Never commit or share it. No Holm PAT or GitHub PAT belongs in Actions secrets for this workflow, and **`HF_TOKEN` is not required**.

## First run

1. Open the repository's **Actions** tab and enable workflows if requested.
2. Select **Refresh official scheme catalogue** → **Run workflow** on `main`.
3. Check the source summary, `pending.json` artifact and successful publish step.
4. Open Nedaam → **Our sources** and check the timestamps. Failed sources retain their previous successful-check time.

Daily schedule: **01:00 UTC / 06:30 IST**. GitHub can delay runs; the workflow must be on the default branch and schedules may be disabled after prolonged repository inactivity. The job timeout is 30 minutes; public source artifacts are retained for 14 days.

After setup, remove the temporary token from this Terminal:

```sh
unset GH_TOKEN
```

The scheduled job uses GitHub's automatically supplied, read-only repository token plus the upload-only signing secret—not your fine-grained setup token. Expiry of the setup token does not itself stop an already configured schedule.

## What updates without translation

- Existing, unchanged bilingual entries can be checked again and have successful-check timestamps refreshed.
- Source failures, missing entries and detected changes are recorded honestly.
- Records with existing valid bilingual text may publish.
- New/changed content without the required bilingual text goes to the pending report. Existing published content is retained and flagged; no English or Malayalam translation is fabricated.

Daily source checking can therefore be enabled now, but it does **not** imply that every new scheme can appear automatically while translation is deferred. The English/Malayalam interface and existing summaries continue working. `TRANSLATION.md` is optional future setup, not a prerequisite.

## Costs and troubleshooting

Public-repository standard Actions runners are generally free subject to GitHub's current terms. Private repositories consume plan minutes/storage; check billing before enabling. Translation-model downloads and inference are not part of the current workflow.

- **Push 403:** check selected repository and Contents/Workflows permissions; ensure the intended `GH_TOKEN` is used. Do not widen to all repositories.
- **Missing workflow:** push `.github/workflows/crawl.yml` to the default branch first.
- **Missing publishing secret:** add `NEDAAM_IMPORT_PRIVATE_KEY`.
- **Import 401:** verify the existing private key matches the deployed public key; never print it for debugging.
- **Import 409:** stale run or accidental scheme removal was refused. Start a fresh run that retrieves the live catalogue.
- **Source 403/robots denial or TLS failure:** do not bypass access restrictions or disable TLS verification.
- **Pending translation:** expected in the current no-translation mode. Do not remove data-safety guards to clear the pending list.
