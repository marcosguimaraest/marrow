export interface WidgetPosition {
  x: number;
  y: number;
}

export interface IWindowManager {
  showWidget(): Promise<void>;
  hideWidget(): Promise<void>;
  expandFromWidget(): Promise<void>;
  toExpandedMode(): Promise<void>;
  minimize(): Promise<void>;
  toggleAlwaysOnTop(): Promise<boolean>;
  isAlwaysOnTop(): Promise<boolean>;
  setWidgetPillMode(isPill: boolean): Promise<void>;
  getSavedPosition(): WidgetPosition | null;
  savePosition(pos: WidgetPosition): void;
  calculateDefaultPiPPosition(): Promise<WidgetPosition>;
  onFocusChange(callback: (focused: boolean) => void): () => void;
}
