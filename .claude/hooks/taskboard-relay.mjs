#!/usr/bin/env node
// Relays a Claude Code hook event to the taskboard server and applies its decision.
// The board decides; this script only forwards. If the board is down, it never blocks Claude.
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const base = (process.env.TASKBOARD_URL || 'http://127.0.0.1:4747').replace(/\/$/, '');
const token = process.env.TASKBOARD_TOKEN;

// Which project this repository belongs to: .claude/taskboard.json → { "project": "<slug>" }.
// In a git worktree the file may only exist in the main checkout, so look there too.
function projectSlug() {
  if (process.env.TASKBOARD_PROJECT) return process.env.TASKBOARD_PROJECT;
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const candidates = [dir];
  try {
    const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    candidates.push(dirname(resolve(dir, common))); // <main checkout>/.git → <main checkout>
  } catch {}
  for (const d of candidates) {
    try { return JSON.parse(readFileSync(join(d, '.claude', 'taskboard.json'), 'utf8')).project; } catch {}
  }
  return undefined; // the server falls back to the folder name
}

/** Hook events whose answer may come from a human on the board, so the request can take minutes. */
const HELD = new Set(['PreToolUse', 'PermissionRequest']);

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  const event = JSON.parse(input);
  const project = projectSlug();
  if (project) event.taskboard_project = project;
  if (process.env.TASKBOARD_RUN) event.taskboard_run = true;
  // The board only tracks who is doing what: never send it tool output, prompts or replies.
  delete event.tool_response; delete event.prompt; delete event.last_assistant_message;
  if (!HELD.has(event.hook_event_name)) delete event.tool_input;
  const res = await fetch(`${base}/api/hooks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(event),
    // a question or permission prompt waits on the board for a human (the board gives up first, after ASK_WAIT_MINUTES);
    // everything else must never hold Claude up
    signal: AbortSignal.timeout(HELD.has(event.hook_event_name) ? 30 * 60_000 : 5000),
  });
  if (res.ok) {
    const out = await res.json();
    // TeammateIdle: keep the teammate working with this instruction.
    if (out.block) process.stdout.write(JSON.stringify({ decision: 'block', reason: out.block }));
    // PreToolUse (AskUserQuestion) / PermissionRequest: the human's answer from the board.
    else if (out.output) process.stdout.write(JSON.stringify(out.output));
  }
} catch {
  // board unreachable or bad input → do nothing
}
process.exit(0);
