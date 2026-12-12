import type { AgentEngine, AutonomyLevel, RunStatus } from '../constants';

export interface RunContext {
  runId: string;
  workspaceId: string;
  task: {
    id: string;
    title: string;
    description: string | null;
  };
  project: {
    id: string;
    name: string;
    goal: string | null;
    rules: string | null;
  } | null;
  agent: {
    id: string;
    name: string;
    engine: AgentEngine;
    model: string;
    systemPrompt: string | null;
    autonomyLevel: AutonomyLevel;
  };
  repo?: {
    fullName: string;
    defaultBranch: string;
    cloneUrl: string;
  };
  limits: {
    maxMinutes: number;
    maxUsd: number;
    maxSteps: number;
  };
  /** Decrypted secrets the agent is explicitly allowed to use. */
  secrets: Record<string, string>;
}

export type RunEvent =
  | { type: 'status'; status: RunStatus; message?: string }
  | { type: 'thought'; text: string }
  | { type: 'tool_call'; tool: string; input: unknown; callId: string }
  | { type: 'tool_result'; callId: string; output: unknown; isError?: boolean }
  | { type: 'file_change'; path: string; diff?: string }
  | { type: 'message'; role: 'assistant'; text: string }
  | { type: 'cost'; tokensIn: number; tokensOut: number; usd: number }
  | {
      type: 'artifact';
      kind: 'pr' | 'file' | 'link' | 'report';
      title: string;
      url?: string;
      meta?: unknown;
    }
  | { type: 'error'; message: string; fatal?: boolean };

export interface AgentAdapter {
  readonly engine: AgentEngine;
  run(ctx: RunContext, signal: AbortSignal): AsyncIterable<RunEvent>;
}

export interface AgentAdapterFactory {
  create(engine: AgentEngine): AgentAdapter;
}
