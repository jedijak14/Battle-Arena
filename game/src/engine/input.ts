// Input manager: keyboard (2 maps), Gamepad API (any number of pads), and touch.
import { ACTIONS, emptyControls, type Action, type Controls } from './types';
import { getSettings, padLayout, type KbMap, type PadLayout } from './settings';

export interface PadInfo { index: number; id: string; layout: PadLayout }
export type NavEvent = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'start';

class InputManager {
  keys = new Set<string>();
  captureKeys = false; // true while a match is running (prevents page scroll etc.)
  touch = {
    x: 0, y: 0, cx: 0, cy: 0, active: false,
    btn: { attack: false, special: false, jump: false, shield: false, grab: false, smash: false } as Record<Action, boolean>,
    pause: false,
  };
  private navPrev: Record<number, Record<string, boolean>> = {};
  private navHold: Record<string, number> = {};
  private attached = false;
  lastDevice: 'kb' | 'pad' | 'touch' = 'kb';

  attach() {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code); this.lastDevice = 'kb';
      if (this.captureKeys && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote', 'Tab'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('touchstart', () => { this.lastDevice = 'touch'; }, { passive: true });
  }

  pads(): PadInfo[] {
    const out: PadInfo[] = [];
    const list = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of list) if (p && p.connected) out.push({ index: p.index, id: p.id, layout: padLayout(p.id) });
    return out;
  }
  pad(index: number): Gamepad | null {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    return list[index] ?? null;
  }

  private kbControls(m: KbMap): Controls {
    const k = this.keys;
    const c = emptyControls();
    c.x = (k.has(m.right) ? 1 : 0) - (k.has(m.left) ? 1 : 0);
    c.y = (k.has(m.down) ? 1 : 0) - (k.has(m.up) ? 1 : 0);
    c.cx = (k.has(m.cRight) ? 1 : 0) - (k.has(m.cLeft) ? 1 : 0);
    c.cy = (k.has(m.cDown) ? 1 : 0) - (k.has(m.cUp) ? 1 : 0);
    for (const a of ACTIONS) c[a] = k.has(m[a]);
    return c;
  }

  private dz(x: number, y: number, dz: number): [number, number] {
    const m = Math.hypot(x, y);
    if (m < dz) return [0, 0];
    const s = Math.min(1, (m - dz) / (1 - dz)) / m;
    return [x * s, y * s];
  }

  private padControls(index: number): Controls {
    const c = emptyControls();
    const p = this.pad(index);
    if (!p) return c;
    const s = getSettings();
    const ax = p.axes;
    const [lx, ly] = this.dz(ax[0] ?? 0, ax[1] ?? 0, s.deadzone);
    const [rx, ry] = this.dz(ax[2] ?? 0, ax[3] ?? 0, Math.max(0.25, s.deadzone));
    const b = (i: number) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5);
    // Movement is analog-stick only. The D-pad no longer moves the fighter — it still
    // navigates menus (see navEvents), so it can't drift the character around mid-match.
    c.x = lx; c.y = ly; c.digital = false;
    c.cx = rx; c.cy = ry;
    for (const a of ACTIONS) c[a] = b(s.pad[a]);
    // L1 also shields for convenience (standard layout)
    if (b(4)) c.shield = true;
    c.pause = b(9);
    return c;
  }

  getControls(device: string): Controls {
    const s = getSettings();
    if (device === 'kb1') return this.kbControls(s.kb1);
    if (device === 'kb2') return this.kbControls(s.kb2);
    if (device.startsWith('pad')) return this.padControls(parseInt(device.slice(3), 10));
    if (device === 'touch') {
      const t = this.touch;
      const c = emptyControls();
      c.x = t.x; c.y = t.y; c.cx = t.cx; c.cy = t.cy; c.digital = false;
      for (const a of ACTIONS) c[a] = t.btn[a];
      return c;
    }
    return emptyControls();
  }

  /** Menu navigation events from every connected pad (edge + repeat). */
  navEvents(): { ev: NavEvent; pad: number }[] {
    const out: { ev: NavEvent; pad: number }[] = [];
    for (const info of this.pads()) {
      const p = this.pad(info.index); if (!p) continue;
      const prev = (this.navPrev[info.index] ??= {});
      const b = (i: number) => !!p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
      const now: Record<string, boolean> = {
        up: b(12) || ay < -0.6, down: b(13) || ay > 0.6, left: b(14) || ax < -0.6, right: b(15) || ax > 0.6,
        ok: b(0), back: b(1), start: b(9),
      };
      const nintendo = info.layout === 'switch';
      if (nintendo) { now.ok = b(1); now.back = b(0); }
      for (const k of Object.keys(now)) {
        const key = `${info.index}:${k}`;
        if (now[k]) {
          if (!prev[k]) { out.push({ ev: k as NavEvent, pad: info.index }); this.navHold[key] = 18; this.lastDevice = 'pad'; }
          else if (['up', 'down', 'left', 'right'].includes(k)) {
            this.navHold[key] = (this.navHold[key] ?? 0) - 1;
            if (this.navHold[key] <= 0) { out.push({ ev: k as NavEvent, pad: info.index }); this.navHold[key] = 6; }
          }
        }
        prev[k] = now[k];
      }
    }
    return out;
  }

  /** Start-button edge detector per pad: controllers "join" by pressing Start on the character select. */
  private joinPrev: Record<number, boolean> = {};
  newPadPress(): number[] {
    const res: number[] = [];
    for (const info of this.pads()) {
      const p = this.pad(info.index); if (!p) continue;
      const any = !!p.buttons[9]?.pressed;
      if (any && !this.joinPrev[info.index]) res.push(info.index);
      this.joinPrev[info.index] = any;
    }
    return res;
  }
  /** Capture the next pressed gamepad button index (for rebinding). */
  firstPadButton(): number | null {
    for (const info of this.pads()) {
      const p = this.pad(info.index); if (!p) continue;
      for (let i = 0; i < p.buttons.length; i++) if (p.buttons[i].pressed && i < 12) return i;
    }
    return null;
  }
}

export const input = new InputManager();
