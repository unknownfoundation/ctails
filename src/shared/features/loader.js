  // ---------- the family's loader of parts. A part of the data is a script file that registers its content under a name,
  // window.CTales.parts.register('<name>', <content>); CTales.parts.start({ base }) gives the one loader, which puts the
  // part's script tag in, answers with a promise, keeps what it loaded, loads no part twice and takes a part only when
  // the checksum of its content (the SHA-256 of its JSON) is the one the build's list gives. The list is the parts.js
  // beside the parts (scripts/build/parts.mjs), which declares it; base is the folder of both, as the page reaches it
  // and ending in '/'. A script tag alone does it, so it works from file:// as from a host. A part is idle, loading,
  // ready or failed; a failed one is loaded again by retry, and a page draws the three states from stateOf and
  // subscribe. The promise never rejects: it gives { state: 'ready', name, content } or { state: 'failed', name,
  // reason }. A part of a site's script (its build.json), before the parts that load a part ----------
  const PART_STATE = Object.freeze({ idle: 'idle', loading: 'loading', ready: 'ready', failed: 'failed' });
  const PART_LIST_SCRIPT = 'parts.js';
  // the standard's numbers for SHA-256: the first words of the hash, the round constants, and the rotations and shifts
  const SHA256_START = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const SHA256_ROUND = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const SHA256_SMALL_SIGMA_0 = [7, 18, 3];
  const SHA256_SMALL_SIGMA_1 = [17, 19, 10];
  const SHA256_BIG_SIGMA_0 = [2, 13, 22];
  const SHA256_BIG_SIGMA_1 = [6, 11, 25];
  const SHA256_BLOCK_BYTES = 64;
  const SHA256_BLOCK_WORDS = 16;
  const SHA256_LENGTH_BYTES = 8;
  const SHA256_PADDING_BYTES = 9;
  const SHA256_SCHEDULE_REACH = [15, 2, 16, 7];
  const SHA256_END_MARK = 0x80;
  const WORD_BITS = 32;
  const WORD_BYTES = 4;
  const BYTE_BITS = 8;
  const WORD_RANGE = 0x100000000;
  const HEX_RADIX = 16;
  const HEX_WORD_WIDTH = 8;

  // a part's script and the list's script hand their content over by calling the global, before their tag's load fires
  const partsRegistered = new Map();
  let partsDeclared = null;

  const rotateRight = (word, bits) => (word >>> bits) | (word << (WORD_BITS - bits));
  const mixWord = (word, [rotateA, rotateB, shift]) => rotateRight(word, rotateA) ^ rotateRight(word, rotateB) ^ (word >>> shift);
  const mixRound = (word, [rotateA, rotateB, rotateC]) => rotateRight(word, rotateA) ^ rotateRight(word, rotateB) ^ rotateRight(word, rotateC);

  // the SHA-256 of a text, as lowercase hex; by hand because crypto.subtle is absent from a page on a plain-http host
  function calculateSha256Hex(text) {
    const bytes = new TextEncoder().encode(text);
    const paddedLength = Math.ceil((bytes.length + SHA256_PADDING_BYTES) / SHA256_BLOCK_BYTES) * SHA256_BLOCK_BYTES;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.length] = SHA256_END_MARK;
    const view = new DataView(padded.buffer);
    const bitLength = bytes.length * BYTE_BITS;
    view.setUint32(paddedLength - SHA256_LENGTH_BYTES, Math.floor(bitLength / WORD_RANGE));
    view.setUint32(paddedLength - WORD_BYTES, bitLength >>> 0);
    const hash = SHA256_START.slice();
    const schedule = new Uint32Array(SHA256_ROUND.length);
    const [reachSmall0, reachSmall1, reachBack, reachMid] = SHA256_SCHEDULE_REACH;
    for (let block = 0; block < paddedLength; block += SHA256_BLOCK_BYTES) {
      for (let i = 0; i < SHA256_BLOCK_WORDS; i++) schedule[i] = view.getUint32(block + i * WORD_BYTES);
      for (let i = SHA256_BLOCK_WORDS; i < schedule.length; i++) {
        schedule[i] = schedule[i - reachBack] + mixWord(schedule[i - reachSmall0], SHA256_SMALL_SIGMA_0)
          + schedule[i - reachMid] + mixWord(schedule[i - reachSmall1], SHA256_SMALL_SIGMA_1);
      }
      let [a, b, c, d, e, f, g, h] = hash;
      for (let i = 0; i < schedule.length; i++) {
        const choice = (e & f) ^ (~e & g);
        const majority = (a & b) ^ (a & c) ^ (b & c);
        const first = (h + mixRound(e, SHA256_BIG_SIGMA_1) + choice + SHA256_ROUND[i] + schedule[i]) >>> 0;
        const second = (mixRound(a, SHA256_BIG_SIGMA_0) + majority) >>> 0;
        h = g; g = f; f = e; e = (d + first) >>> 0; d = c; c = b; b = a; a = (first + second) >>> 0;
      }
      [a, b, c, d, e, f, g, h].forEach((word, i) => { hash[i] = (hash[i] + word) >>> 0; });
    }
    return hash.map((word) => word.toString(HEX_RADIX).padStart(HEX_WORD_WIDTH, '0')).join('');
  }

  const calculatePartChecksum = (content) => calculateSha256Hex(JSON.stringify(content));

  function createPartLoader({ base, document }) {
    const entries = new Map();
    const listeners = new Set();
    let listLoad = null;

    const stateOf = (name) => {
      const entry = entries.get(name);
      return entry ? { state: entry.state, reason: entry.reason } : { state: PART_STATE.idle, reason: null };
    };
    const announce = (name) => listeners.forEach((listener) => { listener({ name, ...stateOf(name) }); });
    const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

    // puts a script tag in and answers with why it did not load, or null when it did
    const loadScript = (file) => new Promise((resolve) => {
      const tag = document.createElement('script');
      tag.src = base + file;
      tag.async = true;
      tag.onload = () => { tag.remove(); resolve(null); };
      tag.onerror = () => { tag.remove(); resolve(`${base}${file} did not load`); };
      document.head.appendChild(tag);
    });

    // the list is loaded once and shared by every part waiting for it; a failed one is asked for again by the next load
    function loadList() {
      if (listLoad) return listLoad;
      listLoad = (async () => {
        partsDeclared = null;
        const reason = await loadScript(PART_LIST_SCRIPT);
        const declared = partsDeclared;
        partsDeclared = null;
        const failure = reason || (Array.isArray(declared) ? null : `${base}${PART_LIST_SCRIPT} declared no list`);
        if (failure) listLoad = null;
        return failure ? { reason: failure } : { items: declared };
      })();
      return listLoad;
    }

    const finishPartLoad = (entry, change) => {
      Object.assign(entry, change);
      announce(entry.name);
      return entry.state === PART_STATE.ready
        ? { state: PART_STATE.ready, name: entry.name, content: entry.content }
        : { state: PART_STATE.failed, name: entry.name, reason: entry.reason };
    };
    const fail = (entry, reason) => finishPartLoad(entry, { state: PART_STATE.failed, reason, content: null });

    async function loadAndVerifyPart(entry) {
      const { name } = entry;
      const list = await loadList();
      if (list.reason) return fail(entry, `${name}: ${list.reason}`);
      const item = list.items.find((candidate) => candidate && candidate.name === name);
      if (!item) return fail(entry, `${name}: not in the list of parts`);
      if (typeof item.file !== 'string' || typeof item.checksum !== 'string') return fail(entry, `${name}: its entry in the list has no file or no checksum`);
      partsRegistered.delete(name);
      const reason = await loadScript(item.file);
      if (reason) return fail(entry, `${name}: ${reason}`);
      if (!partsRegistered.has(name)) return fail(entry, `${name}: its script registered nothing under that name`);
      const content = partsRegistered.get(name);
      partsRegistered.delete(name);
      const checksum = calculatePartChecksum(content);
      if (checksum !== item.checksum) return fail(entry, `${name}: its checksum ${checksum} is not the list's ${item.checksum}`);
      return finishPartLoad(entry, { state: PART_STATE.ready, reason: null, content });
    }

    function startPartLoad(name) {
      const entry = { name, state: PART_STATE.loading, reason: null, content: null, promise: null };
      entries.set(name, entry);
      announce(name);
      entry.promise = loadAndVerifyPart(entry).catch((err) => fail(entry, `${name}: ${err.message}`));
      return entry.promise;
    }
    const load = (name) => (entries.has(name) ? entries.get(name).promise : startPartLoad(name));
    const retry = (name) => (entries.has(name) && entries.get(name).state !== PART_STATE.failed ? entries.get(name).promise : startPartLoad(name));

    return { base, load, retry, stateOf, subscribe };
  }

  let partLoader = null;
  window.CTales ??= {};
  window.CTales.parts = {
    register(name, content) {
      if (typeof name !== 'string' || content === undefined) throw new Error('CTales.parts.register: a name and a content are needed');
      partsRegistered.set(name, content);
    },
    declare(items) { partsDeclared = items; },
    checksumOf: calculatePartChecksum,
    start({ base }) {
      if (typeof base !== 'string' || (base !== '' && !base.endsWith('/'))) throw new Error('CTales.parts.start: base is the parts folder, ending in "/"');
      if (partLoader && partLoader.base !== base) throw new Error(`CTales.parts.start: started at ${partLoader.base}, not ${base}`);
      partLoader = partLoader || createPartLoader({ base, document });
      return partLoader;
    },
  };
