import * as fs from 'fs';
import * as path from 'path';

/**
 * Detects the project type and returns a suitable default Docker image name.
 *
 * @param workspacePath The root path of the project workspace.
 * @returns The name of the Docker image to use.
 */
export function detectProjectImage(workspacePath: string, planContent?: string): string {
  // 1. First attempt: Check files in the workspace (standard detection)
  if (fs.existsSync(path.join(workspacePath, 'package.json'))) {
    return 'node:20-alpine';
  }

  if (
    fs.existsSync(path.join(workspacePath, 'requirements.txt')) ||
    fs.existsSync(path.join(workspacePath, 'pyproject.toml')) ||
    fs.existsSync(path.join(workspacePath, 'setup.py'))
  ) {
    return 'python:3.11-alpine';
  }

  if (fs.existsSync(path.join(workspacePath, 'go.mod'))) {
    return 'golang:1.21-alpine';
  }

  if (fs.existsSync(path.join(workspacePath, 'Cargo.toml'))) {
    return 'rust:1.75-alpine';
  }

  if (
    fs.existsSync(path.join(workspacePath, 'pom.xml')) ||
    fs.existsSync(path.join(workspacePath, 'build.gradle'))
  ) {
    return 'eclipse-temurin:17-jdk-alpine';
  }

  // 2. Second attempt: Inspect generated implementation plan content if available
  if (planContent) {
    const lowerPlan = planContent.toLowerCase();

    // Check for Node/JavaScript/TypeScript patterns
    if (
      lowerPlan.includes('package.json') ||
      lowerPlan.includes('npm ') ||
      lowerPlan.includes('npm install') ||
      lowerPlan.includes('yarn ') ||
      lowerPlan.includes('pnpm ') ||
      lowerPlan.includes('node.js') ||
      lowerPlan.includes('typescript')
    ) {
      return 'node:20-alpine';
    }

    // Check for Python patterns
    if (
      lowerPlan.includes('requirements.txt') ||
      lowerPlan.includes('pip install') ||
      lowerPlan.includes('pyproject.toml') ||
      lowerPlan.includes('python')
    ) {
      return 'python:3.11-alpine';
    }

    // Check for Go patterns
    if (
      lowerPlan.includes('go.mod') ||
      lowerPlan.includes('go build') ||
      lowerPlan.includes('go run') ||
      lowerPlan.includes('golang')
    ) {
      return 'golang:1.21-alpine';
    }

    // Check for Rust patterns
    if (
      lowerPlan.includes('cargo.toml') ||
      lowerPlan.includes('cargo build') ||
      lowerPlan.includes('rust')
    ) {
      return 'rust:1.75-alpine';
    }

    // Check for Java patterns
    if (
      lowerPlan.includes('pom.xml') ||
      lowerPlan.includes('build.gradle') ||
      lowerPlan.includes('maven') ||
      lowerPlan.includes('gradle') ||
      lowerPlan.includes('javac')
    ) {
      return 'eclipse-temurin:17-jdk-alpine';
    }
  }

  // Fallback default image containing basic tools
  return 'alpine:latest';
}
