import pino from 'pino';
import * as path from 'node:path';
import * as fs from 'node:fs';

const LOG_FILE = process.env.SERVICE_LOG_FILE ||
  path.join(process.cwd(), 'data', 'service.log');

// Ensure data dir exists
try {
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
} catch {}

export function createLogger(level: string) {
  return pino(
    { level },
    pino.multistream([
      // Pretty + color to terminal
      {
        stream: (pino as any).transport({
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
        }),
        level,
      },
      // Plain text to log file (no color, easy to read in browser)
      {
        stream: (pino as any).transport({
          target: 'pino-pretty',
          options: { colorize: false, translateTime: 'SYS:standard', ignore: 'pid,hostname', destination: LOG_FILE },
        }),
        level,
      },
    ]),
  );
}

export type Logger = pino.Logger;
