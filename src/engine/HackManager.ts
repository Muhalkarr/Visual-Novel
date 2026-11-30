import { CctvCamera } from './GameEngine';

export class HackManager {
  private activeHacks: Map<string, number> = new Map(); // roomId -> seconds left

  public hackArea(cctvs: CctvCamera[], roomId: string, durationSec: number = 15.0): { count: number; duration: number } {
    let count = 0;
    for (const c of cctvs) {
      if (c.roomId === roomId) {
        c.disabledTimer = Math.max(c.disabledTimer, durationSec);
        count++;
      }
    }
    this.activeHacks.set(roomId, durationSec);
    return { count, duration: durationSec };
  }

  public update(dt: number): void {
    for (const [roomId, left] of this.activeHacks.entries()) {
      const next = left - dt;
      if (next <= 0) {
        this.activeHacks.delete(roomId);
      } else {
        this.activeHacks.set(roomId, next);
      }
    }
  }

  public isRoomHacked(roomId: string): boolean {
    return (this.activeHacks.get(roomId) ?? 0) > 0;
  }

  public getHackSecondsLeft(roomId: string): number {
    return this.activeHacks.get(roomId) ?? 0;
  }
}
