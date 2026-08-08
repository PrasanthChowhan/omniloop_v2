import { execSync } from 'child_process';
import * as path from 'path';

export class DockerService {
  private containerName: string;
  private image: string;
  private isRunning: boolean = false;
  private workspacePath: string;

  constructor(options: { containerName?: string; image?: string; workspacePath?: string } = {}) {
    this.containerName = options.containerName || `omniloop-sandbox-${Date.now()}`;
    this.image = options.image || 'node:20-alpine';
    this.workspacePath = options.workspacePath || process.cwd();
  }

  /**
   * Verify if Docker CLI is installed and the daemon is running.
   */
  public verifyDocker(): boolean {
    try {
      execSync('docker info', { stdio: 'ignore' });
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Start the container sandboxed environment.
   */
  public async start(): Promise<void> {
    if (!this.verifyDocker()) {
      throw new Error(
        'Docker is not installed or the Docker daemon is not running. Please start Docker and try again.'
      );
    }

    try {
      // Clean up any existing container with the same name just in case
      try {
        execSync(`docker rm -f ${this.containerName}`, { stdio: 'ignore' });
      } catch (e) {
        // Ignore errors if the container doesn't exist
      }

      // Convert workspace path to absolute path
      const absoluteWorkspacePath = path.resolve(this.workspacePath);

      // Run detached container keeping it alive with tail
      const runCommand = `docker run -d --name ${this.containerName} -v "${absoluteWorkspacePath}:/workspace" -w /workspace ${this.image} tail -f /dev/null`;
      execSync(runCommand, { stdio: 'pipe' });
      this.isRunning = true;
    } catch (error: any) {
      throw new Error(`Failed to start Docker sandbox container: ${error.message}`);
    }
  }

  /**
   * Run a command inside the container sandbox.
   */
  public execute(command: string): { stdout: string; stderr: string; code: number } {
    if (!this.isRunning) {
      throw new Error('Sandbox container is not running. Call start() first.');
    }

    try {
      // Escape double quotes in command for sh -c
      const escapedCommand = command.replace(/"/g, '\\"');
      const execCommand = `docker exec ${this.containerName} sh -c "${escapedCommand}"`;

      const stdout = execSync(execCommand, { encoding: 'utf8', stdio: 'pipe' });
      return { stdout, stderr: '', code: 0 };
    } catch (error: any) {
      return {
        stdout: error.stdout || '',
        stderr: error.stderr || error.message || 'Unknown execution error',
        code: error.status !== undefined ? error.status : 1,
      };
    }
  }

  /**
   * Stop and remove the sandbox container.
   */
  public async stop(): Promise<void> {
    if (!this.isRunning) return;

    try {
      execSync(`docker stop ${this.containerName}`, { stdio: 'ignore' });
      execSync(`docker rm ${this.containerName}`, { stdio: 'ignore' });
      this.isRunning = false;
    } catch (error: any) {
      console.error(
        `Warning: Failed to clean up Docker container ${this.containerName}: ${error.message}`
      );
    }
  }

  public getContainerName(): string {
    return this.containerName;
  }
}
