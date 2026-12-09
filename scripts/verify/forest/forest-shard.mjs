// Each worker loads its two trees once and plays the assigned rows to completion.
import { openForestTree } from './forest-tree.mjs';
import { compareRow } from './forest-row.mjs';

const [basePath, candidatePath, expires] = process.argv.slice(2);
try {
  const base = await openForestTree(basePath);
  const candidate = await openForestTree(candidatePath);
  const deadline = performance.now() + (Number(expires) - Date.now());
  process.on('message', async job => {
    try {
      process.send(await compareRow({ ...job, deadline }, base, candidate));
    } catch (error) { process.send({ status: 'incomplete', reason: error.message, index: job.index }); }
  });
  process.send({ ready: true });
} catch (error) { process.send({ status: 'incomplete', reason: error.message }); }
