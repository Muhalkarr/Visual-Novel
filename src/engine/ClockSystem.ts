export interface ClockSystemState {
  timeMinutes: number;
  timeSpeedMultiplier: number;
  isAccelerating: boolean;
  dayCount: number;
}

export class ClockSystem {
  private timeMinutes: number = 8 * 60; // 08:00 default
  private timeSpeedMultiplier: number = 1.0;
  private isSafehouseRest: boolean = false;
  private dayCount: number = 1;

  constructor(initialMinutes: number = 8 * 60, initialDay: number = 1) {
    this.timeMinutes = initialMinutes;
    this.dayCount = initialDay;
  }

  public setSafehouseRest(inSafehouse: boolean): void {
    this.isSafehouseRest = inSafehouse;
    this.timeSpeedMultiplier = inSafehouse ? 18.0 : 1.0; // 18x acceleration in Safehouse
  }

  public update(dt: number): { nextMinutes: number; slotChanged: boolean; newSlot: string } {
    const prevSlot = this.getSlotKey(this.timeMinutes);
    const advanceMinutes = (dt / 60) * 60 * this.timeSpeedMultiplier; // 1 real sec = 1 game min normally, 18 game mins in safehouse
    this.timeMinutes += advanceMinutes;

    if (this.timeMinutes >= 1440) {
      this.timeMinutes %= 1440;
      this.dayCount += 1;
    }

    const newSlot = this.getSlotKey(this.timeMinutes);
    return {
      nextMinutes: this.timeMinutes,
      slotChanged: prevSlot !== newSlot,
      newSlot,
    };
  }

  public getSlotKey(minutes: number): 'morning' | 'afternoon' | 'evening' | 'night' {
    const m = ((minutes % 1440) + 1440) % 1440;
    if (m >= 420 && m < 720) return 'morning';
    if (m >= 720 && m < 1020) return 'afternoon';
    if (m >= 1020 && m < 1260) return 'evening';
    return 'night';
  }

  public getTimeMinutes(): number {
    return this.timeMinutes;
  }

  public getDayCount(): number {
    return this.dayCount;
  }

  public isAccelerating(): boolean {
    return this.isSafehouseRest;
  }
}
