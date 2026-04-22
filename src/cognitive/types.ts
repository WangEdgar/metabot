export interface MemorySystemConfig {
  shortTerm: {
    maxSessions: number;
    sessionTtlMs: number;
    maxTokensPerSession: number;
    autoCompression: boolean;
    compressionThreshold: number;
  };
  midTerm: {
    memoryDir: string;
    maxMemoryFiles: number;
    fileFormat: 'markdown';
    autoGitSync: boolean;
  };
  longTerm: {
    memoryServerUrl: string;
    authToken?: string;
    storagePrefix: string;
    enabled: boolean;
  };
  compression: {
    enabled: boolean;
    minSize: number;
    targetTokens: number;
    strategy: 'summary' | 'drop' | 'compress';
  };
  dreaming: {
    enabled: boolean;
    intervalMs: number;
    maxRounds: number;
    autoCleanupExpired: boolean;
    memoryExpiryMs: {
      short: number;
      mid: number;
      long: number;
    };
  };
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}
