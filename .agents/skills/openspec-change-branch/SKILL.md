---
name: openspec-change-branch
description: Create a local Git branch named exactly after a newly scaffolded OpenSpec change in this project. Use during openspec-propose once the change root is known.
---

Use the basename of the resolved OpenSpec changeRoot as the exact branch name. Run Git from the project root, even when OpenSpec stores the planning artifacts elsewhere.

1. Check that the project is a Git working tree with a valid HEAD commit. If either is missing, continue the proposal and report why the branch could not be created. Initializing the repository or creating its first commit requires a separate request.
2. Validate the name with `git check-ref-format --branch <name>`. Check for the exact local ref with `git show-ref --verify --quiet refs/heads/<name>`. If it exists, reuse it as-is.
3. If the branch is absent, run `git branch -- <name> HEAD` and verify the exact local ref exists. Leave the current checkout and working tree in place. If creation fails, report the Git error and continue the proposal. This workflow concerns only local branch creation.
