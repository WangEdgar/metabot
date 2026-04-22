import type { Logger } from '../../utils/logger.js';

export interface UploadPart {
  partNumber: number;
  etag: string;
}

export interface MultipartUpload {
  uploadId: string;
  key: string;
}

export interface UploadResult {
  etag: string;
  partNumber: number;
  size: number;
}

export interface StorageAdapter {
  createMultipartUpload(key: string, options: { contentType?: string; metadata?: Record<string, string> }): Promise<{ uploadId: string; key: string }>;
  uploadPart(uploadId: string, key: string, partNumber: number, body: Buffer): Promise<UploadResult>;
  completeMultipartUpload(uploadId: string, key: string, parts: UploadPart[]): Promise<void>;
  abortMultipartUpload(uploadId: string, key: string): Promise<void>;
  listMultipartUploads(prefix?: string): Promise<MultipartUpload[]>;
}

export class StorageFactory {
  static createAdapter(options: { type: string; baseDir: string; logger?: Logger; maxFileSize?: number }): StorageAdapter {
    return {
      async createMultipartUpload() { return { uploadId: '', key: '' }; },
      async uploadPart() { return { etag: '', partNumber: 0, size: 0 }; },
      async completeMultipartUpload() {},
      async abortMultipartUpload() {},
      async listMultipartUploads(_prefix?: string) { return []; },
    };
  }
}
