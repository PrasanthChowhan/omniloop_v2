# ADR 0005: Local Telemetry Setup and Crash Fix

## Context

Our application uses a helper program (extension) called `pi-langfuse` to send log logs and traces to your Langfuse dashboard.

However, we ran into two main problems:
1. **App Crashes:** If the local Langfuse server had database issues or was offline, the extension crashed our entire application.
2. **Global Dependency:** The app looked for this extension in your computer's global folder (`~/.pi/agent`). This meant the app was not self-contained and would fail to run on other computers.

We needed a way to fix these crashes and make the app self-contained, without our changes being erased when we install new updates.

## Options Considered

### Option A: Edit the code inside `node_modules` directly
* **Pros:** Quick to do.
* **Cons:** The next time you run `npm install`, npm will overwrite the code with a clean version from the web, and the crashes will come back.

### Option B: Use the agent's standard local folder
* **Pros:** Easy to set up.
* **Cons:** The app still scans your computer's global folder first. The broken global setup would still get loaded and cause crashes.

### Option C: Use a local folder and an automatic patching script (Chosen)
1. Tell the app to look for extensions in our local folder: `resources/pi-agent`.
2. Write a script (`scripts/copy-extension.js`) that runs automatically when you compile the app (`npm run build`). This script copies the extension files to our local folder and adds safety code to catch and ignore network/server errors.

* **Pros:** 
  * The app is now 100% self-contained and works on any computer.
  * Your app will never crash because of telemetry server issues.
  * The fix is permanent and cannot be erased by `npm install`.

## Decision

We chose **Option C**. We now store and patch the telemetry extension locally inside the project's `resources/pi-agent` folder during compilation.
