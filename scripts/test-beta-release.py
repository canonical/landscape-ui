"""Local beta release rehearsal: python3 scripts/test-beta-release.py."""

import json
import os
from configparser import MissingSectionHeaderError
from http.client import IncompleteRead
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch


SCRIPTS = Path(__file__).resolve().parent
LP = runpy.run_path(str(SCRIPTS / "launchpad-beta.py"))
Publication = LP["Publication"]
GLOBALS = Publication.upload.__globals__
BASE = "27.04-beta.3"
DEBIAN = "27.04~beta.3-0landscape0"
SHA = "0123456789abcdef0123456789abcdef01234567"
MARKER = f"Landscape-UI-Beta:1:{SHA}"


def stanza(version):
    return (
        f"landscape-dashboard ({version}) jammy; urgency=medium\n\n"
        "  * Release test.\n\n"
        " -- Landscape Team <landscape-team@canonical.com>  Fri, 20 Nov 2026 10:00:00 +0000\n\n"
    )


class BetaRepo(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        for folder in (".changeset", "debian", "scripts"):
            (self.root / folder).mkdir()
        for name in ("calculate-version", "beta-release-version", "beta-version-update", "manual-version-update"):
            shutil.copyfile(SCRIPTS / (name + ".cjs"), self.root / "scripts" / (name + ".cjs"))
        self.write("package.json", '{"version":"26.10.0.0"}\n')
        self.write("CHANGELOG.md", "## 26.10.0.0\n\nOld notes.\n")
        self.write("debian/changelog", stanza("26.10.0.0-0landscape0"))
        self.git("init", "-qb", "main")
        self.git("config", "user.name", "Beta Test")
        self.git("config", "user.email", "test@example.org")

    def cmd(self, *args, **kwargs):
        return subprocess.run(args, cwd=self.root, text=True, capture_output=True, check=True, **kwargs).stdout.strip()

    def git(self, *args):
        return self.cmd("git", *args)

    def write(self, file, text):
        (self.root / file).write_text(text)

    def commit(self, title):
        self.git("add", ".")
        self.git("commit", "-qm", title)

    def version(self, branch):
        return self.cmd("node", "scripts/calculate-version.cjs", env=dict(os.environ, GITHUB_REF_NAME=branch, RELEASED_BRANCHES=""))

    def stamp(self, ui, deb, heading=None):
        self.write("package.json", f'{{"version":"{ui}"}}\n')
        self.write("CHANGELOG.md", f"## {heading or ui}\n\n" + (self.root / "CHANGELOG.md").read_text())
        self.write("debian/changelog", stanza(deb) + (self.root / "debian/changelog").read_text())


class VersionsAndHistory(BetaRepo):
    def test_exact_metadata_and_server_floor(self):
        self.commit("cut")
        self.assertEqual(self.version(f"beta/{BASE}"), "")
        self.assertEqual(self.version("release/27.04"), "27.04.0.0-rc")
        self.assertEqual(self.version("point/27.04.2"), "27.04.2.0-rc")
        for ui, deb in ((BASE, DEBIAN), (BASE + ".1", "27.04~beta.3.1-0landscape0")):
            self.stamp(ui, deb)
            self.assertEqual(self.version(f"beta/{BASE}"), ui)
            self.cmd("dpkg", "--compare-versions", deb, "ge", "27.04~beta.3")
        for ui, deb, heading, error in (
            (BASE, BASE + "-0landscape0", None, "upstream version"),
            (BASE + ".1", DEBIAN, None, "upstream version"),
            (BASE, "27.04~beta.3-0landscape1", None, "revision"),
            ("27.04~beta.3", DEBIAN, None, "dash-form"),
            (BASE, DEBIAN, "27.04~beta.3", "heading"),
        ):
            self.stamp(ui, deb, heading)
            with self.assertRaises(subprocess.CalledProcessError) as failed:
                self.version(f"beta/{BASE}")
            self.assertIn(error, failed.exception.stderr)

    def test_beta_push_routing(self):
        self.commit("cut")
        self.git("remote", "add", "origin", str(self.root))
        self.git("switch", "-qc", f"beta/{BASE}")
        self.write("fix", "A later push before preparation.\n")
        self.commit("fix before prep")

        def route(run_id="17"):
            return self.route(f"beta/{BASE}", run_id)

        self.assertEqual(route(), {"decision": "prepare"})
        version = BASE + ".2"
        deb = "27.04~beta.3.2-0landscape0"
        self.stamp(version, deb)
        self.write(".changeset/notes.md", '---\n"landscape-ui": patch\n---\n\nPending release notes.\n')
        self.commit("prepared beta with pending release notes")
        with self.assertRaises(subprocess.CalledProcessError) as failed:
            route()
        self.assertIn("pending Changeset(s) with release notes", failed.exception.stderr)
        self.write(".changeset/notes.md", "---\n---\n")
        self.commit("respin after earlier runs failed")
        built = self.git("rev-parse", "HEAD")
        publication = dict(decision="publish", version=version, sha=built, marker=f"Landscape-UI-Beta:17:{built}",
                           ppa="landscape/self-hosted-beta")
        publication["deb-version"] = deb
        self.assertEqual(route(), publication)
        self.assertEqual(route(), publication)
        self.assertNotEqual(route("18")["marker"], publication["marker"])
        self.git("tag", "-am", "First successful release", version, built)
        self.write("fix", "A later push with an already-tagged version.\n")
        self.write(".changeset/notes.md", '---\n"landscape-ui": patch\n---\n\nLater release notes.\n')
        self.commit("push with an already-tagged version")
        self.assertEqual(route(), {"decision": "skip", "version": version})
        self.assertEqual(self.git("tag", "--list"), version)
        self.assertEqual(self.git("rev-parse", version + "^{commit}"), built)

    def route(self, branch, run_id="17"):
        output = self.root / "workflow-output"
        output.write_text("")
        env = dict(os.environ, GITHUB_REF_NAME=branch, GITHUB_RUN_ID=run_id, GITHUB_OUTPUT=str(output))
        self.cmd("node", "scripts/beta-release-version.cjs", env=env)
        return dict(line.split("=", 1) for line in output.read_text().splitlines())

    def test_alpha_branch_is_rejected_at_routing(self):
        self.commit("cut")
        with self.assertRaises(subprocess.CalledProcessError) as failed:
            self.route("beta/27.04-alpha.2")
        self.assertIn("Invalid beta branch/version: 'beta/27.04-alpha.2'", failed.exception.stderr)

    def test_beta_prepares_routes_to_the_beta_ppa_and_builds_the_real_package(self):
        for name in ("control", "rules", "install", "source/format", "copyright"):
            (self.root / "debian" / name).parent.mkdir(exist_ok=True)
            shutil.copyfile(SCRIPTS.parent / "debian" / name, self.root / "debian" / name)
        shutil.copyfile(SCRIPTS / "build-beta-source.sh", self.root / "scripts/build-beta-source.sh")
        self.commit("cut")
        self.git("remote", "add", "origin", str(self.root))
        branch = f"beta/{BASE}"
        self.git("switch", "-qc", branch)
        self.assertEqual(self.route(branch), {"decision": "prepare"})

        env = {key: value for key, value in os.environ.items() if key != "GITHUB_OUTPUT"}
        self.cmd("node", "scripts/beta-version-update.cjs", branch, env=env)
        self.assertEqual(self.version(branch), BASE)
        self.assertTrue((self.root / "debian/changelog").read_text().startswith(
            f"landscape-dashboard ({DEBIAN}) jammy;"))
        self.commit("prepared beta")
        built = self.git("rev-parse", "HEAD")
        self.assertEqual(self.route(branch), {
            "decision": "publish", "version": BASE, "deb-version": DEBIAN,
            "marker": f"Landscape-UI-Beta:17:{built}", "ppa": "landscape/self-hosted-beta", "sha": built,
        })

        for name in ("assets", "icons"):
            (self.root / "dist" / name).mkdir(parents=True)
        self.write("dist/index.html", "dashboard")
        self.write("dist/favicon.svg", "<svg/>")
        marker = f"Landscape-UI-Beta:17:{built}"
        self.cmd("bash", "scripts/build-beta-source.sh", DEBIAN, str(self.root / "out"), marker)
        changes = (self.root / f"out/jammy/landscape-dashboard_{DEBIAN}_source.changes").read_text().splitlines()
        for line in ("Source: landscape-dashboard", f"Version: {DEBIAN}",
                     "Distribution: jammy", f"   * {marker}:jammy"):
            self.assertIn(line, changes)
        dsc = (self.root / f"out/jammy/landscape-dashboard_{DEBIAN}.dsc").read_text().splitlines()
        self.assertIn("Binary: landscape-dashboard", dsc)

    def test_asset_publication_fails_if_beta_advances_during_preparation(self):
        workflow = (SCRIPTS.parent / ".github/workflows/beta-release.yml").read_text()
        _, _, step = workflow.partition("      - name: Publish beta assets\n")
        _, _, script = step.partition("        run: |\n")
        script = script.split("\n\n  sbom:", 1)[0]
        self.commit("beta tip")
        built = self.git("rev-parse", "HEAD")
        self.git("branch", f"beta/{BASE}")
        self.git("remote", "add", "origin", str(self.root))
        self.write("fix", "new beta tip")
        self.commit("advance beta")
        current = self.git("rev-parse", "HEAD")
        (self.root / "dist").mkdir()
        self.write("dist/index.html", "dashboard")
        # Move the branch after the first tip check, when the step fetches dist.
        git_hook = f'''
git() {{
  if [[ "$1" == fetch ]]; then
    command git branch -f "beta/{BASE}" "{current}"
  fi
  command git "$@"
}}
'''
        env = dict(os.environ, BUILD_SHA=built, VERSION=BASE,
                   GITHUB_REF=f"refs/heads/beta/{BASE}", GITHUB_REF_NAME=f"beta/{BASE}")
        with self.assertRaises(subprocess.CalledProcessError) as failed:
            self.cmd("bash", "-eo", "pipefail", "-c", git_hook + script, env=env)
        self.assertIn(f"Beta branch tip is {current}, expected {built}", failed.exception.stdout)
        self.assertEqual(self.git("branch", "--list", f"ppa-build-{BASE}"), "")


class ForwardPortHistory(BetaRepo):
    def test_second_respin_is_first_tag(self):
        self.write(".changeset/cut.md", '---\n"landscape-ui": patch\n---\n\nOriginal cut note.\n')
        self.write(".changeset/README.md", "Keep this.\n")
        self.commit("cut")
        self.git("switch", "-qc", f"beta/{BASE}")
        self.cmd("node", "scripts/beta-version-update.cjs", f"beta/{BASE}")
        self.commit("prepare original beta")
        for respin in (1, 2):
            self.write(f"fix-{respin}", f"Fix {respin}\n")
            self.stamp(f"{BASE}.{respin}", f"27.04~beta.3.{respin}-0landscape0")
            self.commit(f"fix and stamp respin {respin}")
        version = self.version(f"beta/{BASE}")
        built = self.git("rev-parse", "HEAD")
        self.git("tag", version, built)
        self.git("switch", "-q", "main")
        self.write(".changeset/later.md", "Later main work.\n")
        self.commit("later main work")
        self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), version, built, "main")
        self.assertEqual(self.git("tag", "--list"), BASE + ".2")
        self.assertEqual(self.git("rev-parse", version), built)
        self.assertEqual(self.git("log", "--reverse", "--format=%s", "main..HEAD").splitlines(), [
            "prepare original beta", "fix and stamp respin 1", "fix and stamp respin 2",
        ])
        self.assertEqual(self.git("diff", "--name-status", "main", "--", ".changeset"), "D\t.changeset/cut.md")
        self.assertEqual(self.git("diff", "--exit-code", built, "HEAD", "--", "CHANGELOG.md", "debian/changelog", "package.json", "fix-1", "fix-2"), "")
        self.assertIn("Original cut note.", (self.root / "CHANGELOG.md").read_text())

        self.git("switch", "-q", "main")
        self.git("merge", "--squash", f"beta-forward-port/{version}")
        self.git("commit", "-qm", f"forward-port\n\nLandscape-Beta-Source: {built}")
        self.git("switch", "-q", f"beta/{BASE}")
        self.stamp(f"{BASE}.3", "27.04~beta.3.3-0landscape0")
        self.commit("respin after squash")
        self.git("tag", f"{BASE}.3")
        self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), f"{BASE}.3", self.git("rev-parse", "HEAD"), "main")
        self.assertEqual(self.git("log", "--format=%s", "main..HEAD"), "respin after squash")

        # A retry for an older tag must not replay over a newer checkpoint.
        older = self.git("rev-parse", f"{BASE}.2~1")
        self.git("tag", f"{BASE}.1", older)
        self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), f"{BASE}.1", older, "main")
        self.assertEqual(self.git("rev-parse", "HEAD"), self.git("rev-parse", "main"))

    def test_conflict_leaves_tag_and_reports_manual_checkpoint(self):
        self.commit("cut")
        self.git("switch", "-qc", f"beta/{BASE}")
        self.stamp(BASE, DEBIAN)
        self.commit("prepare beta")
        built = self.git("rev-parse", "HEAD")
        self.git("tag", BASE, built)
        self.git("switch", "-q", "main")
        self.write("package.json", '{"version":"26.10.0.1"}\n')
        self.commit("independent main version edit")
        main = self.git("rev-parse", "main")
        with self.assertRaises(subprocess.CalledProcessError) as failed:
            self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), BASE, built, "main")
        self.assertIn(f"Landscape-Beta-Source: {built}", failed.exception.stderr)
        self.assertEqual(self.git("rev-parse", BASE), built)
        self.assertEqual(self.git("rev-parse", "main"), main)

    def test_coauthor_trailer_empty_commit_short_sha_and_out_of_order_checkpoints(self):
        self.commit("cut")
        self.git("switch", "-qc", f"beta/{BASE}")
        self.stamp(BASE, DEBIAN)
        self.commit("prepare beta")
        first = self.git("rev-parse", "HEAD")
        self.git("commit", "--allow-empty", "-qm", "retrigger CI")
        self.write("fix-between", "Fix between\n")
        self.commit("fix before respin 1")
        between = self.git("rev-parse", "HEAD")
        self.stamp(f"{BASE}.1", "27.04~beta.3.1-0landscape0")
        self.commit("respin 1")
        second = self.git("rev-parse", "HEAD")
        self.git("tag", f"{BASE}.1", second)

        # Replay with an originally empty commit on the beta branch.
        self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), f"{BASE}.1", second, "main")
        self.assertEqual(
            self.git("log", "--reverse", "--format=%s", "main..HEAD").splitlines(),
            ["prepare beta", "fix before respin 1", "respin 1"],
        )

        # GitHub squash-merge appends a Co-authored-by paragraph after the trailer,
        # and a hand-written recovery PR may record a short SHA.
        self.git("switch", "-q", "main")
        self.git("merge", "--squash", f"beta-forward-port/{BASE}.1")
        short_second = second[:12]
        self.git(
            "commit", "-qm",
            f"forward-port\n\nLandscape-Beta-Source: {short_second}\n\n"
            "---------\n\nCo-authored-by: Dev <dev@example.org>",
        )

        # Simulate an out-of-order merge on main that records an older checkpoint
        # after the newer checkpoint.
        self.git("commit", "--allow-empty", "-qm", f"late merge\n\nLandscape-Beta-Source: {first}")

        # A later respin must still pick the furthest-along checkpoint (second), not first.
        self.git("switch", "-q", f"beta/{BASE}")
        self.stamp(f"{BASE}.2", "27.04~beta.3.2-0landscape0")
        self.commit("respin 2")
        third = self.git("rev-parse", "HEAD")
        self.git("tag", f"{BASE}.2", third)
        self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), f"{BASE}.2", third, "main")
        self.assertEqual(self.git("log", "--format=%s", "main..HEAD"), "respin 2")

        # Retrying an older tag strictly between first and second must scan past
        # the late first checkpoint and recognize it is already incorporated via second.
        self.git("tag", BASE, between)
        self.cmd("bash", str(SCRIPTS / "forward-port-beta.sh"), BASE, between, "main")
        self.assertEqual(self.git("rev-parse", "HEAD"), self.git("rev-parse", "main"))


class LaunchpadRehearsal(unittest.TestCase):
    def setUp(self):
        self.publication = Publication("landscape/self-hosted-beta", DEBIAN, MARKER)

    def test_retry_resumes_accepted_upload_without_signing_again(self):
        with patch.object(self.publication, "run_upload", return_value="upload/1"), \
                patch.object(self.publication, "sources", side_effect=lambda *args: iter(())), \
                patch("subprocess.run") as run:
            self.publication.upload(Path("artifacts"))
        run.assert_not_called()

    def test_each_ppa_accepts_only_its_own_stage(self):
        cases = (
            ("landscape/self-hosted-beta", DEBIAN, True),
            ("landscape/self-hosted-beta", "27.04~beta.3.1-0landscape0", True),
            ("landscape/self-hosted-beta", "27.04~alpha.1-0landscape0", False),
            ("landscape/self-hosted-beta", "0~rehearsal.17-0landscape0", False),
            ("landscape/self-hosted-beta", DEBIAN, False, "Landscape-UI-Beta:1:abc1234"),
        )
        for ppa, version, allowed, *marker in cases:
            marker = marker[0] if marker else MARKER
            publication = Mock()
            argv = ["launchpad-beta.py", "preflight", version, "--ppa", ppa, "--marker", marker]
            with self.subTest(ppa=ppa, version=version), patch.object(sys, "argv", argv), \
                    patch.dict(GLOBALS, {"Publication": publication}), patch("sys.stderr"):
                if allowed:
                    LP["main"]()
                    publication.assert_called_once_with(ppa, version, MARKER)
                    self.assertEqual(GLOBALS["PACKAGE"], "landscape-dashboard")
                else:
                    with self.assertRaises(SystemExit):
                        LP["main"]()
                    publication.assert_not_called()

    def test_daily_ppa_is_not_a_choice(self):
        argv = ["launchpad-beta.py", "preflight", DEBIAN, "--ppa", "landscape/self-hosted-daily", "--marker", MARKER]
        publication = Mock()
        with patch.object(sys, "argv", argv), patch.dict(GLOBALS, {"Publication": publication}), \
                patch("sys.stderr") as stderr, self.assertRaises(SystemExit) as exited:
            LP["main"]()
        self.assertEqual(exited.exception.code, 2)
        written = "".join(call.args[0] for call in stderr.write.call_args_list)
        self.assertIn("argument --ppa: invalid choice: 'landscape/self-hosted-daily'", written)
        publication.assert_not_called()

    def test_original_retry_resumes_but_fresh_run_stops_before_upload(self):
        upload = {"status": "Done", "contains_source": True, "package_version": DEBIAN,
                  "changes_file_url": "changes", "self_link": "upload/1"}
        changes = f"Changes:\n   * {MARKER}:jammy\n".encode()
        fresh_run = Publication("landscape/self-hosted-beta", DEBIAN, f"Landscape-UI-Beta:2:{SHA}")
        with patch.dict(GLOBALS, {"collection": Mock(side_effect=lambda *a, **k: iter([upload])),
                                  "fresh": Mock(return_value=changes)}), \
                patch.object(self.publication, "sources", side_effect=lambda *args: iter(())), \
                patch("subprocess.run") as run:
            self.publication.upload(Path("unused"))  # The original run's retry.
            for step in (fresh_run.preflight, lambda: fresh_run.upload(Path("unused"))):
                with self.assertRaisesRegex(RuntimeError, "from a different run"):
                    step()
        run.assert_not_called()

class LocalCopyAndVerification(unittest.TestCase):
    """CI verifies in one read-only pass; the owner copies locally."""

    UPLOAD = "https://api.launchpad.net/devel/ubuntu/jammy/+upload/1"

    def setUp(self):
        self.publication = Publication("landscape/self-hosted-beta", DEBIAN, MARKER)
        self.upload = self.UPLOAD
        self.publications = {}  # (series, status) -> [source]
        self.binaries = {}  # source self_link -> {build ID}
        self.build_states = []
        self.waits = []
        self.publish("jammy", upload=self.UPLOAD)
        self.copies_visible = True  # False: Launchpad accepted the request but shows nothing yet.
        self.archive = Mock()

        def copy(**kwargs):
            self.assertEqual((kwargs["source_name"], kwargs["version"]), ("landscape-dashboard", DEBIAN))
            self.assertEqual((kwargs["from_series"], kwargs["from_pocket"], kwargs["to_pocket"]),
                             ("jammy", "Release", "Release"))
            self.assertIs(kwargs["from_archive"], self.archive)
            self.assertTrue(kwargs["include_binaries"])
            if self.copies_visible:
                self.pend(kwargs["to_series"])

        self.archive.copyPackage.side_effect = copy
        summary = tempfile.NamedTemporaryFile("r", suffix=".md")
        self.addCleanup(summary.close)
        self.summary = summary
        state = tempfile.TemporaryDirectory()
        self.addCleanup(state.cleanup)
        self.state = Path(state.name)
        for patcher in (
            patch.object(self.publication, "run_upload", side_effect=lambda: self.upload),
            patch.object(self.publication, "sources", side_effect=lambda series, status: iter(
                self.publications.get((series, status), []))),
            patch.object(self.publication, "builds", side_effect=lambda source, series: set(
                self.binaries.get(source["self_link"], ()))),
            patch.dict(GLOBALS, {"wait_for": self.wait,
                                 "collection": Mock(side_effect=lambda *a, **k: iter(self.build_states))}),
            patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": summary.name, "GITHUB_SERVER_URL": "https://github.com",
                                    "GITHUB_REPOSITORY": "canonical/landscape-ui", "XDG_STATE_HOME": state.name}),
            patch("time.sleep", side_effect=AssertionError("no sleeping")),
            patch("sys.stdout"),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def publish(self, series, build="jammy-build", upload=None):
        link = f"{series}-published"
        self.publications[(series, "Published")] = [{"self_link": link, "packageupload_link": upload}]
        self.publications.pop((series, "Pending"), None)
        self.binaries[link] = {build} if build else set()

    def pend(self, series):
        self.publications[(series, "Pending")] = [{"self_link": f"{series}-pending", "packageupload_link": None}]

    def remove(self, series):
        for status in ("Published", "Pending"):
            self.publications.pop((series, status), None)

    def wait(self, check, _, description):
        # Only the local copy waits: Launchpad publishes the requested copies.
        self.waits.append(description)
        for series in ("noble", "resolute"):
            if (series, "Pending") in self.publications:
                self.publish(series)
        if not check():
            raise LP["Timeout"](f"Timed out waiting for {description}")
        return True

    def journal(self):
        files = list(self.state.glob("landscape-ui-beta/*.json"))
        return json.loads(files[0].read_text()) if files else None

    def copied_to(self):
        return [call.kwargs["to_series"] for call in self.archive.copyPackage.call_args_list]

    def read_summary(self):
        return Path(self.summary.name).read_text()

    def verify_fails(self, error, pattern):
        with self.assertRaisesRegex(LP[error], pattern):
            self.publication.verify()
        self.assertEqual(self.waits, [], "verification must not poll")

    def test_success_only_when_all_three_series_publish_this_runs_build(self):
        self.publish("noble")
        self.publish("resolute")
        self.publication.verify()
        self.assertEqual((self.waits, self.read_summary()), ([], ""))

    def test_matching_marker_but_different_jammy_publication_is_a_mismatch(self):
        self.publish("jammy", upload="https://api.launchpad.net/devel/ubuntu/jammy/+upload/2")
        self.publish("noble")
        self.publish("resolute")
        self.verify_fails("Conflict", r"jammy publishes .* from .*\+upload/2, not this run's upload .*\+upload/1")
        self.publish("jammy", upload=None)  # A copy into Jammy has no upload.
        self.verify_fails("Conflict", "not this run's upload")
        with self.assertRaisesRegex(LP["Conflict"], "not this run's upload"):
            self.publication.copy(self.archive)
        self.archive.copyPackage.assert_not_called()

    def test_jammy_not_ready_fails_at_once_with_next_steps(self):
        cases = (
            ("no upload", "jammy has no accepted upload"),
            ("pending source", "accepted but not published yet"),
            ("no binary", "jammy binary of .* is not published yet"),
        )
        for case, pattern in cases:
            with self.subTest(case):
                self.upload = None if case == "no upload" else self.UPLOAD
                self.remove("jammy")
                if case == "pending source":
                    self.publications[("jammy", "Pending")] = [{"self_link": "j", "packageupload_link": self.UPLOAD}]
                elif case == "no binary":
                    self.publish("jammy", build=None, upload=self.UPLOAD)
                self.verify_fails("NotReady", pattern)
                with self.assertRaisesRegex(LP["NotReady"], pattern):
                    self.publication.copy(self.archive)
        self.assertIn("Not yet published: jammy binary", self.read_summary())
        self.archive.copyPackage.assert_not_called()

    def test_terminal_jammy_states_are_mismatches_not_retries(self):
        self.publish("jammy", build=None, upload=self.UPLOAD)
        for state in ("Cancelled build", "Build for superseded Source"):
            self.build_states = [{"buildstate": state, "web_link": "jammy-build-page"}]
            with self.subTest(state=state):
                self.verify_fails("Conflict", f"{state}.*jammy-build-page")
        self.remove("jammy")
        self.publications[("jammy", "Superseded")] = [{"self_link": "old-jammy", "packageupload_link": self.UPLOAD}]
        self.verify_fails("Conflict", "superseded.*old-jammy")

    def test_missing_or_pending_destination_fails_at_once_naming_the_next_step(self):
        self.publish("noble")
        self.pend("resolute")
        self.verify_fails("NotReady", "resolute is pending")
        self.remove("resolute")
        self.remove("noble")
        command = f"python3 scripts/launchpad-beta.py copy {DEBIAN} --ppa landscape/self-hosted-beta --marker {MARKER}"
        self.verify_fails("NotReady", "noble is missing, resolute is missing")
        summary = self.read_summary()
        for text in ("Not yet published: noble (missing), resolute (missing)", "resolute (pending)",
                     "landscape/self-hosted-beta", "landscape-dashboard", DEBIAN, SHA, command,
                     "Wait for that command to confirm both", "Re-run failed jobs",
                     "https://github.com/canonical/landscape-ui/actions/runs/1", "tags only if all three"):
            self.assertIn(text, summary)

    def test_destination_build_mismatch_stops_verification_and_copy(self):
        self.publish("noble", build="unrelated-build")
        self.pend("resolute")
        self.verify_fails("Conflict", "noble publishes .*unrelated-build.*not the jammy build jammy-build")
        with self.assertRaisesRegex(LP["Conflict"], "noble publishes"):
            self.publication.copy(self.archive)
        self.archive.copyPackage.assert_not_called()

    def test_retry_rereads_destinations_instead_of_reusing_an_earlier_result(self):
        self.publish("noble")
        self.publish("resolute")
        self.publication.verify()
        self.remove("noble")  # Deleted between attempts.
        self.verify_fails("NotReady", "noble is missing")

    def test_main_reports_mismatch_differently_from_not_ready(self):
        argv = ["launchpad-beta.py", "verify", DEBIAN, "--ppa", "landscape/self-hosted-beta", "--marker", MARKER]
        for error, title, hint in (("Conflict", "Publication mismatch", "rerunning will not fix"),
                                   ("NotReady", "Not published yet", "Run `python3")):
            publication = Mock()
            publication.return_value.verify.side_effect = LP[error]("noble: Run `python3 ...`")
            with self.subTest(error), patch.object(sys, "argv", argv), patch("sys.stderr") as stderr, \
                    patch.dict(GLOBALS, {"Publication": publication}), patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
                with self.assertRaises(SystemExit) as exited:
                    LP["main"]()
                written = "".join(call.args[0] for call in stderr.write.call_args_list)
            self.assertEqual(exited.exception.code, 1)
            self.assertIn(f"::error title={title}::", written)
            self.assertIn(hint, written)

    def test_copy_completes_a_partial_copy_and_reruns_idempotently(self):
        self.publish("noble")
        self.publication.copy(self.archive)
        self.assertEqual(self.copied_to(), ["resolute"])
        self.assertEqual(self.journal(), {})  # Cleared once both copies publish.
        self.publication.copy(self.archive)  # Both verified: nothing is copied again.
        self.assertEqual(self.copied_to(), ["resolute"])
        self.waits.clear()
        self.publication.verify()

    def test_conflict_in_either_destination_stops_before_any_copy(self):
        self.publish("resolute", build="unrelated-build")  # Noble is missing and would be copied first.
        with self.assertRaisesRegex(LP["Conflict"], "resolute publishes .*unrelated-build"):
            self.publication.copy(self.archive)
        self.archive.copyPackage.assert_not_called()
        self.assertIsNone(self.journal())

    def test_submitted_copy_with_no_visible_publication_is_not_resubmitted(self):
        self.publish("noble")
        self.copies_visible = False
        with self.assertRaisesRegex(LP["NotReady"], "resolute does not publish .* Do not resubmit"):
            self.publication.copy(self.archive)
        self.assertEqual(self.copied_to(), ["resolute"])
        self.assertEqual(self.journal()["resolute"]["state"], "submitted")

        # Next invocation: still nothing visible, so the outcome is unknown.
        packages = "https://launchpad.net/~landscape/+archive/ubuntu/self-hosted-beta/+packages"
        with self.assertRaises(LP["NotReady"]) as unknown:
            self.publication.copy(self.archive)
        for text in ("resolute: a copy of", "was submitted", "will not submit it again", packages,
                     "--resubmit resolute"):
            self.assertIn(text, str(unknown.exception))
        self.assertEqual(self.copied_to(), ["resolute"])

        # The queued copy appears later: the rerun completes it without a new request.
        self.pend("resolute")
        self.publication.copy(self.archive)
        self.assertEqual(self.copied_to(), ["resolute"])
        self.assertEqual(self.journal(), {})

    def test_owner_resubmits_only_after_checking(self):
        self.publish("noble")
        self.copies_visible = False
        with self.assertRaises(LP["NotReady"]):
            self.publication.copy(self.archive)
        self.copies_visible = True  # The first request failed; the owner saw it on +packages.
        self.publication.copy(self.archive, resubmit=["resolute"])
        self.assertEqual(self.copied_to(), ["resolute", "resolute"])

    def test_interruption_during_the_request_counts_as_possibly_submitted(self):
        self.archive.copyPackage.side_effect = KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            self.publication.copy(self.archive)
        self.assertEqual(self.journal()["noble"]["state"], "possibly submitted")
        self.archive.copyPackage.side_effect = None
        with self.assertRaisesRegex(LP["NotReady"], "noble: a copy of .* was possibly submitted"):
            self.publication.copy(self.archive)
        self.assertEqual(self.archive.copyPackage.call_count, 1)

    def test_resubmit_is_only_for_copy(self):
        argv = ["launchpad-beta.py", "verify", DEBIAN, "--ppa", "landscape/self-hosted-beta", "--marker", MARKER,
                "--resubmit", "noble"]
        with patch.object(sys, "argv", argv), patch("sys.stderr"), self.assertRaises(SystemExit) as exited:
            LP["main"]()
        self.assertEqual(exited.exception.code, 2)

    def test_copy_does_not_repeat_a_requested_copy(self):
        self.pend("noble")
        self.publication.copy(self.archive)
        self.assertEqual(self.copied_to(), ["resolute"])
        self.waits.clear()
        self.publication.verify()

    def test_upload_hands_off_the_copy_and_retry_does_not_sign_again(self):
        build_url = "https://launchpad.net/~landscape/+archive/ubuntu/self-hosted-beta/+build/123"
        with patch.dict(GLOBALS, {"collection": Mock(return_value=iter([{"web_link": build_url}]))}), \
                patch("subprocess.run") as run:
            self.publication.upload(Path("unused"))
        run.assert_not_called()
        summary = self.read_summary()
        self.assertIn(f"copy {DEBIAN} --ppa landscape/self-hosted-beta --marker {MARKER}", summary)
        self.assertIn("and tags only if all three publish this run's build.", summary)
        self.assertIn(f"[Jammy build status]({build_url})", summary)

    def test_upload_summary_falls_back_if_build_lookup_fails(self):
        with patch.dict(GLOBALS, {"collection": Mock(side_effect=TimeoutError("API timeout"))}), \
                patch("subprocess.run") as run:
            self.publication.upload(Path("unused"))
        run.assert_not_called()
        self.assertIn("[PPA build list](https://launchpad.net/~landscape/+archive/ubuntu/self-hosted-beta/+builds)",
                      self.read_summary())


class WorkflowGates(unittest.TestCase):
    def setUp(self):
        text = (SCRIPTS.parent / ".github/workflows/beta-release.yml").read_text()
        parts = re.split(r"^  ([\w-]+):\n", text.split("\njobs:\n", 1)[1], flags=re.M)
        self.jobs = dict(zip(parts[1::2], parts[2::2]))

    def test_only_the_upload_job_holds_a_launchpad_secret(self):
        holders = sorted(name for name, body in self.jobs.items() if "secrets.LAUNCHPAD" in body)
        self.assertEqual(holders, ["upload-jammy"])
        self.assertIn("environment: launchpad-beta", self.jobs["upload-jammy"])
        verify = self.jobs["resolve-publication"]
        self.assertNotIn("environment:", verify)
        self.assertNotIn("secrets.", verify)
        self.assertIn("contents: read", verify)
        self.assertIn("launchpad-beta.py verify", verify)
        self.assertIn("timeout-minutes: 20\n", verify)
        self.assertNotIn("COPY_CREDENTIALS", "".join(self.jobs.values()))

    def test_beta_is_tagged_only_after_verification(self):
        tag = self.jobs["tag"]
        self.assertIn("needs: [route, resolve-publication]", tag)
        self.assertIn("    if: ${{ !cancelled() && needs.resolve-publication.result == 'success' && "
                      "needs.route.outputs.ppa == 'landscape/self-hosted-beta' }}\n", tag)
        self.assertNotRegex(tag, r"always\(\)|failure\(\)")

    def test_verification_gate_is_explicit(self):
        # The default success() would skip verification if any job up the chain were skipped.
        verify = self.jobs["resolve-publication"]
        self.assertIn("    if: ${{ !cancelled() && needs.route.result == 'success' && "
                      "needs.upload-jammy.result == 'success' }}\n", verify)
        self.assertNotRegex(verify, r"always\(\)|failure\(\)")

    def test_no_daily_ppa_route_or_forced_failure(self):
        workflow = "".join(self.jobs.values())
        self.assertNotIn("self-hosted-daily", workflow)
        self.assertNotIn("run_attempt", workflow)
        self.assertNotIn("    if:", self.jobs["publish-assets"])
        self.assertIn("needs.publish-assets.result == 'success'", self.jobs["upload-jammy"])

    def test_forward_port_runs_only_after_a_successful_beta_tag(self):
        job = self.jobs["forward-port"]
        self.assertIn("needs: [route, tag]", job)
        self.assertIn("    if: ${{ !cancelled() && needs.tag.result == 'success' && "
                      "needs.route.outputs.ppa == 'landscape/self-hosted-beta' }}\n", job)
        self.assertNotRegex(job, r"always\(\)|failure\(\)|secrets\.LAUNCHPAD")
        self.assertIn("contents: read", job)

    def test_forward_port_retry_reuses_the_existing_pr(self):
        job = self.jobs["forward-port"]
        lookup = job.index('-f state=all')
        merged = job.index('if [[ "$EXISTING" == *MERGED* ]]; then exit 0; fi')
        replay = job.index('bash "$SCRIPT" "$VERSION" "$SHA"')
        reuse = job.index('if [[ "$EXISTING" == *OPEN* ]]; then exit 0; fi')
        create = job.index("gh pr create --base main")
        self.assertLess(lookup, merged)
        self.assertLess(merged, replay)
        self.assertLess(replay, reuse)
        self.assertLess(reuse, create)
        self.assertEqual(job.count("gh pr create"), 1)
        self.assertIn('--force-with-lease="refs/heads/$BRANCH:$previous"', job)

    def test_changeset_exemption_is_scoped_to_packager_prep_and_forward_port_prs(self):
        text = (SCRIPTS.parent / ".github/workflows/validate.yml").read_text()
        step = text.split("- name: Verify changeset present", 1)[1].split("        env:", 1)[0]
        condition = " ".join(step.split("if: >-", 1)[1].split())
        self.assertEqual(condition, (
            "github.event.pull_request.base.ref && "
            "!(github.event.pull_request.user.login == 'landscape-packager[bot]' && "
            "github.event.pull_request.head.repo.full_name == github.repository && "
            "((startsWith(github.event.pull_request.head.ref, 'beta-prep/') && "
            "startsWith(github.event.pull_request.base.ref, 'beta/')) || "
            "(startsWith(github.event.pull_request.head.ref, 'beta-forward-port/') && "
            "github.event.pull_request.base.ref == 'main')))"))


class LaunchpadReads(unittest.TestCase):
    def response(self, body):
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=False)
        response.read.return_value = body
        return response

    def error(self, code):
        error = LP["HTTPError"]("https://lp/x", code, "error", {}, None)
        self.addCleanup(error.close)
        return error

    def test_transient_failures_are_retried(self):
        urlopen = Mock(side_effect=[self.error(503), LP["URLError"]("reset"), self.response(b"ok")])
        with patch.dict(GLOBALS, {"urlopen": urlopen}), patch("time.sleep") as sleep:
            self.assertEqual(LP["fresh"]("https://lp/x"), b"ok")
        self.assertEqual(urlopen.call_count, 3)
        self.assertEqual(sleep.call_count, 2)

    def test_connection_drops_while_reading_the_body_are_retried(self):
        truncated = self.response(b"")
        truncated.read.side_effect = IncompleteRead(b"partial")
        reset = self.response(b"")
        reset.read.side_effect = ConnectionResetError("reset by peer")
        urlopen = Mock(side_effect=[truncated, reset, self.response(b"ok")])
        with patch.dict(GLOBALS, {"urlopen": urlopen}), patch("time.sleep"):
            self.assertEqual(LP["fresh"]("https://lp/x"), b"ok")
        self.assertEqual(urlopen.call_count, 3)

    def test_permanent_failures_and_exhausted_retries_raise(self):
        urlopen = Mock(side_effect=self.error(404))
        with patch.dict(GLOBALS, {"urlopen": urlopen}), patch("time.sleep"):
            with self.assertRaises(LP["HTTPError"]):
                LP["fresh"]("https://lp/x")
        self.assertEqual(urlopen.call_count, 1)
        urlopen = Mock(side_effect=self.error(503))
        with patch.dict(GLOBALS, {"urlopen": urlopen}), patch("time.sleep"):
            with self.assertRaises(LP["HTTPError"]):
                LP["fresh"]("https://lp/x")
        self.assertEqual(urlopen.call_count, 3)


if __name__ == "__main__":
    unittest.main()
