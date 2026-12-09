// The parent assigns each row once and collects original observations from isolated engine processes.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';

const MAX_WORKERS = 12;

export async function playRows({ rows, base, candidate, expires, collect }) {
  const pending = rows.values();
  const workers = new Set();
  const size = Math.min(rows.length, availableParallelism(), MAX_WORKERS);
  return new Promise(resolve => {
    let ended = false, completed = 0;
    const timeout = setTimeout(() => finish({ status: 'incomplete', reason: 'whole comparison exceeded its wall-time limit' }), Math.max(0, expires - Date.now()));
    function finish(outcome) {
      if (ended) return;
      ended = true;
      clearTimeout(timeout);
      for (const worker of workers) worker.kill();
      resolve({ ...outcome, workers: size });
    }
    for (let i = 0; i < size; i++) {
      const worker = fork(new URL('./forest-shard.mjs', import.meta.url), [base, candidate, String(expires)],
        { execArgv: [], stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
      workers.add(worker);
      worker.on('error', error => finish({ status: 'incomplete', reason: error.message }));
      worker.on('exit', (code, signal) => {
        if (!ended && workers.has(worker)) finish({ status: 'incomplete', reason: 'worker exited ' + (signal ?? code) });
      });
      worker.on('message', message => {
        if (ended) return;
        if (!message.ready) {
          collect(message);
          if (message.status !== 'equal') return finish(message);
          completed++;
          if (completed === rows.length) return finish({ status: 'equal' });
        }
        const next = pending.next();
        if (next.done) {
          workers.delete(worker);
          worker.disconnect();
        } else worker.send(next.value);
      });
    }
  });
}
