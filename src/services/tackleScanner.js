export async function scanTackleImage(imageDataUrl, { prompt = '' } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      items: [],
      status: 'offline',
      message: 'You are offline — enter the item details below to save it to your tacklebox.',
    };
  }

  try {
    const res = await fetch('/api/scan-tackle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageDataUrl, prompt: prompt || undefined }),
    });

    if (res.status === 404 || res.status === 405 || res.status === 501) {
      return {
        items: [],
        status: 'unconfigured',
        message:
          'Auto-scan endpoint (/api/scan-tackle) is not configured yet. Fill in the details below to save.',
      };
    }

    if (!res.ok) {
      return {
        items: [],
        status: 'error',
        message: `Scan service returned ${res.status}. You can still enter details manually below.`,
      };
    }

    const data = await res.json();
    const rawItems = Array.isArray(data?.items) ? data.items : [];
    return {
      items: rawItems,
      status: 'ok',
      message: rawItems.length
        ? `Detected ${rawItems.length} item${rawItems.length === 1 ? '' : 's'}. Review and confirm below.`
        : 'No label text detected. Enter the details below to save.',
    };
  } catch (_) {
    return {
      items: [],
      status: 'unconfigured',
      message:
        'Could not reach /api/scan-tackle. Enter the item details below to save it to your tacklebox.',
    };
  }
}
