# ADR 0002: Project-Language Auto-Detection

## Context

The `omniloop` harness should be project-agnostic. However, different projects (Node.js, Python, Go, Rust, Java) require different sandbox environments with their respective runtime compilers and package managers installed.

## Options Considered

### Option A: Hardcoded Node.js Image

Always use a `node` Docker image.

- **Pros**: Simple, consistent.
- **Cons**: Cannot compile Go, Rust, or Python projects.

### Option B: Monolithic Multi-Language Image

Build a single, large Docker image containing compilers for all target languages.

- **Pros**: Single image handles everything.
- **Cons**: Extremely large download size, maintenance bloat.

### Option C: Signature-Based Auto-Detection with Overrides (Chosen)

Automatically inspect the workspace files at launch to detect key signatures:

- `package.json` -> `node:20-alpine`
- `requirements.txt` / `pyproject.toml` -> `python:3.11-alpine`
- `go.mod` -> `golang:1.21-alpine`
- `Cargo.toml` -> `rust:1.75-alpine`
- Fallback: `alpine:latest`

Allow overrides via CLI flag `--image` or env var `DOCKER_IMAGE`.

- **Pros**: Lightweight sandbox start, supports all languages, fully configurable by the user.
- **Cons**: Relies on file signatures.

## Decision

We adopted **Option C**. This makes `omniloop` highly scalable, lightweight, and language-agnostic.
