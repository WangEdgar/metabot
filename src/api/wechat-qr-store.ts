/**
 * In-memory store for pending WeChat QR login states.
 * Used to expose QR URLs to the Web Launcher UI.
 */
export interface WechatQrEntry {
  botName: string;
  qrUrl: string;      // The URL to open in browser to show the QR code
  createdAt: number;  // timestamp ms
  status: 'pending' | 'confirmed';
}

export class WechatQrStore {
  private entries = new Map<string, WechatQrEntry>();

  setPending(botName: string, qrUrl: string): void {
    this.entries.set(botName, {
      botName,
      qrUrl,
      createdAt: Date.now(),
      status: 'pending',
    });
  }

  setConfirmed(botName: string): void {
    const entry = this.entries.get(botName);
    if (entry) {
      entry.status = 'confirmed';
      // Auto-remove after 10 seconds
      setTimeout(() => this.entries.delete(botName), 10_000);
    }
  }

  getAll(): WechatQrEntry[] {
    return Array.from(this.entries.values());
  }

  clear(botName: string): void {
    this.entries.delete(botName);
  }
}

// Singleton
export const wechatQrStore = new WechatQrStore();
