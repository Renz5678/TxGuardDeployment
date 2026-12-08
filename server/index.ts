/**
 * Minimal Node 22 node:http API server for TxGuard Live Ledger.
 * Invariants: enforces 64 KB body cap (413), blocks invalid/rejected/open-scope
 * scripts with 422 before touching PostgreSQL, closes owned pools on shutdown,
 * and never leaks DATABASE_URL or raw internal errors to clients.
 */
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkDatabaseHealth,
  createPgPool,
  executeGuardedPlan,
  getAccounts,
  redactDatabaseCredentials,
  resetAccounts,
} from './dbExecutor.ts';
import type { PoolLike } from './dbExecutor.ts';
import { evaluateLedgerScript } from './ledgerScript.ts';
import { translateStepsToSql } from './sqlTranslator.ts';

const MAX_BODY_BYTES = 64 * 1024;

export type LedgerServerOptions = {
  readonly pool?: PoolLike | null;
  readonly databaseUrl?: string;
};

class PayloadTooLargeError extends Error {
  constructor() {
    super('Request body exceeds 64 KB limit.');
  }
}

class InvalidJsonError extends Error {
  constructor() {
    super('Request body must be valid JSON.');
  }
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (origin === undefined) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '[::1]' ||
      (parsed.protocol === 'https:' &&
        host === 'tx-guard-deployment.vercel.app')
    );
  } catch {
    return false;
  }
}

function isJsonContentType(req: IncomingMessage): boolean {
  const raw = req.headers['content-type'];
  return (
    typeof raw === 'string' && /^application\/json(?:\s*;|$)/i.test(raw.trim())
  );
}

function guardPostMutation(req: IncomingMessage, res: ServerResponse): boolean {
  if (!isAllowedOrigin(req.headers['origin'])) {
    sendJson(res, 403, { error: 'Cross-origin request rejected.' });
    return false;
  }
  if (!isJsonContentType(req)) {
    sendJson(res, 415, { error: 'Content-Type must be application/json.' });
    return false;
  }
  return true;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  if (res.headersSent || res.writableEnded) {
    return;
  }
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const declaredLength = Number(req.headers['content-length']);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new PayloadTooLargeError();
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (raw.length === 0) {
    throw new InvalidJsonError();
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new InvalidJsonError();
  }
}

export function createLedgerServer(options: LedgerServerOptions = {}): Server {
  const resolvedUrl = options.databaseUrl ?? process.env['DATABASE_URL'] ?? '';
  const ownsPool = options.pool === undefined && resolvedUrl.trim().length > 0;
  const pool: PoolLike | null =
    options.pool !== undefined
      ? options.pool
      : ownsPool
        ? createPgPool(resolvedUrl)
        : null;

  const server = createServer(async (req, res) => {
    const method = req.method ?? 'GET';

    try {
      let pathname: string;
      try {
        pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
      } catch {
        sendJson(res, 400, { error: 'Invalid request URL.' });
        return;
      }
      if (method === 'GET' && pathname === '/api/ledger/health') {
        if (pool === null) {
          sendJson(res, 200, {
            ok: true,
            configured: false,
            connected: false,
          });
          return;
        }
        const health = await checkDatabaseHealth(pool);
        if (health.ok) {
          sendJson(res, 200, {
            ok: true,
            configured: true,
            connected: true,
          });
          return;
        }
        sendJson(res, 503, {
          ok: false,
          configured: true,
          connected: false,
          error: health.error,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/ledger/accounts') {
        if (pool === null) {
          sendJson(res, 503, { error: 'DATABASE_URL is not configured.' });
          return;
        }
        const accounts = await getAccounts(pool);
        sendJson(res, 200, { accounts });
        return;
      }

      if (method === 'POST' && pathname === '/api/ledger/reset') {
        if (!guardPostMutation(req, res)) {
          return;
        }
        if (pool === null) {
          sendJson(res, 503, { error: 'DATABASE_URL is not configured.' });
          return;
        }
        const accounts = await resetAccounts(pool);
        sendJson(res, 200, { accounts });
        return;
      }

      if (method === 'POST' && pathname === '/api/ledger/execute') {
        if (!guardPostMutation(req, res)) {
          return;
        }
        const body = await readJsonBody(req);
        if (
          typeof body !== 'object' ||
          body === null ||
          typeof (body as { readonly source?: unknown }).source !== 'string'
        ) {
          sendJson(res, 400, {
            error: 'Request body must include a string "source" field.',
          });
          return;
        }

        const source = (body as { readonly source: string }).source;
        const evaluation = evaluateLedgerScript(source);
        if (evaluation.status === 'BLOCKED') {
          sendJson(res, 422, evaluation);
          return;
        }

        if (pool === null) {
          sendJson(res, 503, { error: 'DATABASE_URL is not configured.' });
          return;
        }

        const sqlPlan = translateStepsToSql(evaluation.steps);
        const dbResult = await executeGuardedPlan(pool, sqlPlan);
        const statusCode = dbResult.status === 'COMMITTED' ? 200 : 409;
        sendJson(res, statusCode, {
          ...dbResult,
          controlSource: evaluation.controlSource,
        });
        return;
      }

      sendJson(res, 404, { error: 'Not found.' });
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        sendJson(res, 413, { error: error.message }, { Connection: 'close' });
        return;
      }
      if (error instanceof InvalidJsonError) {
        sendJson(res, 400, { error: error.message });
        return;
      }
      const detail = error instanceof Error ? error.message : String(error);
      console.error(
        'Ledger API unexpected error:',
        redactDatabaseCredentials(detail),
      );
      sendJson(res, 500, { error: 'Internal database or server error.' });
    }
  });

  if (ownsPool && pool !== null) {
    server.on('close', () => {
      void pool.end().catch(() => {});
    });
  }

  return server;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isEntrypoint) {
  const parsedPort = Number.parseInt(
    process.env['LEDGER_API_PORT'] ?? '4000',
    10,
  );
  const port =
    Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : 4000;
  const host = process.env['LEDGER_API_HOST']?.trim() || '127.0.0.1';
  const server = createLedgerServer();

  const shutdown = () => {
    server.closeIdleConnections();
    server.close();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  server.listen(port, host, () => {
    console.log(`TxGuard Live Ledger API listening on http://${host}:${port}`);
  });
}
