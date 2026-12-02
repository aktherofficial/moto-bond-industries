const call = async (path, method = 'GET', body) => {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed. Check the server is running.');
  return d;
};
export const api = { get: p => call(p), post: (p, b) => call(p, 'POST', b), put: (p, b) => call(p, 'PUT', b), patch: (p, b) => call(p, 'PATCH', b), del: p => call(p, 'DELETE') };