// Downloading screen images: the plugin only talks to our server, so images are returned as base64.

/** Image as base64, or null if it failed to download or isn't jpg/png */
export async function downloadImage(url: string, label: string): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetch(url);
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !(type.includes("jpeg") || type.includes("jpg") || type.includes("png"))) {
      console.warn(`Image download failed (${response.status}, ${type}): ${label}`);
      return null;
    }
    return Buffer.from(await response.arrayBuffer()).toString("base64");
  } catch (error) {
    console.warn(`Image download failed: ${label}`, error);
    return null;
  }
}

/** Runs tasks at most limit at a time: sources don't like dozens of downloads at once */
export async function inBatches<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
