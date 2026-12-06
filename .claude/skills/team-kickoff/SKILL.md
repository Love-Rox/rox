---
name: team-kickoff
description: Break a goal into tasks and start an agent team (implementers + a reviewer) wired to the shared taskboard.
disable-model-invocation: true
---
Goal from the user: $ARGUMENTS

You are the team lead. Do this in order:

1. Pick a topic for this workstream: the issue number if one was given (`#123`), otherwise a short provisional slug from the goal (`sort-ui`). Don't stop to ask for an issue; it can be renamed later with `board_rename_topic`. If the goal starts with an investigation, make that the first task and add implementation tasks once it reports.
2. Read the repository layout and CLAUDE.md enough to plan. Do not implement anything yourself.
3. Check `board_list_tasks` and `board_read_messages` (as "lead") so you don't duplicate work humans or other sessions already filed.
4. Split the goal into small, independent tasks (aim for 5–6 per implementer, each one PR-sized, touching separate files where possible).
   **Spawn the team (step 5) first, then** create them with TaskCreate, with dependencies where order matters. **Start each subject with the topic in brackets** (e.g. `[#123] Add sort to list API` or `[sort-ui] Add sort select`): the board shows it as the task's topic, so several workstreams on one board stay apart. Tell members to pass the same `topic` to `board_create_task`. Only tasks created once the team exists are mirrored to the board (ordinary sessions' TODO lists are kept off it).
5. Spawn an agent team: 3 teammates named `dot-1`, `dot-2`, `dot-3` using the `implementer` agent type, and 1 named `review` using the `reviewer` agent type,
   unless the user asked for a different size. Give each one the goal and point them at the task list.
6. Post a short kickoff note to the board with `board_post_message` (as "lead"): the goal, the team, and how humans can steer (post on the board).
7. While the team works: wait for teammates rather than implementing yourself, answer their questions, and relay anything that needs a human with `board_ask_human`.
8. When every task is done and the reviewer has gone through the PRs, post a summary on the board (PRs opened, what's left) and tell the user.
