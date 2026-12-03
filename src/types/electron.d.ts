export {};

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      platform: string;
      version: string;
      getMachineId: () => Promise<string>;
    };
  }
}
