#!/usr/bin/env python3
"""Publish a dashboard alpha or beta to Launchpad from its Jammy source upload.

GitHub Actions runs `preflight`, `upload` (signs and uploads the Jammy source)
and `verify` (read-only). The release owner runs `copy` locally, with their own
Launchpad login, to copy the published Jammy build to Noble and Resolute:

    python3 scripts/launchpad-beta.py copy VERSION --ppa PPA --marker MARKER

The run's Actions job summary gives the exact command. Rerunning it skips
verified or pending copies and completes missing ones. Each copy request is
recorded locally before it is submitted, because Launchpad copies are
asynchronous and cannot be looked up; if a recorded request never shows up,
the command stops with a check-and-resubmit procedure (--resubmit SERIES)
instead of copying again. Afterwards, use Re-run failed jobs on the original
run so CI verifies all three series.
"""

import argparse
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


API = "https://api.launchpad.net/devel"
PACKAGE = "landscape-dashboard"
# Each PPA accepts only its own release stage. Alpha versions rehearse the beta
# path in the daily PPA; remove them once betas run in production.
STAGES = {"landscape/self-hosted-beta": "beta", "landscape/self-hosted-daily": "alpha"}
SERIES = ("jammy", "noble", "resolute")  # Keep aligned with landscape-server.
JAMMY, *DESTINATIONS = SERIES
FAILED_BUILD_STATES = {
    "Failed to build", "Chroot problem", "Failed to upload", "Dependency wait",
    "Cancelled build", "Build for superseded Source",
}
TRANSIENT_HTTP = (408, 429, 500, 502, 503, 504)


class NotReady(RuntimeError):
    """Publication is incomplete; the message says what the owner does next."""


class Conflict(RuntimeError):
    """Provenance or build identity disagrees; a rerun will not fix it."""


class Timeout(RuntimeError):
    """A bounded wait ended before Launchpad showed the expected state."""


def collection(url, **params):
    url = f"{url}?{urlencode(params)}"
    while url:
        page = json.loads(fresh(url))
        yield from page["entries"]
        url = page.get("next_collection_link")


def fresh(url, attempts=3):
    # Retry transient failures here so one blip in a single-pass check (preflight,
    # verify) does not fail the job. Reading the body inside the retry also
    # covers timeouts mid-response.
    for attempt in range(1, attempts + 1):
        try:
            with urlopen(Request(url, headers={"Cache-Control": "no-cache"}), timeout=30) as response:
                return response.read()
        except HTTPError as error:
            if error.code not in TRANSIENT_HTTP or attempt == attempts:
                raise
            reason = f"HTTP {error.code}"
        except (URLError, TimeoutError, HTTPException, ConnectionError) as error:
            # HTTPException covers IncompleteRead; ConnectionError covers resets mid-body.
            if attempt == attempts:
                raise
            reason = f"read failure ({error})"
        print(f"Launchpad {reason}; retrying {url} ({attempt}/{attempts})")
        time.sleep(5 * attempt)


def wait_for(check, seconds, description):
    deadline = time.monotonic() + seconds
    while True:
        try:
            result = check()
            if result:
                return result
        except HTTPError as error:
            if error.code not in TRANSIENT_HTTP:
                raise
            print(f"Launchpad returned HTTP {error.code}; retrying {description}")
        except (URLError, TimeoutError, HTTPException, ConnectionError):
            print(f"Launchpad read failed; retrying {description}")
        if time.monotonic() >= deadline:
            raise Timeout(f"Timed out waiting for {description}")
        time.sleep(20)


class Publication:
    def __init__(self, ppa, version, marker):
        self.run_marker = marker
        self.ppa = ppa
        self.owner, self.archive_name = ppa.split("/")
        self.archive = f"{API}/~{self.owner}/+archive/ubuntu/{self.archive_name}"
        self.package = PACKAGE
        self.version = version
        self.marker = f"{marker}:{JAMMY}"

    def sources(self, series, status):
        entries = collection(
            self.archive, **{"ws.op": "getPublishedSources"}, source_name=self.package,
            version=self.version, exact_match="true", distro_series=f"{API}/ubuntu/{series}",
            pocket="Release", status=status,
        )
        return (source for source in entries if source["source_package_version"] == self.version)

    def run_upload(self):
        """This run's accepted Jammy source upload (its self_link), or None."""
        for upload in collection(
            f"{API}/ubuntu/{JAMMY}", **{"ws.op": "getPackageUploads"}, archive=self.archive,
            pocket="Release", name=self.package, version=self.version, exact_match="true",
        ):
            if (upload["status"] not in ("Accepted", "Done") or not upload["contains_source"]
                    or upload["package_version"] != self.version):
                continue
            changes = fresh(upload["changes_file_url"]).decode("utf-8")
            if f"   * {self.marker}" not in changes.splitlines():
                raise Conflict(f"{JAMMY} already accepted {self.version} from a different run. "
                               "Rerun that original run, or publish a new version")
            return upload["self_link"]
        return None

    def accepted(self):
        return self.run_upload() is not None

    def preflight(self):
        if self.accepted():
            raise RuntimeError(f"{JAMMY} already accepted {self.version}; recover the original artifacts")
        for series in SERIES:
            for status in ("Pending", "Published", "Superseded", "Deleted", "Obsolete"):
                if next(self.sources(series, status), None):
                    raise RuntimeError(f"{series} already has {self.version}; use a new upstream version")

    def upload(self, directory):
        upload = self.run_upload()
        if upload:
            print(f"{JAMMY} already accepted {self.version} from this run; skipping upload")
            self.handoff(upload=upload)
            return
        self.preflight()
        path = directory / JAMMY / f"{self.package}_{self.version}_source.changes"
        changes = path.read_text().splitlines()
        if ([line for line in changes if line.startswith("Distribution:")] != [f"Distribution: {JAMMY}"]
                or f"Source: {self.package}" not in changes or "Architecture: source" not in changes
                or f"Version: {self.version}" not in changes or f"   * {self.marker}" not in changes):
            raise RuntimeError(f"Unexpected source, series, version, or run marker in {path}")

        with tempfile.TemporaryDirectory() as keyring:
            env = dict(os.environ, GNUPGHOME=keyring)
            private_key = env.pop("GPG_PRIVATE_KEY")
            subprocess.run(["gpg", "--batch", "--import"], check=True, env=env,
                           input=private_key, text=True)
            # Use only the single imported signing identity.
            keys = subprocess.check_output(
                ["gpg", "--batch", "--list-secret-keys", "--with-colons"], env=env, text=True,
            )
            key, = [line.split(":")[4] for line in keys.splitlines() if line.startswith("sec:")]
            subprocess.run(["debsign", "-k" + key, path.name], cwd=path.parent, env=env, check=True)
            result = subprocess.run(["dput", "ppa:" + self.ppa, path.name], cwd=path.parent, env=env)
            print(f"dput exited {result.returncode}; checking Launchpad for source acceptance")
        upload = wait_for(self.run_upload, 600, "Jammy source acceptance")
        self.handoff(upload=upload)

    def builds(self, source, series):
        """Build IDs of the published landscape-dashboard binaries of one source publication."""
        return {
            binary["build_link"]
            for binary in collection(source["self_link"], **{"ws.op": "getPublishedBinaries"},
                                     active_binaries_only="true")
            if binary["status"] == "Published" and binary["binary_package_name"] == self.package
            and binary["binary_package_version"] == self.version
            and binary["distro_arch_series_link"].startswith(f"{API}/ubuntu/{series}/")
        }

    def jammy_build(self):
        """The build ID of this run's published Jammy binary, read once.

        The published Jammy source must come from the upload whose .changes
        carries this run's ID and SHA, so a same-version build from another
        upload, or a copy into Jammy, is never accepted.
        """
        upload = self.run_upload()
        if upload is None:
            raise NotReady(f"{JAMMY} has no accepted upload of {self.version} from this run in {self.ppa}")
        published = list(self.sources(JAMMY, "Published"))
        pending = list(self.sources(JAMMY, "Pending"))
        for source in published + pending:
            if source.get("packageupload_link") != upload:
                raise Conflict(f"{JAMMY} publishes {self.version} from {source.get('packageupload_link')}, "
                               f"not this run's upload {upload}")
        if not published:
            superseded = next(self.sources(JAMMY, "Superseded"), None)
            if superseded:
                raise Conflict(f"{JAMMY} source {self.version} was superseded. See {superseded['self_link']}")
            raise NotReady(f"The {JAMMY} source of {self.version} is accepted but not published yet. "
                           f"Wait for the {JAMMY} binary to publish")
        if len(published) > 1:
            raise Conflict(f"{JAMMY} has {len(published)} publications of {self.version}")
        builds = self.builds(published[0], JAMMY)
        if not builds:
            for build in collection(published[0]["self_link"], **{"ws.op": "getBuilds"}):
                if build["buildstate"] in FAILED_BUILD_STATES:
                    raise Conflict(f"{JAMMY} build: {build['buildstate']}. See {build['web_link']}")
            raise NotReady(f"The {JAMMY} binary of {self.version} is not published yet. Wait for it to publish")
        if len(builds) > 1 or None in builds:
            raise Conflict(f"Ambiguous {JAMMY} binary build for {self.version}: {sorted(map(str, builds))}")
        return next(iter(builds))

    def destination(self, series, jammy_build):
        """verified, pending (published source, no binary yet) or missing, read once.

        Raises Conflict if the destination publishes any other build.
        """
        published = list(self.sources(series, "Published"))
        builds = set().union(*(self.builds(source, series) for source in published))
        if builds:
            if builds != {jammy_build}:
                raise Conflict(f"{series} publishes {self.version} from {sorted(map(str, builds))}, "
                               f"not the {JAMMY} build {jammy_build}")
            return "verified"
        if published or next(self.sources(series, "Pending"), None):
            return "pending"
        return "missing"

    def verified_copy(self, series, jammy_build):
        return self.destination(series, jammy_build) == "verified"

    def copy_command(self):
        return f"python3 scripts/launchpad-beta.py copy {self.version} --ppa {self.ppa} --marker {self.run_marker}"

    def build_status_link(self, upload):
        # Acceptance can precede build creation. This lookup must not fail the upload.
        if upload:
            try:
                for status in ("Pending", "Published"):
                    for source in self.sources(JAMMY, status):
                        if source.get("packageupload_link") != upload:
                            continue
                        builds = list(collection(source["self_link"], **{"ws.op": "getBuilds"}))
                        if len(builds) == 1 and builds[0].get("web_link"):
                            return f"[Jammy build status]({builds[0]['web_link']})"
            except (URLError, TimeoutError, HTTPException, ConnectionError, ValueError) as error:
                print(f"Could not look up the Jammy build link: {error}")
        return f"[PPA build list](https://launchpad.net/~{self.owner}/+archive/ubuntu/{self.archive_name}/+builds)"

    def handoff(self, missing=(), upload=None):
        """Record what the release owner copies, and how to resume, in the job summary."""
        _, run_id, sha = self.run_marker.split(":")
        server, repository = os.environ.get("GITHUB_SERVER_URL"), os.environ.get("GITHUB_REPOSITORY")
        run = f"[run {run_id}]({server}/{repository}/actions/runs/{run_id})" if server and repository else f"run {run_id}"
        heading = (f"Not yet published: {', '.join(missing)}" if missing
                   else "Copy the Jammy build to Noble and Resolute")
        lines = [
            f"### {heading}", "",
            "| PPA | Package | Debian version | Run | Commit |",
            "| --- | --- | --- | --- | --- |",
            f"| `{self.ppa}` | `{self.package}` | `{self.version}` | {run_id} | `{sha}` |", "",
            f"1. Wait until the Jammy binary is published in the PPA ({self.build_status_link(upload)}).",
            "2. From a landscape-ui checkout, with `python3-launchpadlib` installed and a Launchpad "
            "login that can copy packages within the PPA, run:", "",
            "   ```", f"   {self.copy_command()}", "   ```", "",
            f"3. Wait for that command to confirm both {' and '.join(DESTINATIONS)} copies.",
            f"4. Use **Re-run failed jobs** on {run}. CI checks {', '.join(SERIES)} once, without waiting"
            + (", and tags only if all three publish this run's build." if STAGES[self.ppa] == "beta"
               else "; alphas are never tagged."), "",
            "If CI runs before publication finishes, it fails at once and names what is missing.", "",
        ]
        text = "\n".join(lines)
        print(text)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
                summary.write(text + "\n")

    def journal_path(self):
        """Where this machine records copy requests for this run.

        Launchpad copies are asynchronous, and its API cannot list queued or
        failed copy jobs, so a missing publication does not prove that no copy
        was requested. Each request is recorded here before it is submitted.
        """
        state = Path(os.environ.get("XDG_STATE_HOME") or Path.home() / ".local" / "state")
        run_id = self.run_marker.split(":")[1]
        return state / "landscape-ui-beta" / f"{self.owner}_{self.archive_name}_{self.version}_run{run_id}.json"

    def read_journal(self):
        path = self.journal_path()
        return json.loads(path.read_text()) if path.exists() else {}

    def write_journal(self, journal):
        path = self.journal_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(".tmp")
        with open(temporary, "w") as file:
            json.dump(journal, file, indent=2)
            file.flush()
            os.fsync(file.fileno())
        temporary.replace(path)

    def unknown_outcome(self, series, entry):
        packages = f"https://launchpad.net/~{self.owner}/+archive/ubuntu/{self.archive_name}/+packages"
        return (
            f"{series}: a copy of {self.version} was {entry['state']} from this machine at {entry['at']}, "
            f"but no {series} publication is visible. Launchpad copies run asynchronously and its API "
            "cannot report queued or failed copies, so this command will not submit it again on its own. "
            f"Check the copy notices at the top of {packages}: if a copy of {self.package} {self.version} "
            f"to {series} is in progress, wait for it and rerun this command; if that copy failed, or there is "
            f"no notice and still no {series} publication, rerun with --resubmit {series}"
        )

    def copy(self, archive, wait_seconds=3600, resubmit=()):
        """Release owner, locally: copy this run's published Jammy build.

        Never submits a copy whose earlier request has no visible outcome,
        unless the owner names that series with resubmit.
        """
        jammy_build = self.jammy_build()
        # Read both destinations before any write: a conflict anywhere stops all copies.
        states = {series: self.destination(series, jammy_build) for series in DESTINATIONS}
        journal = self.read_journal()
        for series, state in states.items():
            if state != "missing" and series in journal:
                del journal[series]  # Launchpad now shows the requested copy.
        unknown = [series for series, state in states.items()
                   if state == "missing" and series in journal and series not in resubmit]
        if unknown:
            self.write_journal(journal)
            raise NotReady(". ".join(self.unknown_outcome(series, journal[series]) for series in unknown))
        for series, state in states.items():
            if state != "missing":
                print(f"{series}: {state}; not copying again")
                continue
            # Record the intent first: an interruption during the request still counts as requested.
            journal[series] = {"state": "possibly submitted", "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                               "marker": self.run_marker, "jammy_build": jammy_build}
            self.write_journal(journal)
            archive.copyPackage(source_name=self.package, version=self.version, from_archive=archive,
                                from_series=JAMMY, to_series=series, from_pocket="Release",
                                to_pocket="Release", include_binaries=True)
            journal[series]["state"] = "submitted"
            self.write_journal(journal)
            print(f"Requested copy of {self.version} from {JAMMY} to {series}")
        for series in DESTINATIONS:
            try:
                wait_for(lambda: self.verified_copy(series, jammy_build), wait_seconds, f"{series} copy publication")
            except Timeout:
                raise NotReady(f"{series} does not publish the copy of {self.version} yet. Do not resubmit: "
                               "rerun this command later, and it will check the copy without requesting "
                               "it again") from None
            print(f"{series} publishes {self.version} from {jammy_build}")
        self.write_journal({})
        print("Both copies verified. Use Re-run failed jobs on the original Actions run.")

    def verify(self):
        """Actions, read-only: one fresh pass over all three series, no polling."""
        try:
            jammy_build = self.jammy_build()
        except NotReady:
            self.handoff([f"{JAMMY} binary"])
            raise
        states = {series: self.destination(series, jammy_build) for series in DESTINATIONS}
        incomplete = {series: state for series, state in states.items() if state != "verified"}
        if incomplete:
            self.handoff([f"{series} ({state})" for series, state in incomplete.items()])
            raise NotReady(
                ", ".join(f"{series} is {state}" for series, state in incomplete.items())
                + f". Run `{self.copy_command()}` locally, wait for it to confirm both copies, "
                "then Re-run failed jobs on this run")
        print(f"{', '.join(SERIES)} publish {self.version} from {jammy_build}")


def copy_archive(owner, archive_name):
    # The release owner's own Launchpad login (browser authorization, cached in the keyring).
    from launchpadlib.launchpad import Launchpad

    lp = Launchpad.login_with("landscape-ui-beta-copy", "production", version="devel")
    return lp.people[owner].getPPAByName(name=archive_name)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=("preflight", "upload", "verify", "copy"))
    parser.add_argument("version")
    parser.add_argument("--ppa", choices=STAGES, required=True)
    parser.add_argument("--marker", required=True, help="Landscape-UI-Beta:<run ID>:<full SHA>")
    parser.add_argument("--directory", type=Path)
    parser.add_argument("--resubmit", action="append", choices=DESTINATIONS, default=[],
                        help="copy only: submit this series again after checking that its earlier "
                             "copy request failed or never reached Launchpad")
    args = parser.parse_args()
    if args.command == "upload" and args.directory is None:
        parser.error("--directory is required for upload")
    if args.resubmit and args.command != "copy":
        parser.error("--resubmit applies only to copy")
    stage = STAGES[args.ppa]
    if not re.fullmatch(rf"[0-9]{{2}}\.(?:04|10)~{stage}\.[1-9][0-9]*(?:\.[1-9][0-9]*)?-0landscape0", args.version):
        parser.error(f"{args.ppa} accepts only YY.MM~{stage}.N[.R]-0landscape0 versions")
    if not re.fullmatch(r"Landscape-UI-Beta:[1-9][0-9]*:[0-9a-f]{40}", args.marker):
        parser.error("--marker must be Landscape-UI-Beta:<run ID>:<full SHA>")
    publication = Publication(args.ppa, args.version, args.marker)
    try:
        if args.command == "preflight":
            publication.preflight()
        elif args.command == "upload":
            publication.upload(args.directory)
        elif args.command == "verify":
            publication.verify()
        else:
            publication.copy(copy_archive(publication.owner, publication.archive_name), resubmit=args.resubmit)
    except Conflict as error:
        report("Publication mismatch", f"{error}. Investigate in Launchpad; rerunning will not fix this.")
    except NotReady as error:
        report("Not published yet", str(error))
    except RuntimeError as error:
        report("Launchpad publication failed", str(error))


def report(title, message):
    print(f"::error title={title}::{message}" if os.environ.get("GITHUB_ACTIONS") else f"{title}: {message}",
          file=sys.stderr)
    sys.exit(1)


if __name__ == "__main__":
    main()
