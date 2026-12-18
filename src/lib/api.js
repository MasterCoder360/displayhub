export async function requestJson(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      signal: options.signal,
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new Error('Could not reach the DisplayHub server. Check your connection.');
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    throw new Error((body && body.error) || 'Something went wrong. Please try again.');
  }
  return body;
}

export function getSurahs(signal) {
  return requestJson('/api/surahs', { signal });
}

export function getSurah(number, signal) {
  return requestJson(`/api/surahs/${Number(number)}`, { signal });
}
