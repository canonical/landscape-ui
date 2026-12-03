# CI/CD Workflows

This is a reference for the workflows under `.github/workflows/` other than Integration Tests, which has its own deep-dive doc: [docs/integration-testing.md](integration-testing.md) (including the SHA-pinned third-party actions convention — unique to that workflow).

Agents must follow these triggers, job orders, and guardrails when touching `.github/workflows/`.

## Validate (`validate.yml`)

**Trigger:** PR → `main`, `release/**`, `point/**`, `beta/**`; merge queue (`merge_group`).

Independent jobs, except that **Vitest** waits for its shards:

- **ESLint** — `pnpm run typecheck` (`tcm:run`, then `tsgo` over the root, node and e2e projects), then `pnpm eslint --cache --concurrency=4` (which still runs if the type check fails)
- **Prettier** — `pnpm prettier --check src`
- **Stylelint** — `pnpm stylelint "src/**/*.module.scss"`
- **Playwright** (self-hosted; `ubuntu-latest` for fork PRs; `mcr.microsoft.com/playwright:v<version>` container) — matrix over `saas` / `self-hosted`; builds with `pnpm run build:e2e` (Vite only, `VITE_ROOT_PATH=/`), checks the image ships the browsers the installed `@playwright/test` expects, installs Chromium, runs the matching project with 4 workers against the `dev` backend (`vars.API_PROXY_TARGET`), uploads `playwright-report-<target>`
- **Vitest (shard n/m)** (self-hosted; `ubuntu-latest` for fork PRs) — `m` is `strategy.job-total`, the number of entries in `matrix.shard`; runs `pnpm exec vitest run --coverage --shard=n/m` with the blob reporter, `VITEST_SHARD` set so `vitest.config.ts` skips the coverage thresholds (they are enforced after the merge), `VITE_ROOT_PATH=/portal/` and `NODE_OPTIONS=--max_old_space_size=4096`; uploads `vitest-blob-<n>`, kept for 1 day (a missing blob only warns, since the shard has already failed)
- **Vitest** (always `ubuntu-latest`; merging blobs is light, and a GitHub-hosted runner measured faster than self-hosted. This needs Vitest 5, whose blobs merge across runners with different checkout roots. No `dev` environment or `VITE_*` env, since it runs no tests) — `needs` the shards and runs even if they failed (`!cancelled() || github.base_ref != 'main'`). It runs `pnpm exec vitest --merge-reports=vitest-blob --coverage` on whatever blobs were uploaded, which fails on any failed test, annotates failing tests on the PR (no `--reporter`, so Vitest's `github-actions` reporter stays on) and enforces the `vitest.config.ts` coverage thresholds on the merged coverage; uploads `vitest-report` from `reports/`; then fails unless every shard succeeded
- **Changeset** — fails the PR unless it _adds_ a file under `.changeset/*.md` (excluding `README.md`). An empty changeset (`pnpm changeset --empty`) satisfies it. Beta Release Prep and beta forward-port PRs are exempt (they consume changesets): the step is skipped only when the PR is opened by `landscape-packager[bot]`, from this repository, from `beta-prep/*` into `beta/*` or from `beta-forward-port/*` into `main`. The step, not the job, is skipped, so the required check still reports success.

**Rule:** fork PRs get no `vars.*` (the `dev` environment's variables come through empty), so the Playwright and Vitest `VITE_API_*` env lines fall back to literal defaults only when `github.event.pull_request.head.repo.fork` is true; keep those defaults in sync with `.env.production`, and never add a secret to either job. Fork PR runs stay on GitHub-hosted runners; merge-queue runs (`merge_group` has no fork flag) use self-hosted runners for Playwright and the Vitest shards (the `Vitest` merge job always runs on `ubuntu-latest`), which is safe because entering the queue requires an approving code-owner review.

**Rule:** the required checks are the job names `ESLint`, `Prettier`, `Stylelint`, `Playwright (SaaS)`, `Playwright (self-hosted)`, `Vitest` and `Changeset`. Renaming one, or moving a gate (such as the type check) into a new job, silently drops it from the merge gate until the ruleset is updated. A required check that is skipped counts as passing, so a job that aggregates others (like `Vitest`) must run even when they fail and must fail on any non-`success` result. `Vitest` skips only after a cancel on PRs to `main`, where the merge queue re-runs Validate; keep it running after a cancel for `release/**`, `point/**` and `beta/**`, which have no merge queue.

**Rule:** `@typescript/native-preview` (`tsgo`) is pinned next to `typescript` 6, which stays because typescript-eslint and `pnpm build` (the release and security-scan builds) need the JS compiler API. Do not install the stable `typescript@7` package under an alias: its `tsc` bin takes over `node_modules/.bin/tsc`. Every project plain `tsc` checks must stay in `typecheck`, and so must `e2e/tsconfig.json`. It extends the root `tsconfig.json` because e2e helpers import from `src`, so it also lists the ambient app files those imports need (`src/**/*.d.ts`, the React Query `Register` augmentation in `src/context/reactQuery.tsx`); add new ones there.

**Rule:** do not persist `.eslintcache` between runs. ESLint keys the cache on file content only, so with type-aware rules a file is not re-linted when a type it imports changes.

## Changeset Version (`changeset-version.yml`)

**Trigger:** push → `main`.

Maintains the "Version Packages" PR via `changesets/action@v1` + `scripts/manual-version-update.cjs`. No build, no tag, no publish — `main` is the integration trunk and CHANGELOG baseline, not a publish target; betas are cut on `beta/**` (see Beta Release Prep below), point releases ship from `point/**`, stable from `release/**`.

**Rule:** do not add a build or `ppa-build-*` step here.

## Beta Release Prep (`beta-release-prep.yml`)

**Trigger:** called by the beta release workflow for unprepared pushes; also supports `workflow_dispatch` on beta branches.

Runs `scripts/beta-version-update.cjs` and opens a `beta-prep/<version>` PR against the beta branch that rolls pending changesets into `CHANGELOG.md`, adds the `YY.MM~beta.N` stanza to `debian/changelog`, and sets `package.json` to `YY.MM-beta.N`. See `RELEASES.md` §5a.

**Rule:** the Landscape Packager App opens prep PRs so standard checks run. `validate.yml` waives only the new Changeset requirement for this repository's `landscape-packager[bot]` PRs from `beta-prep/*` into `beta/*` (and forward-port PRs from `beta-forward-port/*` into `main`). Prep writes the beta heading even when there are no summaries.

**Rule:** a re-run refuses to overwrite a `beta-prep/*` branch that has commits not made by the workflow (such as the release owner's CHANGELOG edits), and pushes with `--force-with-lease` against the state it checked. `scripts/beta-version-update.cjs` needs `dpkg` to keep `debian/changelog` in version order.

## Beta Release and PPA Build (`beta-release.yml`)

**Trigger:** push → `beta/**` (no manual dispatch). A beta push routes an unprepared branch to prep, a prepared untagged version to publication, or an already tagged version to skip. Publication validates the exact UI heading and Debian version, builds `/portal/` once and retains the dist and source artifacts for 30 days. It does not open a Version Packages PR.

**Trust boundary:** only `upload-jammy` runs in the `launchpad-beta` environment, whose deployment branch rule is `beta/*` (the Actions push trigger is `beta/**`; a nested branch such as `beta/a/b` starts the workflow but cannot reach the key), and it holds the only Launchpad secret, `LAUNCHPAD_GPG_PRIVATE_KEY`. Actions has no Launchpad copy credential. The reviewed `beta-prep/*` merge is the approval; the environment adds none. The key lives only in the environment, never as a repository secret: a repository secret would still be readable from an environment job and from any branch's workflow. `resolve-publication` only reads the public Launchpad API.

The workflow signs and uploads only the Jammy source with `LAUNCHPAD_GPG_PRIVATE_KEY`. It checks Launchpad for acceptance even after an ambiguous `dput` result; the accepted upload must match the original run and SHA.

On a beta push, asset publication must succeed before the upload. A run whose beta branch has advanced before the asset push fails there; use the run for the current tip. An asset push can succeed before a later PPA failure, so the asset branch alone does not establish that a beta shipped. Locally, beta metadata validation requires `dpkg-parsechangelog` for prepared branches.

**Copies are made by the release owner, locally, for every beta.** The operator sequence is: wait for the Jammy binary → run the local copy command → wait for it to confirm both copies → **Re-run failed jobs** on the original Actions run.

1. `upload-jammy` writes the PPA, package, full Debian version, run ID, commit and exact copy command to its job summary.
2. `resolve-publication` reads all three series once, with no polling, and has a 20-minute timeout that covers only retries of transient HTTP errors. If CI runs before publication finishes, the expected result is a fast, actionable failure: it names what is missing or pending (the Jammy binary, Noble or Resolute) and repeats the command in its summary. It never waits for Launchpad or for a person.
3. Once the Jammy binary is published, the release owner runs the command from a landscape-ui checkout, with `python3-launchpadlib` installed and their own Launchpad login (browser authorization on first use):

   ```sh
   python3 scripts/launchpad-beta.py copy <Debian version> --ppa <PPA> --marker Landscape-UI-Beta:<run ID>:<full SHA>
   ```

   It finds the Jammy upload whose `.changes` carries that run's ID and SHA, confirms the published Jammy source came from that upload (its `packageupload_link`), and takes the build ID of its published `landscape-dashboard` binary. It then copies the existing build, binaries included, to Noble and Resolute in the same PPA. It never rebuilds or uploads, and waits (bounded) until both copies publish.

   **What a rerun guarantees.** Before any copy request, the command reads both Noble and Resolute; if either publishes another build, it stops without copying anything. A destination that already publishes the Jammy build, or shows a pending copy, is left alone, and only a destination with no publication and no recorded request is copied. Launchpad copies are asynchronous and its API cannot list queued or failed copy jobs, so a missing publication does not prove nothing was requested. The command therefore records each request in `~/.local/state/landscape-ui-beta/` (or `$XDG_STATE_HOME`) before submitting it, and will not submit that series again on its own while no publication is visible. Instead it stops with this procedure:

   1. Open the PPA's `+packages` page and read the copy notices at the top.
   2. If a copy of the package and version to that series is in progress, wait for it to finish, then rerun the command. It completes without a new request.
   3. If that copy failed, or there is no notice and still no publication, rerun with `--resubmit <series>`.

   The record exists only on the machine that made the request. One release owner should copy a given run. If someone else may have started a copy, check the `+packages` page before running the command. A wait that times out after submission also says not to resubmit: rerun later, and the command checks the copy without requesting it again.

4. After the command confirms both copies, the owner uses **Re-run failed jobs** on the original run. `resolve-publication` rereads all three series on every attempt, applying the same provenance check, and passes only if Jammy, Noble and Resolute all publish the exact version from this run's Jammy build ID. Jammy acceptance alone never authorizes a tag. A beta is tagged only after that pass.

A **Publication mismatch** error (another upload's Jammy publication, a different build in a destination, or a failed or superseded Jammy build) is not a retry case: investigate in Launchpad before doing anything else. A **Not published yet** error means: finish the sequence above, then rerun.

**Rerun the original failed run:** use **Re-run failed jobs** on that same run, never a new push or **Re-run all jobs** after an upload. The retry reuses the original `beta-source` artifact: compare its ID, digest and the logged file checksums across attempts. It recognizes the accepted upload by the run ID and SHA in the changelog marker, so it skips signing and upload. Copy locally once the Jammy binary is published, before rerunning, so the retry verifies both copies in one go. A new run that finds the version already accepted from another run stops at preflight, before any upload.

**Beta SBOM:** `beta-sbom.yml` scans the exact build SHA in parallel and retains `sbom-<version>-<full SHA>` (`landscape-ui.spdx.json` plus `beta-sbom-metadata.json`) for 90 days; it is not a tag dependency, and each respin gets its own artifact. To retrieve one within that window, find the publishing run with `gh run list --workflow beta-release.yml --branch beta/<version>`, then `gh run download <run-id> --pattern 'sbom-*'`. Match it to the tag by checking that `git rev-parse <version>^{commit}` equals the SHA in the artifact name and in `beta-sbom-metadata.json`. Trivy vulnerability reports, `secscan` and `sbom` branch writes for betas are a separate follow-up.

**Forward-port:** the `forward-port` job runs only after `tag` succeeds for a `landscape/self-hosted-beta` run, so alpha rehearsals and skipped or failed runs never forward-port. It replays the tagged cut's first-parent history that `main` lacks with `scripts/forward-port-beta.sh`, starting after the furthest `Landscape-Beta-Source` checkpoint recorded on `main` that is an ancestor of the tag, and the Landscape Packager App pushes `beta-forward-port/<version>` and opens the PR, so standard checks run. A retry finds the existing PR (open or merged) and does not open another; it refuses to overwrite a branch with non-bot commits. A replay conflict, or a commit touching `.github/workflows/` (which the App cannot push), fails only this job: replay manually in a PR to `main` with the same trailer, without repeating publication or moving the tag.

Run `python3 scripts/test-beta-release.py` for local routing, packaging, publication and forward-port checks; it needs `dpkg-dev` and `debhelper`.

## Release and PPA Build (`release-and-build.yml`)

**Trigger:** push → `release/**` or `point/**`; `workflow_dispatch` (guarded to those refs).

- **process-release** — computes the version (`scripts/calculate-version.cjs`), derives the per-branch `ppa-build-*` destination, resolves stable promotion (highest `release/YY.MM` on origin, or the `STABLE_RELEASE_BRANCH` override), and sets `should_build=false` when `v<version>` is already tagged (no-op rebuild guard). When building: version bump → production build (`VITE_ROOT_PATH=/portal/`) → force-publish `dist/` to the destination branch → tag `v<version>` → mirror to `ppa-build-stable` if promoted.
- **build-deb** — needs `process-release`; builds the unsigned `.deb` from the `dist` artifact.

**Rule:** do not change branch selection, the `should_build` tag guard, or the tag-after-deploy ordering.

## Security Scan (`security.yaml` + `security-scan.yaml`)

**Trigger (`security.yaml`):** completion of a **Release and PPA Build** run, whatever its conclusion, → the branch it published (the record is force-pushed before the tag and deb steps, so a run that failed afterwards still shipped a build; `meta` fails when nothing was published); `workflow_dispatch` (optional `ref` input, defaults to the dispatching branch); weekly cron (`0 3 * * 1`).

SSDLC evidence for the shipped product (SEC0025 vulnerability scanning, SEC0027 SBOM). The product is the `landscape-dashboard` `.deb` (the package name from `debian/control`) of bundled static assets, which carries no package metadata of its own, so the SBOM and the vulnerability report come from `pnpm-lock.yaml` (production dependencies only) and the `.deb` is what goes to the central scanner.

`security.yaml` only picks branches and fans out; `security-scan.yaml` is the reusable `workflow_call` that scans one branch (`ref` input). One scan per branch and trigger runs at a time: release-triggered scans queue rather than cancel, so a scan already in progress finishes its evidence run, while manual and scheduled scans cancel an older in-progress one. Builds published faster than they can be scanned are not each scanned individually: GitHub keeps one pending run per group and `meta` reads the `ppa-build-*` tip, so the next scan describes the latest build, which is also the only one the PPA ships.

- **targets** — the branch list: the branch a release just published, the dispatch `ref`, or on the weekly schedule `main` plus every branch in the `SUPPORTED_RELEASE_BRANCHES` repo variable (fallback: the highest `release/YY.MM` on origin). Shipped releases are therefore rechecked for newly disclosed CVEs without anyone pushing to them. The scan hangs off the release workflow rather than the push that triggered it because on a push the build has not been published yet, so the scan would still describe the previous release.
- **scan** — matrix over that list calling `security-scan.yaml` with `contents: write` as the cap; `fail-fast: false` so one red branch does not cancel the others.

Inside `security-scan.yaml`:

- **meta** — the published version and the commit it was built from, read out of the branch's `ppa-build-*` tip, whose subject `release-and-build.yml` writes as `Build v<version> from <branch> [<sha>]`; plus the SSDLC cycle (from the `release/YY.MM` or `point/YY.MM.N` name, calendar fallback elsewhere) and the secscan channel (`candidate` while the published version is `-rc`, `stable` after, `edge` off release refs). The publish record is the authority here rather than `scripts/calculate-version.cjs`: the script is resolved from the scanned branch, and the oldest release branches do not carry it while older ones derive the build number from `GITHUB_RUN_NUMBER`, which in this workflow is this run's number rather than the release build's. A branch with no `ppa-build-*` record has shipped nothing and fails the scan with that message. Off release refs (`main`) nothing is published, so the tip is scanned and labelled `<branch>-<short sha>`.
- **sbom** — Trivy `fs` scan of the lockfile → SPDX JSON artifact (90 days). Read-only.
- **persist-sbom** (release/point refs only) — downloads that artifact and commits it to the unprotected `sbom` branch as `<release branch>/landscape-ui.spdx.json` (e.g. `release/26.10/landscape-ui.spdx.json`), next to a `commit` file holding the scanned SHA, with a fetch-reapply-retry loop (3 attempts) so concurrent pushes from different release branches never need a rebase. Overlapping scans of the same ref (a weekly run and a release publish) are safe too: a run only writes when its commit is newer than the one in the `commit` file, so the newest scan wins whichever finishes last and reruns of an unchanged release add no commits. The recorded commit is fetched before that comparison, since it can come from a run that started after this one checked out, and the overwrite happens only when the recorded commit is an ancestor of the scanned one; if the two cannot be ordered (diverged history, or git cannot compare them) the job fails rather than defaulting to an overwrite. Release and point branches are ruleset-protected and refuse direct pushes, so the SBOM cannot live next to the code. One file per branch keeps the history diffable between versions; GitHub artifact retention alone is not enough for the SSDLC review. The only job with `contents: write`, kept apart from the Trivy step so the third-party action never runs with a token that can push, and it checks out the workflow's own ref rather than the scanned commit, so release-branch code is never on disk next to that token.
- **vulnerability-report** — Trivy `fs` scan → full unfiltered JSON report artifact (every severity, fixed or not, for the SSDLC vulnerability tracker), then a gating pass that fails on fixable HIGH/CRITICAL findings. Both scans are pointed at an empty ignore file outside the checkout, so a `.trivyignore` on the scanned branch cannot hide findings from either.
- **build-deb** (release/point refs only) — same production build inputs and `dpkg-buildpackage` steps as `release-and-build.yml`, at the anchored commit, so the scanned `.deb` matches what that workflow published. It installs without the pnpm cache: a cache written while installing from the scanned commit would be served to runs on `main`.
- **secscan** (self-hosted, release/point refs only, 30-minute timeout) — submits the `.deb` to `canonical-secscan-client` (`--format deb --type package --base jammy`) with the SSDLC metadata. The job fails unless the client reports `Scan has succeeded.` (it exits 0 on a scan that broke on the service side, with the scan log on stderr, which the results artifact captures); after that the scanner's exit code becomes the job's exit code (100 = findings remain, 101 = stale exclusions), except that 100 passes when the `Target vulnerabilities:` list is empty, because the client also counts the jammy environment's own baseline CVEs, which are never zero and not ours.

**Rule:** preserve the publish-record anchor in `meta`, the `Scan has succeeded.` check and exit-code propagation in `secscan`, exit-code propagation in `vulnerability-report`, the unfiltered report (SEC0025 says do not delete findings), the SBOM commit race protection, and the read-only default token. Keep the deb build steps in sync with `release-and-build.yml`.

**Per cycle, by hand:** download the SBOM, the Trivy report and the secscan results from the release-branch run and file them in the SSDLC Artifacts folder for the cycle; copy findings into the vulnerability tracker with the team's assessment. Keep `SUPPORTED_RELEASE_BRANCHES` current when a release goes out of support.

## Full TICS report (`tics-full.yml`)

**Trigger:** `workflow_dispatch`; monthly cron (`0 3 1 * *`).

- **unit-tests** — a single unsharded `pnpm exec vitest run --coverage` with the same env as Validate's Vitest shards; uploads `vitest-report`.
- **tics-report** — needs `unit-tests`; self-hosted TIOBE runner, `mode: qserver`, `installTics: true`, a per-run `tmpdir`, and a repository-wide `concurrency` group (self-hosted runners share machine state, so qserver runs must be serialized).

**Rule:** keep `pnpm run tcm:run` before the TICS step — it needs the generated CSS module declarations.

## API Contract Eval Loop (`api-contract-eval.yml`)

**Trigger:** `workflow_dispatch`; weekly cron (Mondays 06:00 UTC). Not part of the PR merge gate — informational only.

Runs `pnpm coverage:full` to produce the MSW contract-coverage report, deterministically diffs frontend-exercised routes against the Playwright API-contract specs (`pnpm eval:collect`), then asks an LLM to draft spec suggestions for the top-5 gaps (`pnpm eval:suggest`, needs `secrets.LLM_API_KEY`; OpenRouter by default). Uploads the `api-contract-eval-report` artifact even if the LLM step fails, but an LLM failure still fails the job; only the artifact upload is unconditional.

## CI Tooling Contracts

- **Node:** `26` · **pnpm:** `12` · **Install:** `require-lockfile: true` only
- **Playwright:** the Validate `e2e-tests` container tag (`mcr.microsoft.com/playwright:vX.Y.Z`) must equal `@playwright/test` in `package.json`; bump both in the same PR. Install browsers (`pnpm exec playwright install chromium`, no `--with-deps`, since the image has the deps) inside the job that runs them — never move this out
- **Checkout (Validate):** shallow (default depth) in every job except **Changeset**, which diffs against the base branch. Other workflows (`release-and-build`, `changeset-version`, `tics-full`, `security`, `security-scan`) still need full history in places (`fetch-depth: 0`); keep it there
- **Caching:** `pnpm/setup@v3` with `cache: true`

## Agents MUST NOT

- Suggest `npm`/`yarn` commands or change Node/pnpm versions.
- Add a build or publish step to `changeset-version.yml` — `main` does not ship.
- Change branch selection or the `should_build` tag guard in `release-and-build.yml`.
- Alter the publish-record anchor or exit-code propagation in `security-scan.yaml`'s `meta`, `secscan` or `vulnerability-report` jobs, or widen its default token beyond `contents: read`.
- Treat `api-contract-eval.yml` as a required merge check — it isn't one.
