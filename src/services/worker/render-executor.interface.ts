export interface TickExecutionOptions {
  jobId: string;
  framesStep?: number;
  simulateFailure?: boolean;
}

export interface TickExecutionResult {
  jobId: string;
  jobCode: string;
  previousStatus: string;
  newStatus: string;
  completedFrames: number;
  totalFrames: number;
  gpuMinutesRecorded: number;
  deduplicated: boolean;
  simulated: true;
  message: string;
}

/**
 * Execution contract separating simulated rendering from future hardware workers
 * (e.g., BlenderCyclesAdapter / Kubernetes GPU worker).
 */
export interface IRenderExecutor {
  readonly executorName: string;
  readonly isSimulated: boolean;
  executeTick(options: TickExecutionOptions): Promise<TickExecutionResult>;
}
