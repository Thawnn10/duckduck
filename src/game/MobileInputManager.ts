export interface BoatControlVector {
  throttle: number; // -1..1
  steer: number; // -1..1
}

export class MobileInputManager {
  private keys = new Set<string>();
  private joystick = { x: 0, y: 0 };
  private lastVibrateMs = 0;

  public handleKeyDown(code: string): void {
    this.keys.add(code);
  }

  public handleKeyUp(code: string): void {
    this.keys.delete(code);
  }

  public clearAll(): void {
    this.keys.clear();
    this.joystick.x = 0;
    this.joystick.y = 0;
  }

  public setJoystick(x: number, y: number): void {
    // Smooth analog deadzone (8%) so slight thumb rest doesn't drift boat
    const mag = Math.hypot(x, y);
    if (mag < 0.08) {
      this.joystick.x = 0;
      this.joystick.y = 0;
      return;
    }
    this.joystick.x = Math.max(-1, Math.min(1, x));
    this.joystick.y = Math.max(-1, Math.min(1, y));
  }

  public readControlVector(): BoatControlVector {
    let throttle = 0;
    let steer = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;

    // Combine smoothly with analog joystick (diagonal steering + throttle supported!)
    if (Math.abs(this.joystick.y) > 0.05) throttle = -this.joystick.y;
    if (Math.abs(this.joystick.x) > 0.05) steer = -this.joystick.x;

    return {
      throttle: Math.max(-1, Math.min(1, throttle)),
      steer: Math.max(-1, Math.min(1, steer)),
    };
  }

  public triggerHaptic(pattern: 'catch' | 'drop' | 'warn' | 'dock', enabled: boolean): void {
    if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    const now = performance.now();
    if (pattern === 'warn' && now - this.lastVibrateMs < 1400) return;
    if (now - this.lastVibrateMs < 90) return;
    this.lastVibrateMs = now;

    if (pattern === 'catch') navigator.vibrate(24);
    else if (pattern === 'drop') navigator.vibrate([35, 30, 35]);
    else if (pattern === 'warn') navigator.vibrate([22, 40, 22]);
    else if (pattern === 'dock') navigator.vibrate([30, 35, 55]);
  }
}
