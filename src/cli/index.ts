#!/usr/bin/env node

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { PlannerService } from '../modules/planner/planner.service';
import { CritiqueService } from '../modules/critique/critique.service';
import { ExtractorService } from '../modules/planner/extractor.service';
import { DeveloperService } from '../modules/developer/developer.service';
import { LangfuseIntegration } from '../infrastructure/langfuse.integration';
import { AgentLogger } from '../utils/logger.util';
import { detectProjectImage } from '../utils/project.util';
import { loadPrompt } from '../utils/prompt.util';

// Load environment variables from .env file
dotenv.config();

function printHelp(): void {
  console.log(`
Omniloop: Autonomous Software Engineering Agent Harness CLI

Usage:
  npx ts-node src/cli/index.ts "<task_description>" [options]
  npx ts-node src/cli/index.ts --loop [options]
  npx ts-node src/cli/index.ts --resume [options]
  npx ts-node src/cli/index.ts --plan-file <path> [options]

Options:
  --plan                     Run only the Planner & Critique loop to generate plan.md without execution.
  --image <name>             Specify the Docker sandbox image to use (overrides auto-detection).
  --use-workspace-resources  Enable loading workspace context files (e.g. AGENTS.md), skills, and prompt templates (default: off).
  --tasks <path>             Bypass planning. Run the execution loop directly using the specified task list JSON (defaults to .omniloop/session.json if flag is present without path).
  --loop, --resume           Shortcut to bypass planning and run the execution loop directly using the default task list (.omniloop/session.json).
  --plan-file <path>         Bypass planning. Extract tasks from the specified plan markdown file and run the execution loop.
  --stream                   Enable token streaming output to print the agent's response in real-time.
  --no-edit                  Disable the 'edit' tool. Recommended for local/small models that struggle with exact-match file patching.
  --trace                    Enable Langfuse telemetry tracing (requires credentials in the environment).
  --help, -h                 Show this help message.
`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }

  const isPlanOnly = args.includes('--plan');
  const useWorkspaceResources = args.includes('--use-workspace-resources');
  const isStreaming = args.includes('--stream');
  const noEdit = args.includes('--no-edit');
  const hasTrace = args.includes('--trace');

  // Parse Docker image option
  let customDockerImage: string | undefined;
  const imageIndex = args.indexOf('--image');
  if (imageIndex !== -1 && imageIndex + 1 < args.length) {
    customDockerImage = args[imageIndex + 1];
  }

  // Parse Tasks option
  let sessionPath: string | undefined;
  const tasksIndex = args.indexOf('--tasks');
  const isResume = args.includes('--resume') || args.includes('--loop');
  if (tasksIndex !== -1 && tasksIndex + 1 < args.length && !args[tasksIndex + 1].startsWith('--')) {
    sessionPath = args[tasksIndex + 1];
  } else if (isResume || tasksIndex !== -1) {
    sessionPath = path.join(process.cwd(), '.omniloop', 'session.json');
  }

  // Parse Plan-file option
  let planFilePath: string | undefined;
  const planFileIndex = args.indexOf('--plan-file');
  if (planFileIndex !== -1 && planFileIndex + 1 < args.length && !args[planFileIndex + 1].startsWith('--')) {
    planFilePath = args[planFileIndex + 1];
  }

  // Filter out flags and arguments associated with flags to get the task description
  const taskArgs = args.filter((arg, idx) => {
    if (arg.startsWith('--')) return false;
    if (idx > 0 && args[idx - 1] === '--image') return false;
    if (idx > 0 && args[idx - 1] === '--tasks') return false;
    if (idx > 0 && args[idx - 1] === '--plan-file') return false;
    return true;
  });
  let taskDescription = taskArgs[0];

  if (!taskDescription && !sessionPath && !planFilePath) {
    console.error('Error: Task description, --tasks, or --plan-file is required.');
    printHelp();
    process.exit(1);
  }

  let workspacePath = process.cwd();
  if (fs.existsSync(path.join(workspacePath, 'test'))) {
    workspacePath = path.join(workspacePath, 'test');
  }

  const hasLangfuse = hasTrace && !!(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
  const telemetry = hasLangfuse ? new LangfuseIntegration() : null;
  const logger = new AgentLogger(workspacePath, hasTrace);
  logger.clear();

  if (hasLangfuse && telemetry) {
    console.log('Pre-fetching prompts from Langfuse...');
    await telemetry.preFetchPrompts(workspacePath);
  }

  const bindTelemetry = (session: any, mode: string, parentSessionId?: string) => {
    if (hasLangfuse && telemetry) {
      let systemPrompt: string | undefined;
      try {
        const normalizedMode = mode.toLowerCase();
        if (normalizedMode === 'planner') {
          systemPrompt = telemetry.getPromptText('planner-system') || loadPrompt(workspacePath, 'planner.system.md');
        } else if (normalizedMode.startsWith('critique')) {
          systemPrompt = telemetry.getPromptText('critique-system') || loadPrompt(workspacePath, 'critique.system.md');
        } else if (normalizedMode.startsWith('developer')) {
          systemPrompt = telemetry.getPromptText('developer-system') || loadPrompt(workspacePath, 'developer.system.md');
        } else if (normalizedMode === 'extractor') {
          systemPrompt = telemetry.getPromptText('extractor-system') || loadPrompt(workspacePath, 'extractor.system.md');
        }
      } catch (err) {
        // Fallback if loadPrompt fails
      }
      telemetry.bindSession(session, mode, parentSessionId, systemPrompt);
    }
  };

  const cleanExit = async (code: number) => {
    if (hasLangfuse && telemetry) {
      console.log('Flushing and shutting down telemetry...');
      await telemetry.flush();
      await telemetry.shutdown();
    }
    process.exit(code);
  };


  console.log(`Workspace directory: ${workspacePath}`);

  try {
    const omniloopDir = path.join(workspacePath, '.omniloop');
    if (!fs.existsSync(omniloopDir)) {
      fs.mkdirSync(omniloopDir, { recursive: true });
    }
    const sessionJsonPath = sessionPath || path.join(omniloopDir, 'session.json');

    let sessionState: any;
    let planContent = '';

    if (sessionPath) {
      console.log(`Loading existing session from: ${sessionPath}`);
      if (!fs.existsSync(sessionPath)) {
        throw new Error(`Specified session file does not exist: ${sessionPath}`);
      }
      sessionState = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
      taskDescription = sessionState.task || taskDescription || 'Resumed session';

      const resolvedPlanPath = sessionState.planPath
        ? (path.isAbsolute(sessionState.planPath) ? sessionState.planPath : path.join(workspacePath, sessionState.planPath))
        : path.join(workspacePath, 'plan.md');
      if (fs.existsSync(resolvedPlanPath)) {
        planContent = fs.readFileSync(resolvedPlanPath, 'utf8');
      }
    } else {
      // ==========================================
      // PHASE 1: Planner & Critique Loop
      // ==========================================

      if (planFilePath) {
        console.log(`Loading plan from file: ${planFilePath}`);
        if (!fs.existsSync(planFilePath)) {
          throw new Error(`Plan file does not exist: ${planFilePath}`);
        }
        planContent = fs.readFileSync(planFilePath, 'utf8');
        taskDescription = taskDescription || `Execution from ${path.basename(planFilePath)}`;
      } else {
        console.log('\n--- Phase 1: Planning & Critique ---');
        const planner = new PlannerService(workspacePath, useWorkspaceResources, isStreaming, telemetry, logger);
        const critique = new CritiqueService(workspacePath, useWorkspaceResources, isStreaming, telemetry, logger);

        let loopCount = 0;
        const maxLoops = Number(process.env.MAX_CRITIQUE_LOOPS) || 5;
        let isApproved = false;

        console.log('Generating initial plan draft...');
        planContent = await planner.generatePlan(taskDescription, (s) => bindTelemetry(s, 'planner'));

        while (!isApproved && loopCount < maxLoops) {
          loopCount++;
          console.log(`\nRunning Critique Pass #${loopCount}...`);

          const critiqueResult = await critique.evaluatePlan(planContent, (s) =>
            bindTelemetry(s, `critique #${loopCount}`)
          );

          if (critiqueResult.approved) {
            console.log('Critique approved the plan!');
            isApproved = true;
          } else {
            console.log('Critique rejected the plan with feedback:');
            console.log(critiqueResult.feedback);
            console.log('\nRevising plan based on feedback...');
            planContent = await planner.revisePlan(critiqueResult.feedback);
          }
        }

        if (!isApproved) {
          console.warn(
            `\nWarning: Reached maximum critique loop limit of ${maxLoops}. Proceeding with current plan draft.`
          );
        }

        console.log(`\nFinal implementation plan written to: ${path.join(workspacePath, 'plan.md')}`);
      }

      console.log('Extracting structured task list from plan...');
      const extractor = new ExtractorService(workspacePath, useWorkspaceResources, telemetry);
      const tasks = await extractor.extractTasks(planContent, (s) => bindTelemetry(s, 'extractor'));

      sessionState = {
        sessionId: `sess_${Date.now()}`,
        task: taskDescription,
        steps: tasks,
        planPath: planFilePath || 'plan.md',
        status: 'executing',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      fs.writeFileSync(sessionJsonPath, JSON.stringify(sessionState, null, 2), 'utf8');
      console.log(`Structured session state written to: ${sessionJsonPath}`);

      if (isPlanOnly) {
        console.log('Plan-only mode complete. Exiting.');
        await cleanExit(0);
      }
    }

    // ==========================================
    // PHASE 2: Developer (Ralph Loop) Sandbox Execution
    // ==========================================
    console.log('\n--- Phase 2: Developer Execution Sandbox ---');

    // Resolve Docker image (CLI argument > Environment Variable > Auto-detection)
    const resolvedDockerImage =
      customDockerImage || process.env.DOCKER_IMAGE || detectProjectImage(workspacePath, planContent);
    console.log(`Using Docker sandbox image: ${resolvedDockerImage}`);

    const developer = new DeveloperService(
      workspacePath,
      resolvedDockerImage,
      useWorkspaceResources,
      sessionJsonPath,
      telemetry,
      logger
    );

    if (hasLangfuse) {
      console.log('Langfuse integration configured. Telemetry enabled.');
    } else {
      console.log('Langfuse credentials not set. Telemetry tracing disabled.');
    }

    await developer.executePlan(
      taskDescription,
      (s, name) => bindTelemetry(s, name, sessionState.sessionId),
      isStreaming,
      noEdit
    );

    console.log('Omniloop run completed successfully.');
    await cleanExit(0);
  } catch (error: any) {
    console.error(`\nError: ${error.message}`);
    await cleanExit(1);
  }
}

// Execute CLI
main().catch((error) => {
  console.error('Fatal CLI Error:', error);
  process.exit(1);
});
