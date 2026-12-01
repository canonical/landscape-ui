# Landscape UI Release & Versioning Guide

## Overview

Landscape UI uses **CalVer** (`YY.MM.Point.Build`) aligned with the Ubuntu release cadence. Every release cycle — LTS or interim — gets its own long-lived branch, and **Changesets** drives the per-PR CHANGELOG. CI builds each branch into a dedicated `ppa-build-*` branch that the PPAs consume.

## 1. Branching Model

| Branch              | Tier                                   | Versions                                 | Publishes to                                                   |
| ------------------- | -------------------------------------- | ---------------------------------------- | -------------------------------------------------------------- |
| `main`              | Integration trunk / CHANGELOG baseline | `<cycle>.0.<count>-beta`                 | — (no build; version PR only)                                  |
| `release/YY.MM`     | Cycle base                             | `YY.MM.0.<count>` / `YY.MM.0.<count>-rc` | `ppa-build-YY.MM` (+ `ppa-build-stable` if currently promoted) |
| `point/YY.MM.N`     | Point release (Nth of the cycle)       | `YY.MM.N.<count>` / `YY.MM.N.<count>-rc` | `ppa-build-YY.MM.N`                                            |
| `beta/YY.MM-beta.N` | Beta (one per pulse, see §5a)          | `YY.MM-beta.N` (respin `YY.MM-beta.N.R`) | `ppa-build-YY.MM-beta.N` and `landscape/self-hosted-beta`      |

`main` does **not** publish an artifact; it is the integration trunk. The only Changesets work it does is run `changeset-version.yml` on each push to maintain its "Version Packages" PR — merging that PR would consume the accumulated `.changeset/*.md` into `CHANGELOG.md` and bump `package.json`. In practice this PR is **closed, not merged**, before each cut: its changelog section would be keyed on `main`'s never-shipped `-beta` label, and that heading would be inherited verbatim by every later cut (see §3). Instead, the backlog travels with each cut and is rolled up on the cut branch under its real version. The trade-off is that `main`'s own `CHANGELOG.md` lags behind and consecutive cuts inherit overlapping backlogs — cuts made close together will re-roll entries an earlier cut already published, until a `main`-side consumption is eventually merged.

Everything that ships is pinned by its branch name. `release/YY.MM` is the base of a cycle (point segment `0`). `point/YY.MM.N` is the Nth point release of that cycle, cut from `main`. Both build as a candidate (`-rc`) until promoted to a release — the `-rc` rule is uniform across `release/*` and `point/*`; see §5. The build/publish flow (`release-and-build.yml`) runs only for `release/*` and `point/*`.

`<count>` is a per-branch counter derived from git history, not from `GITHUB_RUN_NUMBER`:

- For `main`: total commit count reachable from `HEAD` (large number, but monotonic).
- For `release/*` / `point/*`: **tag-anchored** — the number of _release-worthy_ commits since the branch's `.0` build tag (`v<version>.0[-rc]`, created on the first build). "Release-worthy" excludes housekeeping commit types (`chore`/`ci`/`docs`/`test`/`style`), so a formatting- or CI-only commit doesn't burn a version. The first build of a freshly cut `release/26.10` is `26.10.0.0-rc` (no anchor yet → HEAD is the cut); the first cherry-picked fix is `26.10.0.1-rc`; and so on. The first point release is `point/26.10.1` → `26.10.1.0-rc`, the next `point/26.10.2` → `26.10.2.0-rc`. (Every build carries `-rc` until its branch is promoted via `RELEASED_BRANCHES`, §5 — the counter is independent of the suffix.) Counters never collide across branches, are immune to `main` drift, and don't get inflated by builds running elsewhere. CI tags every built version `v<version>`, which doubles as the next build's anchor and an immutable version↔commit record.

The cycle (`YY.MM`) and point number (`N`) are **pinned by the branch name** for everything that ships, so a release never drifts across cycles on rebuild. `<cycle>` is calendar-derived only for `main`'s never-shipped version label — the upcoming Ubuntu cut we are working toward (Jan-Apr → `YY.04`, May-Oct → `YY.10`, Nov-Dec → `(YY+1).04`).

LTS vs. interim is a **policy** applied to a `release/*` branch (support window, who's allowed to merge, when it's archived) — not a different naming convention. `release/26.04` and `release/26.10` use the same shape; the LTS just lives longer and accepts a narrower set of changes.

### "Latest stable"

There is no `stable` branch. Instead, the workflow auto-derives "latest stable" as the highest-numbered `release/YY.MM` branch on origin. Whenever CI builds that branch, the artifact is published both to its own `ppa-build-YY.MM` and to `ppa-build-stable` — so cutting `release/26.10` later this year automatically points the stable alias at 26.10 as soon as the first build runs, no manual flip required.

Note that auto-derivation only moves the `ppa-build-stable` _alias_; it does **not** drop the `-rc` suffix. A cycle base ships as a candidate (`YY.MM.0.<count>-rc`) until you list its branch in `RELEASED_BRANCHES` (§5), exactly like a point release. So promoting a cycle to a clean stable is a deliberate two-part act: it becomes the alias automatically, but ships clean only once listed.

If you ever need to override that — for example, to demote a fresh cut that turned out to be broken, or to delay promotion of a new cycle — set the `STABLE_RELEASE_BRANCH` Actions variable to the branch you want pinned (e.g. `release/26.04`). While the variable is set, auto-derivation is skipped and only that branch publishes to `ppa-build-stable`. Unset the variable to return to automatic behaviour.

## 2. Development Workflow

Every meaningful change requires a **Changeset** so the CHANGELOG stays accurate.

### Step 1: Create a Changeset

```bash
pnpm changeset
```

- **Type:** `patch` for fixes, `minor` for features, `major` for breaking changes. The type only affects how the entry is grouped in `CHANGELOG.md` — the actual version is computed from the branch name + the tag-anchored release-worthy commit count, not from the type.
- **Description:** A concise one-liner describing the change.
- A small `.md` file lands under `.changeset/`. **Commit it with your code.**

If your change genuinely does not warrant a CHANGELOG entry (a comment-only tweak, internal CI change), use `pnpm changeset --empty`. The `Changeset check` workflow blocks PRs to `main` and `release/*` that have no changeset at all.

### Step 2: Push & Build

> Pushes to `main` only run `changeset-version.yml`, which maintains the "Version Packages" PR (CHANGELOG + `package.json`) — no artifact is built or published. The build flow below runs for `release/*` and `point/*`.

When you push to a publishing branch, the `Release and PPA Build` workflow:

1. Computes the version (`scripts/calculate-version.cjs`) from the branch name + the tag-anchored release-worthy commit count. If that version is already tagged (a housekeeping-only push), the rest of the workflow is skipped as a no-op.
2. Bakes version + commit hash into the UI via `VITE_APP_VERSION` and `VITE_APP_COMMIT`.
3. Force-pushes the compiled artifact to the matching `ppa-build-*` branch.
4. If the source branch is the current "latest stable" (auto-derived as the highest-numbered `release/YY.MM` on origin, or whatever `STABLE_RELEASE_BRANCH` overrides it to), also force-pushes to `ppa-build-stable`.
5. Tags the source commit `v<version>` (immutable record + next build's counter anchor).
6. Builds an unsigned `.deb` from the same artifact.

The workflow uses `concurrency: release-${{ github.ref }}` so back-to-back pushes to the same branch serialize instead of racing each other to the `ppa-build-*` target.

## 3. Cutting a New Release Cycle

Run this on cut day (typically the day of the Ubuntu release, late April or late October):

```bash
git fetch origin
git checkout -B release/YY.MM origin/main
git push -u origin release/YY.MM
```

The first push triggers a build at `YY.MM.0.0-rc` and creates both `ppa-build-YY.MM` and the `vYY.MM.0.0-rc` anchor tag — a freshly cut branch has no anchor yet, so its HEAD is the cut and the counter starts at `0`. Because the new branch is the highest-numbered `release/*` on origin, the same build also publishes to `ppa-build-stable` automatically — but it ships as a candidate (`-rc`) until you promote the cycle by listing it in `RELEASED_BRANCHES` (§5). The previous stable cycle's branch keeps living and keeps publishing to its own `ppa-build-*`; only the `ppa-build-stable` alias moves.

> **Before the first push**, **close — don't merge —** any open Changesets-bot "Version Packages" PR targeting `main`. Two reasons:
>
> 1. The bot stamps the PR title with the branch's version shape _at the time it opened the PR_; if you merge it onto the freshly cut release branch, the resulting commit subject will look like `26.04.0.86-beta` (a `main`-shape version) even though the actual built artifact is `26.04.0.0`.
> 2. Merging it consumes the pending `.changeset/*.md` files into `CHANGELOG.md` under `main`'s never-shipped `-beta` version heading (`scripts/manual-version-update.cjs` keys the section on whatever version the branch that runs it computes). The cut branch inherits that heading verbatim and cannot rewrite it — the changesets are already gone.
>
> Closing loses nothing: the changeset files are ordinary committed files on `main`, so the cut inherits them, and the new branch's first build re-opens the Version Packages PR _on that branch_, rolled up under its real version. This rule applies identically to `release/*` and `point/*` cuts.

If for any reason you don't want the new cut to take over `ppa-build-stable` immediately (e.g. you want a few days of soak before promoting), set the `STABLE_RELEASE_BRANCH` Actions variable to the previous cycle's branch before the first push:

> Repository Settings → Secrets and variables → Actions → Variables → `STABLE_RELEASE_BRANCH = release/YY.MM`

Remove the variable when you're ready to let auto-promotion take over again.

## 4. Backporting Fixes to a Maintained Cycle

For a fix that needs to land on a released cycle, open a PR targeting that `release/YY.MM` branch (branch protection blocks direct pushes):

```bash
git checkout -b fix/my-backport release/YY.MM
git cherry-pick <commit-hash>      # or apply directly
pnpm changeset                     # patch
git push -u origin fix/my-backport
# then open a PR into release/YY.MM
```

Once merged, CI builds the next patch of the cycle base (`YY.MM.0.<count>`) and publishes it to the cycle's PPA. The same flow works for any `release/*` branch — there is no separate "LTS-only" path. The only differences between maintaining an LTS and an interim cycle are operational: how long you keep accepting backports, how conservative you are about what gets cherry-picked, and when you eventually archive the branch.

## 5. Point Releases (`point/YY.MM.N`)

A point release bundles the current state of `main` into a numbered release within a cycle. Cut it from `main` (where the latest stable code lives), naming it for the cycle it targets and the next point number:

```bash
git fetch origin
git checkout -B point/26.10.2 origin/main
git push -u origin point/26.10.2
```

(To cut without touching your working tree: `git push origin origin/main:refs/heads/point/26.10.2`.)

> **Before the first push**, close (never merge) any open "Version Packages" PR targeting `main` — see the warning in §3; it applies to point cuts identically.

The first build is `26.10.2.0-rc`, published to `ppa-build-26.10.2`. It is a **candidate** (`-rc`) until you promote it. The same first build opens a "Version Packages" PR **on the point branch**, rolling the inherited changeset backlog into `CHANGELOG.md` under the branch's real version.

### Patches

Land further fixes via PRs into the branch (branch protection blocks direct pushes). Each release-worthy merge bumps the patch counter: `26.10.2.1-rc`, `26.10.2.2-rc`, and so on. Housekeeping-only commits (`chore`/`ci`/`docs`/`test`/`style`) don't bump it — the build for such a push is a no-op (the version is unchanged, so its tag already exists).

### Promoting a candidate to a release

When the candidate is ready, add its branch to the `RELEASED_BRANCHES` Actions variable (comma/space separated; short or `refs/heads/*` form both work):

> Repository Settings → Secrets and variables → Actions → Variables → `RELEASED_BRANCHES = point/26.10.1,point/26.10.2`

The variable governs **both** `point/*` and `release/*` (the cycle base) — listing a branch is what drops its `-rc`. Editing the variable doesn't push a commit, so trigger a build to apply it: either land the next change, or run the workflow manually (Actions → _Release and PPA Build_ → **Run workflow** on the branch, or `gh workflow run release-and-build.yml --ref point/26.10.2`). The next build drops the `-rc` suffix (e.g. `26.10.2.3`) and publishes the released artifact to the same `ppa-build-26.10.2`.

Merge the branch's "Version Packages" PR **after** promoting: the PR retitles on every build, so merging it post-promotion records the changelog under the clean released version instead of an `-rc` one. Branches that aren't listed are always candidates, so nothing ships as a release by accident.

To **demote**, remove the branch from the variable. Note this only applies going forward — from the next release-worthy commit, which builds a fresh `…-rc`. It does **not** retroactively re-stamp the already-published build: that version's `v<version>` tag is immutable, so a rebuild at the same commit recomputes a `…-rc` version whose tag already exists and is skipped. (The artifact is byte-identical either way — only the baked-in version label differs.) If you need the cycle/point base to stop being "latest stable" immediately, pin `STABLE_RELEASE_BRANCH` (§1) rather than relying on demotion.

Each point release gets its own `ppa-build-YY.MM.N` target, so concurrent point releases in the same cycle (e.g. `26.10.1` and `26.10.2`) never collide.

## 5a. Beta Branches (`beta/YY.MM-beta.N`)

A beta branch is cut once per pulse, named for the `landscape-server` beta it ships with (e.g. `beta/27.04-beta.4`); numbers may be skipped to stay aligned with the server. When the branch is created, the `Beta Release Prep` workflow opens a `beta-prep/<version>` PR against it that rolls the pending changesets into `CHANGELOG.md`, adds the matching `YY.MM~beta.N` stanza to `debian/changelog`, deletes the consumed changesets, and bumps `package.json` to `YY.MM-beta.N`. **Merging that PR is what stamps the beta branch with its release identity** — until then the branch carries whatever version it inherited from its cut point. The workflow can be re-run via manual dispatch — but once the prep PR is merged the branch's release notes are frozen: if changesets with content land on that beta branch, re-running aborts the script instead of consuming them, and empty changesets are left in place.

**Check the prep PR after fixes merge into the beta branch.** A push to an unprepared branch refreshes the prep PR. If it contains manual edits, the refresh fails and preserves them. Either add the new entries by hand and delete their Changesets in the prep PR, or close the PR, delete `beta-prep/<version>`, dispatch prep again, and redo the edits.

**PRs into a beta branch** (fixes before the prep PR merges, respins after) need a changeset to pass Validate. After the prep PR merges, use `pnpm changeset --empty`: a changeset with content can never be consumed on a frozen beta branch and makes re-runs abort. Squash-merge each respin as one PR with its fix and updated metadata. Set `package.json` and the top `CHANGELOG.md` heading to the dash form (e.g. `27.04-beta.3.1`), and the top `debian/changelog` entry to `27.04~beta.3.1-0landscape0`. The workflow rejects mismatched metadata before building. The prep script refuses to rewind a respun branch.

**Publication and recovery.** The beta workflow uploads signed source only to Jammy. The release owner then copies the published Jammy build to Noble and Resolute from their own machine; this is the normal path, not a fallback. The sequence is:

1. Wait for the Jammy binary to publish. The upload job's summary lists the PPA, package, Debian version, run and the exact command. If verification runs before publication finishes, it fails at once with **Not published yet**, names what is missing, and repeats the command. That is expected, not a long-running job.
2. From a landscape-ui checkout, with `python3-launchpadlib` and your Launchpad login, run that command:

   ```sh
   python3 scripts/launchpad-beta.py copy <Debian version> --ppa <PPA> --marker Landscape-UI-Beta:<run ID>:<full SHA>
   ```

   It checks that the published Jammy source came from the upload carrying this run's ID and SHA, then reads both Noble and Resolute before requesting anything; if either has another build, it stops without copying. It copies that build only to series with no publication and no earlier request, and waits for both to publish. A rerun leaves verified and pending copies alone. Launchpad copies are asynchronous and cannot be looked up through its API, so the command records each request locally before submitting it. If a recorded request still shows no publication, the command does not resubmit; it stops and tells you to check the copy notices on the PPA's `+packages` page. If the copy is in progress, wait and rerun. If it failed, or there is no notice and no publication, rerun with `--resubmit <series>`. The record is per machine, so one release owner should copy each run; if anyone else may have started a copy, check `+packages` first.

3. Wait for the command to confirm both copies.
4. Use **Re-run failed jobs** on the original Actions run. CI rereads Jammy, Noble and Resolute in one pass and passes only if all three publish this run's Jammy build; for a beta it then tags. A **Publication mismatch** error is not fixed by rerunning; investigate in Launchpad.

For a transient failure, use **Re-run failed jobs** on the original Actions run to reuse its source artifacts. For a transient Launchpad build failure, request a rebuild in Launchpad first. For a source defect, cut a new upstream respin on the same beta branch; do not reuse an accepted version or change only its Debian revision.

**Signing boundary.** Only the upload job runs in the `launchpad-beta` environment, whose deployment branch rule is `beta/*` (the workflow's push trigger is `beta/**`). The signing key exists only there, so merging the reviewed prep PR is what authorizes publication. Actions holds no copy credential.

**Alpha rehearsal (temporary).** A `beta/YY.MM-alpha.N` branch (first `beta/27.04-alpha.1`) follows the same prep and publication path, but publishes `landscape-dashboard 27.04~alpha.1-0landscape0` to `landscape/self-hosted-daily`, with no `ppa-build-*` assets and no tag. Its first attempt fails on purpose after Jammy accepts; once the Jammy binary is published, copy it locally as above, then use **Re-run failed jobs** on that run to confirm it reuses the original artifacts and upload without signing again and verifies both copies. A later push to the same alpha branch stops at preflight; use a new `alpha.N` branch instead. See `docs/ci-workflows.md`.

**Tag and hand-off.** CI tags the exact built SHA with the dash-form version only after verifying that Noble and Resolute publish the exact Jammy build. Check the beta PPA for the exact installable Debian binary in Jammy, Noble, and Resolute before handing off to the server release owner. Until [LNDENG-5872](https://warthogs.atlassian.net/browse/LNDENG-5872) lands, name a UI release owner to forward-port the tagged cut manually before the next beta.

## 6. UI Version Identification

The current version and commit hash are baked into `VITE_APP_VERSION` / `VITE_APP_COMMIT` and surfaced in `UserInfo.tsx`. As a quick sanity check:

- `YY.MM.N.X-rc` (N ≥ 1) → a point-release **candidate** (`point/YY.MM.N`, not yet promoted)
- `YY.MM.N.X` (N ≥ 1, no suffix) → a **released** point release (`point/YY.MM.N`)
- `YY.MM.0.X-rc` → a cycle-base **candidate** (`release/YY.MM`, not yet promoted)
- `YY.MM.0.X` (no suffix) → a **released** cycle base (`release/YY.MM`)
- `<cycle>.0.<count>-beta` → `main`'s version label only; never installed
- `YY.MM-beta.N` or `YY.MM-beta.N.R` → a **beta** or **beta respin** (§5a)
- `YY.MM-alpha.N` → a daily-PPA **alpha rehearsal** of the beta path (§5a); never a release

A production install should always show a clean `YY.MM.N.X` version with no `-rc` or `-beta` suffix.

## 7. Troubleshooting

### A PR was merged to `main` or `release/*` without a Changeset

The CI gate (`Changeset check`) should catch this on the PR. If it slipped past — for example, because the gate was disabled for an emergency merge — the symptom is: the build runs, the artifact ships, the `v<version>` tag is created, but `CHANGELOG.md` is not updated and `package.json` is not bumped (those come from the Changesets "Version Packages" PR, which needs a changeset to have anything to roll up).

To fix it after the fact:

1. Branch from the affected branch.
2. Run `pnpm changeset` and describe the missing change(s) in one entry.
3. Open a PR against the same branch.

The next CI run consumes the changeset and produces a release that covers the previously-missed work.

### `release/*` builds picking up the wrong cycle

`scripts/calculate-version.cjs` validates branch names — `release/YY.04`, `release/YY.10`, and `point/YY.MM.N` (e.g. `point/26.10.1`) are accepted; anything else throws. If a build is failing with `Invalid release/point branch name`, the branch was created with a malformed name; rename it (`git branch -m`) and re-push.

### Pinning or demoting "latest stable"

Auto-promotion picks the highest-numbered `release/YY.MM`. To override — for example, to keep stable on the previous cycle while a fresh cut soaks, or to demote a freshly-promoted branch that turned out to have a critical bug — set the `STABLE_RELEASE_BRANCH` Actions variable in repo settings to the branch you want pinned. The next build of that branch (a real fix or an empty changeset push if you want it to take effect immediately) will publish to `ppa-build-stable`. Remove the variable to resume automatic promotion.
