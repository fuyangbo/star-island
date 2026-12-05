import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
export async function compute<T>(input: unknown): Promise<T> {
  const source = import.meta.url.endsWith('.ts');
  const entry = new URL(
    source ? './compute.ts' : './compute.js',
    import.meta.url,
  );
  return new Promise<T>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        ...(source ? ['--import', 'tsx'] : []),
        '--max-old-space-size=64',
        fileURLToPath(entry),
      ],
      {
        env: {
          PATH: process.env.PATH,
          LANG: process.env.LANG ?? 'C.UTF-8',
          ...(process.env.PDF_FONT_PATH
            ? { PDF_FONT_PATH: process.env.PDF_FONT_PATH }
            : {}),
          MALLOC_ARENA_MAX: '2',
          MALLOC_TRIM_THRESHOLD_: '65536',
          UV_THREADPOOL_SIZE: '1',
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    let output = '';
    let size = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), 45000);
    child.stdout.on('data', (data: Buffer) => {
      size += data.length;
      if (size > 12 * 1024 * 1024) child.kill('SIGKILL');
      else output += data.toString();
    });
    child.stderr.resume();
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error('MEDIA_PROCESS_FAILED'));
        return;
      }
      try {
        resolve(JSON.parse(output) as T);
      } catch {
        reject(new Error('MEDIA_PROCESS_INVALID'));
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(input));
  });
}
