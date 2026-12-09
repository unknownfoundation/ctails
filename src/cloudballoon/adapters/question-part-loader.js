  // Reuse a checked part across setup requests, not an unchecked response.
  const loader = window.CTales.parts.start({ base: 'parts/' });
  const decodedAreas = new Map();
  async function readArea(id, retry) {
    if (decodedAreas.has(id)) return decodedAreas.get(id);
    const result = await (retry ? loader.retry(id) : loader.load(id));
    if (result.state !== 'ready') throw new Error(result.reason);
    const part = await readGzipJson(result.content);
    checkQuizArea(part,id);
    decodedAreas.set(id, part);
    return part;
  }
