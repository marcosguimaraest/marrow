export interface IWindowManager {
  toExpandedMode(): Promise<void>;
  minimize(): Promise<void>;
}
