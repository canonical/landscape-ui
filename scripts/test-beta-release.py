"""Local beta release rehearsal: python3 scripts/test-beta-release.py."""

import os
from configparser import MissingSectionHeaderError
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
ALPHA = "27.04-alpha.1"
ALPHA_DEBIAN = "27.04~alpha.1-0landscape0"


def stanza(version):
    return (
        f"landscape-dashboard ({version}) jammy; urgency=medium\n\n"
        "  * Release test.\n\n"
        " -- Landscape Team <landscape-team@canonical.com>  Fri, 20 Nov 2026 10:00:00 +0000\n\n"
    )


class VersionsAndHistory(unittest.TestCase):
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

    def test_alpha_prepares_routes_to_daily_and_builds_the_real_package(self):
        for name in ("control", "rules", "install", "source/format", "copyright"):
            (self.root / "debian" / name).parent.mkdir(exist_ok=True)
            shutil.copyfile(SCRIPTS.parent / "debian" / name, self.root / "debian" / name)
        shutil.copyfile(SCRIPTS / "build-beta-source.sh", self.root / "scripts/build-beta-source.sh")
        self.commit("cut")
        self.git("remote", "add", "origin", str(self.root))
        branch = f"beta/{ALPHA}"
        self.git("switch", "-qc", branch)
        self.assertEqual(self.route(branch), {"decision": "prepare"})

        env = {key: value for key, value in os.environ.items() if key != "GITHUB_OUTPUT"}
        self.cmd("node", "scripts/beta-version-update.cjs", branch, env=env)
        self.assertEqual(self.version(branch), ALPHA)
        self.assertTrue((self.root / "debian/changelog").read_text().startswith(
            f"landscape-dashboard ({ALPHA_DEBIAN}) jammy;"))
        self.commit("prepared alpha")
        built = self.git("rev-parse", "HEAD")
        self.assertEqual(self.route(branch), {
            "decision": "publish", "version": ALPHA, "deb-version": ALPHA_DEBIAN,
            "marker": f"Landscape-UI-Beta:17:{built}", "ppa": "landscape/self-hosted-daily", "sha": built,
        })
        self.cmd("dpkg", "--compare-versions", ALPHA_DEBIAN, "lt", "27.04~beta.1")

        for name in ("assets", "icons"):
            (self.root / "dist" / name).mkdir(parents=True)
        self.write("dist/index.html", "dashboard")
        self.write("dist/favicon.svg", "<svg/>")
        marker = f"Landscape-UI-Beta:17:{built}"
        self.cmd("bash", "scripts/build-beta-source.sh", ALPHA_DEBIAN, str(self.root / "out"), marker)
        changes = (self.root / f"out/jammy/landscape-dashboard_{ALPHA_DEBIAN}_source.changes").read_text().splitlines()
        for line in ("Source: landscape-dashboard", f"Version: {ALPHA_DEBIAN}",
                     "Distribution: jammy", f"   * {marker}:jammy"):
            self.assertIn(line, changes)
        dsc = (self.root / f"out/jammy/landscape-dashboard_{ALPHA_DEBIAN}.dsc").read_text().splitlines()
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


class LaunchpadRehearsal(unittest.TestCase):
    def setUp(self):
        self.publication = Publication("landscape/self-hosted-daily", ALPHA_DEBIAN, MARKER)

    def test_terminal_jammy_states_report_the_launchpad_link(self):
        source = {"self_link": "jammy-source"}
        for state in ("Cancelled build", "Build for superseded Source"):
            build = {"buildstate": state, "web_link": "jammy-build"}
            with self.subTest(state=state), \
                    patch.object(self.publication, "sources", side_effect=lambda _, status: iter([source] if status == "Pending" else [])), \
                    patch.dict(GLOBALS, {"collection": Mock(return_value=[build])}), \
                    self.assertRaisesRegex(RuntimeError, f"{state}.*jammy-build"):
                self.publication.binary_build("jammy")
        with patch.object(self.publication, "sources", side_effect=lambda _, status: iter([source] if status == "Superseded" else [])), \
                self.assertRaisesRegex(RuntimeError, "superseded.*jammy-source"):
            self.publication.binary_build("jammy")

    def test_retry_resumes_accepted_upload_without_signing_again(self):
        with patch.object(self.publication, "accepted", return_value=True), \
                patch("subprocess.run") as run:
            self.publication.upload(Path("artifacts"))
        run.assert_not_called()

    def test_each_ppa_accepts_only_its_own_stage(self):
        cases = (
            ("landscape/self-hosted-daily", ALPHA_DEBIAN, True),
            ("landscape/self-hosted-beta", DEBIAN, True),
            ("landscape/self-hosted-beta", "27.04~beta.3.1-0landscape0", True),
            ("landscape/self-hosted-daily", DEBIAN, False),
            ("landscape/self-hosted-beta", ALPHA_DEBIAN, False),
            ("landscape/self-hosted-daily", "0~rehearsal.17-0landscape0", False),
            ("landscape/self-hosted-daily", ALPHA_DEBIAN, False, "Landscape-UI-Beta:1:abc1234"),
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

    def test_original_retry_resumes_but_fresh_run_stops_before_upload(self):
        upload = {"status": "Done", "contains_source": True, "package_version": ALPHA_DEBIAN,
                  "changes_file_url": "changes"}
        changes = f"Changes:\n   * {MARKER}:jammy\n".encode()
        fresh_run = Publication("landscape/self-hosted-daily", ALPHA_DEBIAN, f"Landscape-UI-Beta:2:{SHA}")
        with patch.dict(GLOBALS, {"collection": Mock(side_effect=lambda *a, **k: iter([upload])),
                                  "fresh": Mock(return_value=changes)}), \
                patch("subprocess.run") as run:
            self.publication.upload(Path("unused"))  # The original run's retry.
            for step in (fresh_run.preflight, lambda: fresh_run.upload(Path("unused"))):
                with self.assertRaisesRegex(RuntimeError, "from a different run"):
                    step()
        run.assert_not_called()

    def test_manual_verification_rejects_unrelated_build(self):
        with patch.object(self.publication, "binary_build", return_value="unrelated-build"), \
                self.assertRaisesRegex(RuntimeError, "not copied from the verified Jammy build"):
            self.publication.verified_copy("noble", "jammy-build")

class LocalCopyAndVerification(unittest.TestCase):
    """The owner copies locally; Actions only verifies, without credentials."""

    def setUp(self):
        self.publication = Publication("landscape/self-hosted-beta", DEBIAN, MARKER)
        self.published = {"jammy": "jammy-build"}
        self.pending = set()
        self.archive = Mock()

        def copy(**kwargs):
            self.assertEqual((kwargs["source_name"], kwargs["version"]), ("landscape-dashboard", DEBIAN))
            self.assertEqual((kwargs["from_series"], kwargs["from_pocket"], kwargs["to_pocket"]),
                             ("jammy", "Release", "Release"))
            self.assertIs(kwargs["from_archive"], self.archive)
            self.assertTrue(kwargs["include_binaries"])
            self.published[kwargs["to_series"]] = "jammy-build"

        self.archive.copyPackage.side_effect = copy
        summary = tempfile.NamedTemporaryFile("r", suffix=".md")
        self.addCleanup(summary.close)
        self.summary = summary
        for patcher in (
            patch.object(self.publication, "accepted", return_value=True),
            patch.object(self.publication, "binary_build", side_effect=lambda series: self.published.get(series)),
            patch.object(self.publication, "sources", side_effect=lambda series, status: iter(
                [{"self_link": series}] if status == "Pending" and series in self.pending else [])),
            patch.dict(GLOBALS, {"wait_for": self.wait}),
            patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": summary.name, "GITHUB_SERVER_URL": "https://github.com",
                                    "GITHUB_REPOSITORY": "canonical/landscape-ui"}),
            patch("sys.stdout"),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def wait(self, check, _, description):
        # Launchpad finishes requested copies; a missing copy stays missing.
        for series in list(self.pending):
            self.published[series] = "jammy-build"
            self.pending.discard(series)
        result = check()
        if not result:
            raise RuntimeError(f"Timed out waiting for {description}")
        return result

    def copied_to(self):
        return [call.kwargs["to_series"] for call in self.archive.copyPackage.call_args_list]

    def test_copy_requires_this_runs_published_jammy_binary(self):
        del self.published["jammy"]
        with self.assertRaisesRegex(RuntimeError, "jammy binary of .* is not published yet"):
            self.publication.copy(self.archive)
        self.publication.accepted.return_value = False
        with self.assertRaisesRegex(RuntimeError, "No accepted jammy upload .* from this run"):
            self.publication.copy(self.archive)
        self.publication.accepted.side_effect = RuntimeError("already accepted from a different run")
        with self.assertRaisesRegex(RuntimeError, "different run"):
            self.publication.copy(self.archive)
        self.archive.copyPackage.assert_not_called()

    def test_copy_completes_a_partial_copy_and_reruns_idempotently(self):
        self.published["noble"] = "jammy-build"
        self.publication.copy(self.archive)
        self.assertEqual(self.copied_to(), ["resolute"])
        self.publication.copy(self.archive)  # Both verified: nothing is copied again.
        self.assertEqual(self.copied_to(), ["resolute"])

    def test_copy_does_not_repeat_a_requested_copy(self):
        self.pending.add("noble")
        self.publication.copy(self.archive)
        self.assertEqual(self.copied_to(), ["resolute"])
        self.assertEqual(self.published, dict.fromkeys(("jammy", "noble", "resolute"), "jammy-build"))

    def test_destination_with_another_build_stops_copy_and_verification(self):
        self.published["noble"] = "unrelated-build"
        for step in (lambda: self.publication.copy(self.archive), self.publication.verify):
            with self.assertRaisesRegex(RuntimeError, "noble .* was not copied from the verified Jammy build"):
                step()
        self.archive.copyPackage.assert_not_called()

    def test_verification_reports_missing_copies_with_the_local_command(self):
        self.published["noble"] = "jammy-build"
        command = f"python3 scripts/launchpad-beta.py copy {DEBIAN} --ppa landscape/self-hosted-beta --marker {MARKER}"
        with self.assertRaises(RuntimeError) as failed:
            self.publication.verify()
        self.assertIn("resolute has no copy", str(failed.exception))
        self.assertIn(command, str(failed.exception))
        summary = Path(self.summary.name).read_text()
        for text in ("Missing copies in resolute", "landscape/self-hosted-beta", "landscape-dashboard", DEBIAN,
                     SHA, command, "https://github.com/canonical/landscape-ui/actions/runs/1", "before tagging"):
            self.assertIn(text, summary)

    def test_verification_passes_only_when_both_destinations_have_the_jammy_build(self):
        self.published.update(noble="jammy-build")
        self.pending.add("resolute")  # Requested by the owner, still building: wait for Launchpad.
        self.publication.verify()
        self.assertEqual(Path(self.summary.name).read_text(), "")

    def test_upload_hands_off_the_copy_and_retry_does_not_sign_again(self):
        alpha = Publication("landscape/self-hosted-daily", ALPHA_DEBIAN, MARKER)
        with patch.object(alpha, "accepted", return_value=True), patch("subprocess.run") as run:
            alpha.upload(Path("unused"))
        run.assert_not_called()
        summary = Path(self.summary.name).read_text()
        self.assertIn(f"copy {ALPHA_DEBIAN} --ppa landscape/self-hosted-daily --marker {MARKER}", summary)
        self.assertIn("alphas are never tagged", summary)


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
        self.assertNotIn("COPY_CREDENTIALS", "".join(self.jobs.values()))

    def test_beta_is_tagged_only_after_verification_and_alpha_never(self):
        tag = self.jobs["tag"]
        self.assertIn("needs: [route, resolve-publication]", tag)
        self.assertIn("    if: needs.route.outputs.ppa == 'landscape/self-hosted-beta'\n", tag)
        self.assertNotRegex(tag, r"always\(\)|cancelled\(\)|failure\(\)")

    def test_alpha_fails_once_after_jammy_acceptance(self):
        upload = self.jobs["upload-jammy"]
        sign = upload.index("- name: Sign, upload and check Launchpad acceptance")
        fail = upload.index("- name: Exercise recovery after Jammy acceptance")
        self.assertLess(sign, fail)
        self.assertIn("if: needs.route.outputs.ppa == 'landscape/self-hosted-daily' && github.run_attempt == '1'",
                      upload[fail:])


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
