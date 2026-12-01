#!/usr/bin/env python3
import json
import os
import subprocess
import sys
import tempfile
import unittest

HOOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "guard-main.py")


def sh(directory, *args):
    subprocess.run(args, cwd=directory, check=True, capture_output=True)


class GuardMain(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.repo = os.path.join(cls.tmp.name, "repo")
        cls.feature = os.path.join(cls.tmp.name, "feature")
        cls.other = os.path.join(cls.tmp.name, "other")
        for path in (cls.repo, cls.other):
            os.makedirs(path)
            sh(path, "git", "init", "-q", "-b", "main")
            sh(path, "git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first")
        sh(cls.repo, "git", "worktree", "add", "-q", cls.feature, "-b", "feature")

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def blocked(self, command, cwd=None):
        event = {"tool_input": {"command": command}, "cwd": cwd or self.repo}
        env = dict(os.environ, CLAUDE_PROJECT_DIR=self.repo)
        done = subprocess.run([sys.executable, HOOK], input=json.dumps(event), text=True, capture_output=True, env=env)
        self.assertIn(done.returncode, (0, 2), done.stderr)
        return done.returncode == 2

    def test_blocks_writes_to_main(self):
        for command in (
            "git commit -m x",
            "git add a.txt && git commit -q -F - -- a.txt <<'EOF'\nmessage\nEOF",
            "git -C {} commit -m x".format(self.repo),
            "git push",
            "git push 2>&1 | tail -3",
            "git push origin main",
            "git push -u origin main",
            "git push origin HEAD",
            "git push origin feature:main",
            "git push origin +refs/heads/main",
            "git push --force origin HEAD:refs/heads/main",
            "git push origin --delete main",
            "git push --all origin",
            "FOO=1 git push origin main",
            "git status\ngit push origin main",
        ):
            self.assertTrue(self.blocked(command), command)

    def edit_blocked(self, tool, path):
        event = {"tool_name": tool, "tool_input": {"file_path": path}, "cwd": self.repo}
        env = dict(os.environ, CLAUDE_PROJECT_DIR=self.repo)
        done = subprocess.run([sys.executable, HOOK], input=json.dumps(event), text=True, capture_output=True, env=env)
        self.assertIn(done.returncode, (0, 2), done.stderr)
        return done.returncode == 2

    def test_blocks_edits_on_main(self):
        for tool in ("Edit", "Write", "MultiEdit"):
            self.assertTrue(self.edit_blocked(tool, os.path.join(self.repo, "a.txt")), tool)
        self.assertTrue(self.edit_blocked("Write", os.path.join(self.repo, "new-dir", "b.txt")))

    def test_allows_edits_off_main(self):
        self.assertFalse(self.edit_blocked("Edit", os.path.join(self.feature, "a.txt")))
        self.assertFalse(self.edit_blocked("Write", os.path.join(self.other, "a.txt")))
        self.assertFalse(self.edit_blocked("Write", os.path.join(self.tmp.name, "scratch.txt")))

    def test_blocks_main_from_a_feature_worktree(self):
        self.assertTrue(self.blocked("git push origin HEAD:main", cwd=self.feature))
        self.assertTrue(self.blocked("cd {} && git commit -m x".format(self.repo), cwd=self.feature))

    def test_allows_branch_work(self):
        for command in (
            "git commit -m x",
            "git push",
            "git push -u origin feature",
            "git push origin HEAD",
            "git push --force-with-lease origin feature 2>&1 | tail -3",
        ):
            self.assertFalse(self.blocked(command, cwd=self.feature), command)
        for command in (
            "cd {} && git commit -m x".format(self.feature),
            "git -C {} push -u origin feature".format(self.feature),
            "git push origin feature",
            "git status && git log --oneline -3",
            "git pull origin main",
            "git fetch origin main",
            "git commit-tree HEAD^{tree}",
            "echo 'git push origin main'",
            "git log --grep 'push to main'",
            "git stash push -m main",
            "gh pr create --title 'commit and push to main'",
            "cd {} && git commit -m x".format(self.other),
            "git add a.txt && true <<'EOF'\ngit push origin main\nEOF",
        ):
            self.assertFalse(self.blocked(command), command)


if __name__ == "__main__":
    unittest.main()
