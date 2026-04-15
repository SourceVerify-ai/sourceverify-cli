# sourceverify

CLI for verifying scholarly references via the [SourceVerify](https://sourceverify.ai) API.

## Install

```bash
npm install -g sourceverify
export SOURCEVERIFY_API_KEY="sk_..."
```

Get an API key at [sourceverify.ai/account/developer](https://sourceverify.ai/account/developer).

## Usage

```bash
# Verify a reference (submits + waits for results)
sourceverify verify "Kuhn, T. S. (1962). The Structure of Scientific Revolutions."

# Verify references from a file (one per line)
sourceverify verify refs.txt

# Submit without waiting (fire-and-forget)
sourceverify submit "ref1" "ref2"

# Check results by job ID
sourceverify results <jobId> [<jobId> ...]

# Check token balance
sourceverify balance

# View verification history
sourceverify history [--limit N] [--offset N] [-v]

# Cancel pending jobs (refunds tokens)
sourceverify cancel <jobId> [<jobId> ...]
```

Up to 20 references per request. The `verify` command polls automatically until all results are ready (default 5 min timeout).

## Documentation

Full docs at [sourceverify.ai/developers/docs/cli](https://sourceverify.ai/developers/docs/cli).
