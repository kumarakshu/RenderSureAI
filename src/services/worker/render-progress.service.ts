export const RenderProgressService = {
  computeNextBatch(params: {
    completedFrames: number;
    totalFrames: number;
    requestedStep?: number;
  }): {
    framesDelta: number;
    nextCompletedFrames: number;
    crossedMilestonePct: number | null;
    isComplete: boolean;
  } {
    const remaining = Math.max(0, params.totalFrames - params.completedFrames);
    if (remaining === 0) {
      return {
        framesDelta: 0,
        nextCompletedFrames: params.totalFrames,
        crossedMilestonePct: null,
        isComplete: true,
      };
    }

    const defaultStep = Math.max(1, Math.ceil(params.totalFrames / 4));
    const step = params.requestedStep ?? defaultStep;
    const framesDelta = Math.min(remaining, Math.max(1, step));
    const nextCompletedFrames = params.completedFrames + framesDelta;

    const prevPct = Math.floor((params.completedFrames / params.totalFrames) * 100);
    const nextPct = Math.floor((nextCompletedFrames / params.totalFrames) * 100);

    const milestones = [25, 50, 75, 100];
    const crossedMilestonePct =
      milestones.find((m) => prevPct < m && nextPct >= m) ?? null;

    return {
      framesDelta,
      nextCompletedFrames,
      crossedMilestonePct,
      isComplete: nextCompletedFrames >= params.totalFrames,
    };
  },
};
