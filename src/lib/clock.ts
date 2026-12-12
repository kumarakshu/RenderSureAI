export interface IClock {
  now(): Date;
}

export const systemClock: IClock = {
  now: () => new Date(),
};

export class FixedClock implements IClock {
  private currentMs: number;

  constructor(initialTime: Date | string | number) {
    this.currentMs = new Date(initialTime).getTime();
  }

  now(): Date {
    return new Date(this.currentMs);
  }

  advanceMinutes(minutes: number): Date {
    this.currentMs += minutes * 60 * 1000;
    return this.now();
  }

  set(time: Date | string | number): void {
    this.currentMs = new Date(time).getTime();
  }
}
