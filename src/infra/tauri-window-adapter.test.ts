import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  InMemoryWindowManager,
  calculatePiPPosition,
  WIDGET_WIDTH,
  WIDGET_HEIGHT,
} from './tauri-window-adapter';

describe('WindowManager and PiP Positioning (TDD)', () => {
  let inMemoryStorage: Record<string, string>;

  beforeEach(() => {
    inMemoryStorage = {};
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => inMemoryStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        inMemoryStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete inMemoryStorage[key];
      },
    });
  });

  it('calculates default PiP position in bottom-right corner of workArea', () => {
    const workArea = {
      position: { x: 0, y: 0 },
      size: { width: 1920, height: 1040 }, // Taskbar of 40px at bottom
    };
    const scaleFactor = 1;
    const margin = 20;

    const pos = calculatePiPPosition(workArea, scaleFactor, margin);

    expect(pos.x).toBe(1920 - WIDGET_WIDTH - margin);
    expect(pos.y).toBe(1040 - WIDGET_HEIGHT - margin);
  });

  it('calculates position correctly on high-DPI displays (scaleFactor > 1)', () => {
    const workArea = {
      position: { x: 0, y: 0 },
      size: { width: 3840, height: 2080 },
    };
    const scaleFactor = 2;
    const margin = 20;

    const pos = calculatePiPPosition(workArea, scaleFactor, margin);

    // Logical dimensions: 3840 / 2 = 1920, 2080 / 2 = 1040
    expect(pos.x).toBe(1920 - WIDGET_WIDTH - margin);
    expect(pos.y).toBe(1040 - WIDGET_HEIGHT - margin);
  });

  it('persists and retrieves widget manual coordinates', () => {
    const manager = new InMemoryWindowManager();

    expect(manager.getSavedPosition()).toBeNull();

    manager.savePosition({ x: 500, y: 300 });
    expect(manager.getSavedPosition()).toEqual({ x: 500, y: 300 });
  });

  it('toggles always-on-top state', async () => {
    const manager = new InMemoryWindowManager();

    expect(await manager.isAlwaysOnTop()).toBe(true);

    const toggled = await manager.toggleAlwaysOnTop();
    expect(toggled).toBe(false);
    expect(await manager.isAlwaysOnTop()).toBe(false);

    const toggledBack = await manager.toggleAlwaysOnTop();
    expect(toggledBack).toBe(true);
    expect(await manager.isAlwaysOnTop()).toBe(true);
  });

  it('tracks widget visibility, expand, and pill mode', async () => {
    const manager = new InMemoryWindowManager();
    expect(manager.isWidgetVisible).toBe(false);
    expect(manager.isMainVisible).toBe(true);

    await manager.showWidget();
    expect(manager.isWidgetVisible).toBe(true);
    expect(manager.isMainVisible).toBe(false);

    await manager.setWidgetPillMode(true);
    expect(manager.isPillMode).toBe(true);

    await manager.expandFromWidget();
    expect(manager.isWidgetVisible).toBe(false);
    expect(manager.isMainVisible).toBe(true);
  });

  it('allows concurrent main and widget visibility when keepMain or keepWidget is true', async () => {
    const manager = new InMemoryWindowManager();
    expect(manager.isWidgetVisible).toBe(false);
    expect(manager.isMainVisible).toBe(true);

    // Open widget while keeping main visible
    await manager.showWidget(true);
    expect(manager.isWidgetVisible).toBe(true);
    expect(manager.isMainVisible).toBe(true);

    // Expand main while keeping widget visible
    await manager.expandFromWidget(true);
    expect(manager.isWidgetVisible).toBe(true);
    expect(manager.isMainVisible).toBe(true);
  });
});
