import { DockerService } from '../src/infrastructure/docker.service';
import { execSync } from 'child_process';

jest.mock('child_process', () => ({
  execSync: jest.fn(),
}));

describe('DockerService', () => {
  let dockerService: DockerService;
  const mockExecSync = execSync as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    dockerService = new DockerService({
      containerName: 'test-container',
      image: 'node:20-alpine',
      workspacePath: '/mock/workspace',
    });
  });

  it('should verify docker successfully', () => {
    mockExecSync.mockReturnValue(Buffer.from('docker info output'));
    const result = dockerService.verifyDocker();
    expect(result).toBe(true);
    expect(mockExecSync).toHaveBeenCalledWith('docker info', { stdio: 'ignore' });
  });

  it('should handle docker verification failure', () => {
    mockExecSync.mockImplementation(() => {
      throw new Error('command not found');
    });
    const result = dockerService.verifyDocker();
    expect(result).toBe(false);
  });

  it('should start the docker container sandbox', async () => {
    // mock verifyDocker to return true
    mockExecSync.mockReturnValueOnce(Buffer.from('docker info')); // verify
    mockExecSync.mockReturnValueOnce(Buffer.from('rm')); // cleanup rm
    mockExecSync.mockReturnValueOnce(Buffer.from('run')); // run container

    await dockerService.start();

    expect(mockExecSync).toHaveBeenCalledTimes(3);
    expect(mockExecSync).toHaveBeenLastCalledWith(
      expect.stringContaining('docker run -d --name test-container'),
      { stdio: 'pipe' }
    );
  });

  it('should execute command inside container', async () => {
    // Mock run and check
    mockExecSync.mockReturnValueOnce(Buffer.from('docker info')); // verify
    mockExecSync.mockReturnValueOnce(Buffer.from('rm')); // cleanup rm
    mockExecSync.mockReturnValueOnce(Buffer.from('run')); // run container

    await dockerService.start();

    // Mock exec
    mockExecSync.mockReturnValueOnce('command output');
    const execResult = dockerService.execute('npm run test');

    expect(execResult.stdout).toBe('command output');
    expect(execResult.code).toBe(0);
    expect(mockExecSync).toHaveBeenLastCalledWith(
      'docker exec test-container sh -c "npm run test"',
      { encoding: 'utf8', stdio: 'pipe' }
    );
  });

  it('should handle execution errors in container', async () => {
    mockExecSync.mockReturnValueOnce(Buffer.from('docker info')); // verify
    mockExecSync.mockReturnValueOnce(Buffer.from('rm')); // cleanup rm
    mockExecSync.mockReturnValueOnce(Buffer.from('run')); // run container

    await dockerService.start();

    const mockError: any = new Error('exec error');
    mockError.status = 127;
    mockError.stdout = 'partial output';
    mockError.stderr = 'command failed';
    mockExecSync.mockImplementationOnce(() => {
      throw mockError;
    });

    const execResult = dockerService.execute('bad_command');

    expect(execResult.code).toBe(127);
    expect(execResult.stdout).toBe('partial output');
    expect(execResult.stderr).toBe('command failed');
  });

  it('should stop container on stop()', async () => {
    mockExecSync.mockReturnValueOnce(Buffer.from('docker info')); // verify
    mockExecSync.mockReturnValueOnce(Buffer.from('rm')); // cleanup rm
    mockExecSync.mockReturnValueOnce(Buffer.from('run')); // run container

    await dockerService.start();

    mockExecSync.mockReturnValueOnce(Buffer.from('stop'));
    mockExecSync.mockReturnValueOnce(Buffer.from('rm'));

    await dockerService.stop();

    expect(mockExecSync).toHaveBeenCalledWith('docker stop test-container', { stdio: 'ignore' });
    expect(mockExecSync).toHaveBeenLastCalledWith('docker rm test-container', { stdio: 'ignore' });
  });
});
