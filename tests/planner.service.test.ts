import { PlannerService } from '../src/modules/planner/planner.service';
import { CritiqueService } from '../src/modules/critique/critique.service';
import {
  createAgentSession,
  ModelRuntime,
  DefaultResourceLoader,
  getAgentDir,
} from '@earendil-works/pi-coding-agent';
import * as fs from 'fs';
import * as path from 'path';

const mockSession = {
  prompt: jest.fn(),
  subscribe: jest.fn(),
  sessionId: 'test-session-id',
};

class MockDefaultResourceLoader {
  async reload() {
    return Promise.resolve();
  }
}

jest.mock(
  '@earendil-works/pi-coding-agent',
  () => {
    return {
      __esModule: true,
      createAgentSession: jest.fn(),
      ModelRuntime: {
        create: jest.fn(),
      },
      SessionManager: {
        inMemory: jest.fn(),
      },
      DefaultResourceLoader: jest.fn(),
      getAgentDir: jest.fn(),
      defineTool: jest.fn((options) => options),
    };
  },
  { virtual: true }
);

jest.mock('fs', () => ({
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
  mkdirSync: jest.fn(),
}));

describe('Planner and Critique Services', () => {
  let planner: PlannerService;
  let critique: CritiqueService;
  const mockExistsSync = fs.existsSync as jest.Mock;
  const mockReadFileSync = fs.readFileSync as jest.Mock;
  let originalEval: any;

  beforeAll(() => {
    originalEval = global.eval;
    global.eval = (code: string) => {
      if (code.includes('@earendil-works/pi-coding-agent')) {
        return Promise.resolve(require('@earendil-works/pi-coding-agent'));
      }
      return originalEval(code);
    };
  });

  afterAll(() => {
    global.eval = originalEval;
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Re-initialize mock implementations before each test (crucial for resetMocks: true)
    (createAgentSession as jest.Mock).mockResolvedValue({ session: mockSession });
    (ModelRuntime.create as jest.Mock).mockResolvedValue({});
    (DefaultResourceLoader as unknown as jest.Mock).mockImplementation(
      () => new MockDefaultResourceLoader()
    );
    (getAgentDir as jest.Mock).mockReturnValue('mock-agent-dir');

    planner = new PlannerService('/mock/workspace');
    critique = new CritiqueService('/mock/workspace');

    // Default fs mocks for loading prompts and plans
    mockExistsSync.mockReturnValue(true);
    mockReadFileSync.mockReturnValue('Mock prompt or file content');
  });

  describe('PlannerService', () => {
    it('should generate plan.md successfully', async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFileSync.mockReturnValue('# Proposed Plan\nTask: build app');

      const plan = await planner.generatePlan('build app');

      expect(plan).toContain('# Proposed Plan');
      expect(createAgentSession).toHaveBeenCalled();
    });

    it('should revise plan.md on critique feedback', async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFileSync.mockReturnValue('# Revised Plan\nFeedback addressed');

      // Initialize the session by generating plan first
      await planner.generatePlan('build app');

      const revisedPlan = await planner.revisePlan('fix security issues');

      expect(revisedPlan).toContain('# Revised Plan');
      const mockSession = (await createAgentSession({})).session;
      expect(mockSession.prompt).toHaveBeenLastCalledWith(
        expect.stringContaining('fix security issues')
      );
    });
  });

  describe('CritiqueService', () => {
    it('should approve the plan if LLM says APPROVED', async () => {
      const mockSession = (await createAgentSession({})).session;

      (mockSession.subscribe as any).mockImplementation((callback: any) => {
        callback({
          type: 'message_update',
          assistantMessageEvent: {
            type: 'text_delta',
            delta: 'APPROVED: The plan looks great!',
          },
        });
        return () => {};
      });

      const result = await critique.evaluatePlan('# Proposed Plan');

      expect(result.approved).toBe(true);
      expect(result.feedback).toContain('APPROVED');
    });

    it('should reject the plan and return feedback if LLM provides comments', async () => {
      const mockSession = (await createAgentSession({})).session;

      (mockSession.subscribe as any).mockImplementation((callback: any) => {
        callback({
          type: 'message_update',
          assistantMessageEvent: {
            type: 'text_delta',
            delta: 'REJECTED: Please add security checks to bash execution.',
          },
        });
        return () => {};
      });

      const result = await critique.evaluatePlan('# Proposed Plan');

      expect(result.approved).toBe(false);
      expect(result.feedback).toContain('REJECTED');
    });
  });
});
