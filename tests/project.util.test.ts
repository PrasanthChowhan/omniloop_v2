import { detectProjectImage } from '../src/utils/project.util';
import * as fs from 'fs';
import * as path from 'path';

jest.mock('fs', () => ({
  existsSync: jest.fn(),
}));

describe('Project Util', () => {
  const mockExistsSync = fs.existsSync as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should detect node project if package.json exists', () => {
    mockExistsSync.mockImplementation((p: string) => p.endsWith('package.json'));
    const result = detectProjectImage('/mock/workspace');
    expect(result).toBe('node:20-alpine');
  });

  it('should detect python project if requirements.txt exists', () => {
    mockExistsSync.mockImplementation((p: string) => p.endsWith('requirements.txt'));
    const result = detectProjectImage('/mock/workspace');
    expect(result).toBe('python:3.11-alpine');
  });

  it('should detect go project if go.mod exists', () => {
    mockExistsSync.mockImplementation((p: string) => p.endsWith('go.mod'));
    const result = detectProjectImage('/mock/workspace');
    expect(result).toBe('golang:1.21-alpine');
  });

  it('should detect rust project if Cargo.toml exists', () => {
    mockExistsSync.mockImplementation((p: string) => p.endsWith('Cargo.toml'));
    const result = detectProjectImage('/mock/workspace');
    expect(result).toBe('rust:1.75-alpine');
  });

  it('should fallback to alpine:latest if no file matches', () => {
    mockExistsSync.mockReturnValue(false);
    const result = detectProjectImage('/mock/workspace');
    expect(result).toBe('alpine:latest');
  });
});
