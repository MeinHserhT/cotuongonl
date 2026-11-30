import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { join } from 'node:path';

export interface StartedServer {
  port: number;
  baseUrl: string;
  wsUrl: string;
  stop: () => Promise<void>;
}

export interface StartProductionServerOptions {
  timeoutMs?: number;
  env?: Record<string, string | undefined>;
}

export interface RawHttpRequestOptions {
  port: number;
  method?: string;
  path: string;
  headers?: http.OutgoingHttpHeaders;
  body?: string | Buffer;
  chunkedChunks?: ReadonlyArray<string | Buffer>;
}

export interface RawHttpResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  bodyBuffer: Buffer;
}

export function hasProductionBuild(cwd: string = process.cwd()): boolean {
  return (
    existsSync(join(cwd, '.next', 'BUILD_ID')) &&
    existsSync(join(cwd, '.next', 'server', 'app-paths-manifest.json')) &&
    existsSync(join(cwd, '.next', 'server', 'pages-manifest.json'))
  );
}

export async function getFreePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', reject);
    srv.listen(0, '0.0.0.0', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to resolve ephemeral port')));
        return;
      }
      const { port } = addr as AddressInfo;
      srv.close((err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(port);
      });
    });
  });
}

function forceKillProcessTree(child: ChildProcess, detached: boolean): void {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  const pid = child.pid;
  if (detached && typeof pid === 'number' && pid > 0) {
    try {
      process.kill(-pid, 'SIGKILL');
      return;
    } catch {
      // Fall through to direct child kill if process group is already gone.
    }
  }
  try {
    child.kill('SIGKILL');
  } catch {
    // Process already terminated.
  }
}

export async function startProductionServer(
  options: StartProductionServerOptions = {}
): Promise<StartedServer> {
  const cwd = process.cwd();
  if (!hasProductionBuild(cwd)) {
    throw new Error(
      'Production build missing in .next/. Run "npm run build" before running Suite 1 live server tests.'
    );
  }

  const port = await getFreePort();
  const timeoutMs = options.timeoutMs ?? 20_000;
  const tsxBin = join(cwd, 'node_modules', '.bin', 'tsx');
  const detached = process.platform !== 'win32';

  const mergedEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port)
  };
  if (options.env) {
    for (const [key, val] of Object.entries(options.env)) {
      if (val === undefined) {
        delete mergedEnv[key];
      } else {
        mergedEnv[key] = val;
      }
    }
  }

  const child = spawn(tsxBin, ['server.ts'], {
    cwd,
    env: mergedEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached
  });

  const emergencyCleanup = (): void => {
    forceKillProcessTree(child, detached);
  };
  process.once('exit', emergencyCleanup);

  let stdout = '';
  let stderr = '';

  const stop = async (): Promise<void> => {
    if (child.exitCode !== null || child.signalCode !== null) {
      process.off('exit', emergencyCleanup);
      return;
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = (): void => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        process.off('exit', emergencyCleanup);
        resolve();
      };

      child.once('exit', done);

      const killTimer = setTimeout(() => {
        forceKillProcessTree(child, detached);
        const finalTimer = setTimeout(done, 1_000);
        finalTimer.unref();
      }, 5_000);
      killTimer.unref();

      try {
        child.kill('SIGTERM');
      } catch {
        done();
      }
    });
  };

  await new Promise<void>((resolve, reject) => {
    let settled = false;

    const cleanupStartupListeners = (): void => {
      clearTimeout(startupTimer);
      child.off('exit', onEarlyExit);
      child.off('error', onSpawnError);
    };

    const fail = (err: Error): void => {
      if (settled) return;
      settled = true;
      cleanupStartupListeners();
      forceKillProcessTree(child, detached);
      process.off('exit', emergencyCleanup);
      reject(err);
    };

    const succeed = (): void => {
      if (settled) return;
      settled = true;
      cleanupStartupListeners();
      resolve();
    };

    const onEarlyExit = (code: number | null, signal: NodeJS.Signals | null): void => {
      fail(
        new Error(
          `server.ts exited before becoming ready (code=${String(code)}, signal=${String(signal)}).\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`
        )
      );
    };

    const onSpawnError = (err: Error): void => {
      fail(new Error(`Failed to spawn server.ts: ${err.message}`));
    };

    const startupTimer = setTimeout(() => {
      fail(
        new Error(
          `Timed out after ${timeoutMs}ms waiting for server.ts readiness banner.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`
        )
      );
    }, timeoutMs);
    startupTimer.unref();

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
      if (stdout.includes('Xiangqi Full-Stack Ready on')) {
        succeed();
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });

    child.once('exit', onEarlyExit);
    child.once('error', onSpawnError);
  });

  return {
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    wsUrl: `ws://127.0.0.1:${port}/api/ws`,
    stop
  };
}

export async function rawHttpRequest(
  options: RawHttpRequestOptions
): Promise<RawHttpResponse> {
  return new Promise<RawHttpResponse>((resolve, reject) => {
    let settled = false;
    let responseReceived = false;

    const headers: http.OutgoingHttpHeaders = { ...(options.headers ?? {}) };
    if (options.chunkedChunks) {
      delete headers['content-length'];
      delete headers['Content-Length'];
      headers['Transfer-Encoding'] = 'chunked';
    } else if (options.body !== undefined) {
      const byteLen = Buffer.isBuffer(options.body)
        ? options.body.length
        : Buffer.byteLength(options.body, 'utf8');
      if (headers['content-length'] === undefined && headers['Content-Length'] === undefined) {
        headers['Content-Length'] = byteLen;
      }
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: options.port,
        method: options.method ?? 'GET',
        path: options.path,
        headers
      },
      (res) => {
        responseReceived = true;
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on('end', () => {
          if (settled) return;
          settled = true;
          const bodyBuffer = Buffer.concat(chunks);
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: bodyBuffer.toString('utf8'),
            bodyBuffer
          });
        });
        res.on('error', (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        });
      }
    );

    req.on('error', (err) => {
      // Ignore write-side ECONNRESET/EPIPE when server terminates oversized chunked body after sending 413.
      if (responseReceived || settled) {
        return;
      }
      settled = true;
      reject(err);
    });

    if (options.chunkedChunks) {
      const outgoingChunks = options.chunkedChunks;
      let idx = 0;
      const writeNext = (): void => {
        if (settled || req.destroyed) {
          return;
        }
        if (idx >= outgoingChunks.length) {
          req.end();
          return;
        }
        const chunk = outgoingChunks[idx];
        idx += 1;
        req.write(chunk, () => {
          setImmediate(writeNext);
        });
      };
      writeNext();
      return;
    }

    if (options.body !== undefined) {
      req.end(options.body);
    } else {
      req.end();
    }
  });
}
