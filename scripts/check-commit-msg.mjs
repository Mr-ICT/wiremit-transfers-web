#!/usr/bin/env node
// Reject commit messages (or PR titles) that carry tool attribution.
//
// Usage:
//   node scripts/check-commit-msg.mjs <file>        commit-msg hook: path to the message file
//   node scripts/check-commit-msg.mjs --text "..."  check a string, e.g. a PR title in CI
//
// Exits 1 and names the offending pattern if any is found, otherwise exits 0.

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const FORBIDDEN = [/co-authored-by/i, /generated with/i, /claude/i, /anthropic/i];

/** Return the forbidden patterns found in the message, ignoring git comment lines. */
export function findViolations(message) {
  const text = message
    .split(/\r?\n/)
    .filter((line) => !line.startsWith("#"))
    .join("\n");
  return FORBIDDEN.filter((pattern) => pattern.test(text)).map((pattern) => pattern.source);
}

export function main(argv) {
  let message;
  if (argv.length === 2 && argv[0] === "--text") {
    message = argv[1];
  } else if (argv.length === 1) {
    message = readFileSync(argv[0], "utf8");
  } else {
    process.stderr.write("usage: check-commit-msg.mjs <file> | --text <message>\n");
    return 2;
  }

  const violations = findViolations(message);
  if (violations.length > 0) {
    process.stderr.write(`attribution check failed: found ${violations.join(", ")}\n`);
    return 1;
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exit(main(process.argv.slice(2)));
}
