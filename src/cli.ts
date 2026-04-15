#!/usr/bin/env node
import { SourceVerifyClient } from "./client.js";
import { formatJobResults } from "./format.js";
import { SourceVerifyError, type JobResult } from "./types.js";

const TERMINAL_STATES = new Set(["completed", "failed", "not-found", "unauthorized"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getClient(): SourceVerifyClient {
  const apiKey = process.env.SOURCEVERIFY_API_KEY;
  if (!apiKey) {
    console.error(
      "Error: SOURCEVERIFY_API_KEY environment variable is required.\n" +
        "Get your API key at https://sourceverify.ai/account/developer"
    );
    process.exit(1);
  }
  return new SourceVerifyClient(apiKey, process.env.SOURCEVERIFY_BASE_URL);
}

function printUsage(): void {
  console.log(`sourceverify - Verify scholarly references via SourceVerify API

Usage:
  sourceverify verify [--timeout N] <ref> [<ref> ...]  Submit and wait for results (default 300s)
  sourceverify submit <reference> [<reference> ...]    Submit without waiting (returns job IDs)
  sourceverify results <jobId> [<jobId> ...]           Check results for job IDs
  sourceverify balance                                 Check token balance
  sourceverify history [--limit N] [--offset N] [-v]  View verification history
  sourceverify cancel <jobId> [<jobId> ...]            Cancel pending jobs

Environment:
  SOURCEVERIFY_API_KEY     Required. Your API key (get one at sourceverify.ai/account/developer)
  SOURCEVERIFY_BASE_URL    Optional. Override API base URL.

Examples:
  sourceverify verify "Smith, J. (2020). Title of paper. Journal Name, 1(2), 3-4."
  sourceverify verify refs.txt                         Reads references from file (one per line)
  sourceverify submit "ref1" "ref2"                    Fire-and-forget, check later with results
  sourceverify balance`);
}

async function readRefsFromArgs(args: string[]): Promise<string[]> {
  const refs: string[] = [];
  const fs = await import("node:fs/promises");
  for (const arg of args) {
    if (arg.endsWith(".txt") || arg.endsWith(".csv")) {
      try {
        await fs.access(arg);
        const stat = await fs.stat(arg);
        if (stat.size > 1_000_000) {
          console.error(`Error: File too large (${(stat.size / 1_000_000).toFixed(1)}MB): ${arg}. Maximum 1MB.`);
          process.exit(1);
        }
        const content = await fs.readFile(arg, "utf-8");
        const lines = content.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
        refs.push(...lines);
      } catch (err) {
        if (err instanceof Error && "code" in err && (err as NodeJS.ErrnoException).code === "ENOENT") {
          console.error(`Error: File not found: ${arg}`);
          process.exit(1);
        }
        throw err;
      }
    } else {
      refs.push(arg);
    }
  }
  return refs;
}

function validateRefs(refs: string[]): void {
  for (let i = 0; i < refs.length; i++) {
    if (refs[i].length < 8) {
      console.error(`Error: Reference ${i + 1} too short (min 8 chars): "${refs[i]}"`);
      process.exit(1);
    }
    if (refs[i].length > 1200) {
      console.error(`Error: Reference ${i + 1} too long (max 1200 chars, got ${refs[i].length}).`);
      process.exit(1);
    }
  }
}

async function cmdVerify(args: string[]): Promise<void> {
  let timeoutSec = 300;
  const refArgs: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--timeout" && args[i + 1]) {
      timeoutSec = parseInt(args[++i], 10);
    } else {
      refArgs.push(args[i]);
    }
  }

  const refs = await readRefsFromArgs(refArgs);
  if (refs.length === 0) {
    console.error("Error: Provide at least one reference to verify.");
    process.exit(1);
  }
  if (refs.length > 20) {
    console.error(`Error: Maximum 20 references per request (got ${refs.length}).`);
    process.exit(1);
  }
  validateRefs(refs);

  const client = getClient();
  const response = await client.submitReferences(refs);
  const { jobIds, documentId } = response;

  console.log(`Submitted ${jobIds.length} reference(s). Document: ${documentId}`);
  console.log(`Tokens remaining: ${response.tokensAvailable}`);
  console.log("Waiting for results...\n");

  const deadline = Date.now() + timeoutSec * 1000;
  let lastResults: JobResult[] = [];

  while (Date.now() < deadline) {
    await sleep(3000);
    const res = await client.getResults(jobIds);
    lastResults = res.jobs;

    const done = lastResults.filter((j) => TERMINAL_STATES.has(j.state)).length;
    process.stdout.write(`\r  ${done}/${jobIds.length} complete`);

    if (lastResults.every((j) => TERMINAL_STATES.has(j.state))) {
      console.log("\n");
      console.log(formatJobResults(lastResults));
      return;
    }
  }

  const pending = lastResults.filter((j) => !TERMINAL_STATES.has(j.state)).length;
  console.log(`\n\nTimed out. ${pending} job(s) still pending.`);
  console.log(`Check later: sourceverify results ${jobIds.join(" ")}\n`);
  console.log(formatJobResults(lastResults));
}

async function cmdSubmit(args: string[]): Promise<void> {
  const refs = await readRefsFromArgs(args);
  if (refs.length === 0) {
    console.error("Error: Provide at least one reference to submit.");
    process.exit(1);
  }
  if (refs.length > 20) {
    console.error(`Error: Maximum 20 references per request (got ${refs.length}).`);
    process.exit(1);
  }
  validateRefs(refs);

  const client = getClient();
  const response = await client.submitReferences(refs);

  console.log(`Submitted ${response.jobIds.length} reference(s).`);
  console.log(`Document ID: ${response.documentId}`);
  console.log(`Job IDs: ${response.jobIds.join(" ")}`);
  console.log(`Tokens remaining: ${response.tokensAvailable}`);
}

async function cmdResults(args: string[]): Promise<void> {
  if (args.length === 0) {
    console.error("Error: Provide at least one job ID.");
    process.exit(1);
  }

  const client = getClient();
  const response = await client.getResults(args);
  console.log(formatJobResults(response.jobs));
}

async function cmdBalance(): Promise<void> {
  const client = getClient();
  const b = await client.getBalance();
  console.log(`Plan: ${b.plan ?? "none"}`);
  console.log(`Subscription tokens: ${b.subscriptionTokens}`);
  console.log(`Purchased tokens: ${b.purchasedTokens}`);
  console.log(`Pending: ${b.pendingTokens}`);
  console.log(`Total available: ${b.totalAvailable}`);
}

async function cmdHistory(args: string[]): Promise<void> {
  let limit: number | undefined;
  let offset: number | undefined;
  let verbose = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--limit" && args[i + 1]) {
      limit = parseInt(args[++i], 10);
    } else if (args[i] === "--offset" && args[i + 1]) {
      offset = parseInt(args[++i], 10);
    } else if (args[i] === "--verbose" || args[i] === "-v") {
      verbose = true;
    }
  }

  const client = getClient();
  const response = await client.getHistory({ limit, offset });

  for (const doc of response.documents) {
    console.log(`${doc.id} | ${doc.status} | ${doc.referenceCount} refs | ${doc.createdAt}`);
    for (const ref of doc.references) {
      const status = ref.status.padEnd(18);
      console.log(`  ${status} ${ref.rawText}`);
      if (verbose && ref.parsedData) {
        const parsed = ref.parsedData as Record<string, unknown>;
        for (const [key, val] of Object.entries(parsed)) {
          if (val != null && val !== "") {
            console.log(`    ${key}: ${typeof val === "object" ? JSON.stringify(val) : val}`);
          }
        }
      }
    }
    console.log();
  }

  const p = response.pagination;
  console.log(`Showing ${response.documents.length} of ${p.total} documents (offset ${p.offset}).`);
  if (p.hasMore) {
    console.log(`More available: sourceverify history --offset ${p.offset + p.limit}`);
  }
}

async function cmdCancel(args: string[]): Promise<void> {
  if (args.length === 0) {
    console.error("Error: Provide job IDs to cancel.");
    process.exit(1);
  }

  const client = getClient();
  const response = await client.cancelVerification({ jobIds: args });

  console.log(`Cancelled: ${response.cancelledJobs} job(s)`);
  console.log(`Refunded: ${response.refundedTokens} token(s)`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  try {
    switch (command) {
      case "verify":
        await cmdVerify(args);
        break;
      case "submit":
        await cmdSubmit(args);
        break;
      case "results":
        await cmdResults(args);
        break;
      case "balance":
        await cmdBalance();
        break;
      case "history":
        await cmdHistory(args);
        break;
      case "cancel":
        await cmdCancel(args);
        break;
      case "--help":
      case "-h":
      case undefined:
        printUsage();
        break;
      default:
        console.error(`Unknown command: ${command}`);
        printUsage();
        process.exit(1);
    }
  } catch (err) {
    if (err instanceof SourceVerifyError) {
      console.error(`Error (${err.statusCode}): ${err.message}`);
    } else if (err instanceof Error) {
      console.error(`Error: ${err.message}`);
    }
    process.exit(1);
  }
}

main();
