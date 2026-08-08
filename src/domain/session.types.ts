export interface Config {
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_SECRET_KEY?: string;
  LANGFUSE_BASE_URL?: string;
  DOCKER_HOST?: string;
  DOCKER_IMAGE?: string;
  MAX_CRITIQUE_LOOPS?: number;
}

export interface TaskStep {
  id: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  result?: string;
  error?: string;
  targetFiles?: string[];
}

export interface SessionLog {
  sessionId: string;
  task: string;
  steps: TaskStep[];
  planPath: string;
  status: 'planning' | 'executing' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface CritiqueResult {
  approved: boolean;
  feedback: string;
}
