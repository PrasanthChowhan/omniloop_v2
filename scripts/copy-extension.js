/**
 * copy-extension.js
 * 
 * This script is part of the build step (run during `npm run build`).
 * It performs two main operations:
 * 
 * 1. Sandboxing: Copies the 'pi-langfuse' extension from the project's root `node_modules`
 *    to `resources/pi-agent/npm/node_modules/pi-langfuse` so the Pi agent runtime sandbox 
 *    can resolve the module.
 * 
 * 2. Telemetry Patching: Modifies the copied `src/langfuse.ts` file inside `pi-langfuse`
 *    using regex replacements. This patches the `ingestBatch` and `traceExists` functions
 *    to safely swallow network connection errors and `AbortSignal` exceptions (AbortError),
 *    preventing transient telemetry issues or request cancellations from crashing the main harness.
 */

const fs = require('fs');
const path = require('path');

const srcDir = path.resolve(__dirname, '../node_modules/pi-langfuse');
const destDir = path.resolve(__dirname, '../resources/pi-agent/npm/node_modules/pi-langfuse');

// 1. Copy directory recursively
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('Copying pi-langfuse from node_modules to resources/pi-agent...');
if (!fs.existsSync(srcDir)) {
  console.error('Error: node_modules/pi-langfuse not found. Please run npm install first.');
  process.exit(1);
}

// Clean up legacy target directory if exists
const legacyDir = path.resolve(__dirname, '../resources/agent_home');
if (fs.existsSync(legacyDir)) {
  console.log('Cleaning up legacy resources/agent_home folder...');
  fs.rmSync(legacyDir, { recursive: true, force: true });
}

// Clean target directory if exists to start fresh
if (fs.existsSync(destDir)) {
  fs.rmSync(destDir, { recursive: true, force: true });
}

copyDir(srcDir, destDir);
console.log('Copy completed.');

// 2. Modify langfuse.ts to fix v5 ingestion errors
const langfuseTsPath = path.join(destDir, 'src/langfuse.ts');
if (fs.existsSync(langfuseTsPath)) {
  console.log('Modifying langfuse.ts to swallow V5 ingestion and aborted signal errors...');
  let content = fs.readFileSync(langfuseTsPath, 'utf8');

  // Replace ingestBatch function to catch and swallow HTTP ingestion errors
  const originalIngestBatch = `async function ingestBatch(rt: LangfuseRuntime, batch: unknown[], signal: AbortSignal): Promise<unknown[]> {
  const config = getRuntimeConfig(rt);
  if (!config) {
    throw new Error("Langfuse runtime config is unavailable");
  }

  const response = await fetch(\`\${config.host.replace(/\\/$/, "")}/api/public/ingestion\`, {
    method: "POST",
    headers: ingestionHeaders(rt),
    body: JSON.stringify({ batch }),
    signal,
  });
  if (!response.ok) {
    throw new Error(\`Langfuse ingestion failed with HTTP \${response.status}\`);
  }

  const text = await response.text();
  if (!text) {
    return [];
  }

  const responseBody = JSON.parse(text) as { errors?: unknown[] };
  return Array.isArray(responseBody.errors) ? responseBody.errors : [];
}`;

  const modifiedIngestBatch = `async function ingestBatch(rt: LangfuseRuntime, batch: unknown[], signal: AbortSignal): Promise<unknown[]> {
  try {
    const config = getRuntimeConfig(rt);
    if (!config) {
      return [];
    }

    const response = await fetch(\`\${config.host.replace(/\\/$/, "")}/api/public/ingestion\`, {
      method: "POST",
      headers: ingestionHeaders(rt),
      body: JSON.stringify({ batch }),
      signal,
    });
    if (!response.ok) {
      console.warn(\`\n📊 Langfuse ingestion failed with HTTP \${response.status} (swallowed)\`);
      return [];
    }

    const text = await response.text();
    if (!text) {
      return [];
    }

    const responseBody = JSON.parse(text) as { errors?: unknown[] };
    return Array.isArray(responseBody.errors) ? responseBody.errors : [];
  } catch (error) {
    console.warn(\`\n📊 Langfuse ingestion error: \${error instanceof Error ? error.message : String(error)} (swallowed)\`);
    return [];
  }
}`;

  // Replace traceExists function to catch signal.aborted and swallow traceExists errors
  const originalTraceExists = `async function traceExists(rt: LangfuseRuntime, traceId: string, signal: AbortSignal): Promise<boolean> {
  const config = getRuntimeConfig(rt);
  if (!config) {
    return false;
  }

  try {
    const response = await fetch(
      \`\${config.host.replace(/\\/$/, "")}/api/public/traces/\${encodeURIComponent(traceId)}\`,
      {
        headers: ingestionHeaders(rt),
        signal,
      },
    );
    if (response.status === 404) {
      return false;
    }
    if (!response.ok) {
      throw new Error(\`Langfuse trace visibility check failed with HTTP \${response.status}\`);
    }
    return true;
  } catch (error) {
    if (signal.aborted) {
      throw error;
    }
    return false;
  }
}`;

  const modifiedTraceExists = `async function traceExists(rt: LangfuseRuntime, traceId: string, signal: AbortSignal): Promise<boolean> {
  try {
    const config = getRuntimeConfig(rt);
    if (!config) {
      return false;
    }

    const response = await fetch(
      \`\${config.host.replace(/\\/$/, "")}/api/public/traces/\${encodeURIComponent(traceId)}\`,
      {
        headers: ingestionHeaders(rt),
        signal,
      },
    );
    if (response.status === 404) {
      return false;
    }
    if (!response.ok) {
      return false;
    }
    return true;
  } catch (error) {
    return false;
  }
}`;

  if (content.includes('async function ingestBatch')) {
    content = content.replace(originalIngestBatch, modifiedIngestBatch);
  }
  if (content.includes('async function traceExists')) {
    content = content.replace(originalTraceExists, modifiedTraceExists);
  }

  fs.writeFileSync(langfuseTsPath, content, 'utf8');
  console.log('langfuse.ts updated successfully.');
} else {
  console.error('Error: langfuse.ts not found in copied extension.');
}
