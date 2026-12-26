# Working rules for the agent

You are building **mex-caller**: a web app that watches two dice through a phone camera and shouts the score like a darts caller.

## Read first, every session

They are in `.plan/`, which is not in git, so only the owner's computer has them.

1. `.plan/PLAN.md`: what to build and what is done. Start with its **Status** block.
2. `.plan/TECHNICAL.md`: how to build it.
3. `.plan/RULES.md`: the game rules.

If they conflict: `RULES.md` wins on game rules, `PLAN.md` on scope, `TECHNICAL.md` on implementation. Report the conflict.

## Hard rules

1. **Never start model training.** Not a short run, a smoke test, a single epoch, a hyperparameter search or a retrain. Not locally, in CI or in the cloud. Prepare everything, then stop at the training gate. Only the owner starts training.
2. **Never bypass the confirmation prompt** in `training/train.py`, by piping input, faking a terminal, editing the check or calling the training library directly.
3. **Stop at every 🛑 gate** and wait for the owner. Do not begin work beyond it.
4. **Never tick a 👤 box yourself** unless the owner has said in chat that the step is done. Note the date and what they reported.
5. **No camera image goes through a server.** It may only go directly to a phone that the user paired, while that phone shows the camera. Never add a relay (`turn:`). No analytics, no remote logging, no third-party requests at runtime.
6. **No experimental browser flags.** The app must work in stock Firefox on Android, on the CPU.
7. **No secrets in the repo**, including dataset API keys.
8. Don't add features that are not in `PLAN.md`. Put ideas under its **Backlog** heading.

## Structure

| Folder              | What it holds                                                                                                                                         |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`          | The app                                                                                                                                               |
| `apps/server`       | Passes encrypted messages between phones at `/signal`. Stores nothing                                                                                 |
| `packages/protocol` | Every message between phones and server, as Zod schemas. Change messages only here, and raise `PROTOCOL_VERSION` when old and new can't work together |

## Tracking progress

- Work through one milestone at a time, in order.
- Tick a box (`[ ]` to `[x]`) only when it is done **and** verified, in the same commit as the work.
- Update the **Status** block whenever the milestone, state or next action changes.
- If a check can't be met, leave the box empty and write down why under **Decisions and notes**. Never weaken a target or a test to make it pass.

## Working loop

1. Take the next unticked task.
2. Write or update tests for logic code first. Pure logic (scoring, throw detection, game engine) needs full coverage of the rules.
3. Implement it.
4. Run `npm run check` (format, lint, types, unit tests, build). It must pass before every commit.
5. Tick the box and commit with a message starting with the task ID, for example `M1.3: add sound pack loader`.

Use one branch and one pull request per milestone. The owner merges it.

## At a gate, report this and stop

```
🛑 <gate ID>: <what I need from you>
Done: <one or two sentences>
Checks: <commands run and results>
Your steps: <numbered, copy-pasteable>
Tell me: <exactly what to report back>
```

## Decide yourself or ask?

- **Decide:** naming, file layout, small UI details, library choice within `TECHNICAL.md`. Record notable choices.
- **Ask:** new runtime dependencies over 100 kB, changes to a target, unclear game rules, anything that costs money, and any dataset whose licence isn't on the allowed list.

Library APIs change. Check the current official docs before using Ultralytics, LiteRT.js or ONNX Runtime Web, rather than relying on memory.
