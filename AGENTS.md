# Project instructions

Whenever you use the `openspec-propose` skill in this project, also read [openspec-change-branch](.agents/skills/openspec-change-branch/SKILL.md) at the start of the workflow. For a newly scaffolded change, follow it as soon as OpenSpec reports the resolved `changeRoot`, before writing planning artifacts. Include the branch outcome in the final summary.

## Code review

The issue tracker is local OpenSpec. See [the tracker instructions](docs/agents/issue-tracker.md).

For an OpenSpec change with implementation differences, run relevant tests after apply, then load [code-review](.agents/skills/code-review/SKILL.md) before reporting delivery as complete or archiving. Pass the change's verified base commit or merge-base, include untracked implementation files, and provide the relevant concrete delta spec paths. Record the base, spec paths, test results, and Standards and Spec findings. Resolve blocking findings and rerun the affected checks and review. If the skill, diff, spec, or reviewers are unavailable, report the review as incomplete and state the blocker.
