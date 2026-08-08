import * as fs from 'fs';
import * as path from 'path';

/**
 * Detects the project type and returns a suitable default Docker image name.
 *
 * @param workspacePath The root path of the project workspace.
 * @returns The name of the Docker image to use.
 */
export function detectProjectImage(workspacePath: string): string {
  // Check for Node/TypeScript package.json
  if (fs.existsSync(path.join(workspacePath, 'package.json'))) {
    // If it's the omniloop repository itself, let's still support node
    return 'node:20-alpine';
  }

  // Check for Python requirements.txt or pyproject.toml
  if (
    fs.existsSync(path.join(workspacePath, 'requirements.txt')) ||
    fs.existsSync(path.join(workspacePath, 'pyproject.toml')) ||
    fs.existsSync(path.join(workspacePath, 'setup.py'))
  ) {
    return 'python:3.11-alpine';
  }

  // Check for Go go.mod
  if (fs.existsSync(path.join(workspacePath, 'go.mod'))) {
    return 'golang:1.21-alpine';
  }

  // Check for Rust Cargo.toml
  if (fs.existsSync(path.join(workspacePath, 'Cargo.toml'))) {
    return 'rust:1.75-alpine';
  }

  // Check for Java Maven/Gradle
  if (
    fs.existsSync(path.join(workspacePath, 'pom.xml')) ||
    fs.existsSync(path.join(workspacePath, 'build.gradle'))
  ) {
    return 'eclipse-temurin:17-jdk-alpine';
  }

  // Fallback default image containing basic tools
  return 'alpine:latest';
}
