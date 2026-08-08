#!/usr/bin/env node

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { PlannerService } from '../modules/planner/planner.service';
import { CritiqueService } from '../modules/critique/critique.service';
import { ExtractorService } from '../modules/planner/extractor.service';
import { DeveloperService } from '../modules/developer/developer.service';
import { LangfuseIntegration } from '../infrastructure/langfuse.integration';
import { detectProjectImage } from '../utils/project.util';

// Load environment variables from .env file
dotenv.config();

function printHelp(): void {
  console.log(`
Omniloop: Autonomous Software Engineering Agent Harness CLI

Usage:
  npx ts-node src/cli/index.ts "<task_description>" [options]

Options:
  --plan                     Run only the Planner & Critique loop to generate plan.md without execution.
  --image <name>             Specify the Docker sandbox image to use (overrides auto-detection).
  --use-workspace-resources  Enable loading workspace context files (e.g. AGENTS.md), skills, and prompt templates (default: off).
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

  // Parse Docker image option
  let customDockerImage: string | undefined;
  const imageIndex = args.indexOf('--image');
  if (imageIndex !== -1 && imageIndex + 1 < args.length) {
    customDockerImage = args[imageIndex + 1];
  }

  // Filter out flags and arguments associated with flags to get the task description
  const taskArgs = args.filter((arg, idx) => {
    if (arg.startsWith('--')) return false;
    if (idx > 0 && args[idx - 1] === '--image') return false;
    return true;
  });
  const taskDescription = taskArgs[0];

  if (!taskDescription) {
    console.error('Error: Task description is required.');
    printHelp();
    process.exit(1);
  }

  const telemetry = new LangfuseIntegration();
  const hasLangfuse = !!(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);

  const bindTelemetry = (session: any, mode: string) => {
    if (hasLangfuse) {
      telemetry.bindSession(session, `${mode}: ${taskDescription}`);
    }
  };

  const cleanExit = async (code: number) => {
    if (hasLangfuse) {
      console.log('Flushing and shutting down telemetry...');
      await telemetry.flush();
      await telemetry.shutdown();
    }
    process.exit(code);
  };

  const workspacePath = process.cwd();
  console.log(`Starting Omniloop agent harness for task: "${taskDescription}"`);
  console.log(`Workspace directory: ${workspacePath}`);

  // ==========================================
  // PHASE 1: Planner & Critique Loop
  // ==========================================
  console.log('\n--- Phase 1: Planning & Critique ---');

  const planner = new PlannerService(workspacePath, useWorkspaceResources);
  const critique = new CritiqueService(workspacePath, useWorkspaceResources);

  let planContent = '';
  let loopCount = 0;
  const maxLoops = Number(process.env.MAX_CRITIQUE_LOOPS) || 5;
  let isApproved = false;

  try {
    console.log('Generating initial plan draft...');
    planContent = await planner.generatePlan(taskDescription, (s) => bindTelemetry(s, 'Planner'));

    while (!isApproved && loopCount < maxLoops) {
      loopCount++;
      console.log(`\nRunning Critique Pass #${loopCount}...`);

      const critiqueResult = await critique.evaluatePlan(planContent, (s) =>
        bindTelemetry(s, `Critique Pass #${loopCount}`)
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

    console.log('Extracting structured task list from plan...');
    const extractor = new ExtractorService(workspacePath, useWorkspaceResources);
    const tasks = await extractor.extractTasks(planContent, (s) => bindTelemetry(s, 'Extractor'));

    const omniloopDir = path.join(workspacePath, '.omniloop');
    if (!fs.existsSync(omniloopDir)) {
      fs.mkdirSync(omniloopDir, { recursive: true });
    }

    const sessionState = {
      sessionId: `sess_${Date.now()}`,
      task: taskDescription,
      steps: tasks,
      planPath: 'plan.md',
      status: 'executing',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const sessionPath = path.join(omniloopDir, 'session.json');
    fs.writeFileSync(sessionPath, JSON.stringify(sessionState, null, 2), 'utf8');
    console.log(`Structured session state written to: ${sessionPath}`);

    if (isPlanOnly) {
      console.log('Plan-only mode complete. Exiting.');
      await cleanExit(0);
    }
  } catch (error: any) {
    console.error(`\nError in Planning phase: ${error.message}`);
    await cleanExit(1);
  }

  // ==========================================
  // PHASE 2: Developer (Ralph Loop) Sandbox Execution
  // ==========================================
  console.log('\n--- Phase 2: Developer Execution Sandbox ---');

  // Resolve Docker image (CLI argument > Environment Variable > Auto-detection)
  const resolvedDockerImage =
    customDockerImage || process.env.DOCKER_IMAGE || detectProjectImage(workspacePath);
  console.log(`Using Docker sandbox image: ${resolvedDockerImage}`);

  const developer = new DeveloperService(workspacePath, resolvedDockerImage, useWorkspaceResources);

  try {
    if (hasLangfuse) {
      console.log('Langfuse integration configured. Telemetry enabled.');
    } else {
      console.log('Langfuse credentials not set. Telemetry tracing disabled.');
    }

    await developer.executePlan(taskDescription, (s) => bindTelemetry(s, 'Developer'));

    console.log('Omniloop run completed successfully.');
    await cleanExit(0);
  } catch (error: any) {
    console.error(`\nError in Developer execution phase: ${error.message}`);
    await cleanExit(1);
  }
}

// Execute CLI
main().catch((error) => {
  console.error('Fatal CLI Error:', error);
  process.exit(1);
});
