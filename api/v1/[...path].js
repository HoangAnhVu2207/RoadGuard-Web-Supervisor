import {allowsWrite, supervisorPreviewConfig} from '../../tools/supervisor-capabilities.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

const cookieNames = new Map(['Session', 'Renewal', 'Csrf'].map(suffix =>
  ['__Host-RoadGuardSup' + suffix, '__Host-RoadGuard' + suffix]));
const previewNames = new Map(Array.from(cookieNames, ([local, backend]) => [backend, local]));

function renameCookies(values, names) {
  return values.flatMap(value => {
    const separator = value.indexOf('=');
    const name = names.get(value.slice(0, separator));
    return separator > 0 && name ? [name + value.slice(separator)] : [];
  });
}

function sendProblem(res, status, code, title) {
  res.status(status);
  res.setHeader('Content-Type', 'application/problem+json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({type: 'about:blank', status, code, title}));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const readOnly = process.env.RG_SUP_READ_ONLY === 'true';
  const cfg = supervisorPreviewConfig('ubuntu', false, readOnly);
  const rawUrl = req.url || '/api/v1/';
  const pathOnly = rawUrl.split('?', 1)[0];

  if (req.method !== 'GET' && req.method !== 'HEAD' && !allowsWrite(cfg.capabilities, req.method, pathOnly)) {
    return sendProblem(res, 403, 'preview_operation_denied', 'Thao tác chưa được mở trong môi trường này.');
  }

  const upstreamBase = (process.env.RG_UPSTREAM_URL || 'https://roadguardsystem.tail79aea8.ts.net').replace(/\/+$/, '');
  const targetUrl = `${upstreamBase}${rawUrl}`;

  const forwardHeaders = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (
      lower === 'host' ||
      lower === 'connection' ||
      lower === 'content-length' ||
      lower === 'cookie' ||
      lower === 'authorization' ||
      lower.startsWith('x-vercel-') ||
      lower.startsWith('x-forwarded-')
    ) continue;
    if (Array.isArray(value)) forwardHeaders.set(key, value.join(', '));
    else if (value !== undefined) forwardHeaders.set(key, value);
  }

  const incomingCookies = (req.headers.cookie || '').split(';').map(v => v.trim()).filter(Boolean);
  const renamedCookies = renameCookies(incomingCookies, cookieNames);
  if (renamedCookies.length) forwardHeaders.set('cookie', renamedCookies.join('; '));

  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await readBody(req);
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: body && body.length > 0 ? body : undefined,
      redirect: 'manual',
    });

    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === 'set-cookie' || lower === 'content-encoding' || lower === 'transfer-encoding' || lower === 'connection') return;
      res.setHeader(key, value);
    });

    const rawSetCookies = typeof upstream.headers.getSetCookie === 'function'
      ? upstream.headers.getSetCookie()
      : (upstream.headers.get('set-cookie') ? [upstream.headers.get('set-cookie')] : []);
    const mappedSetCookies = renameCookies(rawSetCookies, previewNames);
    if (mappedSetCookies.length) {
      res.setHeader('set-cookie', mappedSetCookies);
    }

    const arrayBuf = await upstream.arrayBuffer();
    res.end(Buffer.from(arrayBuf));
  } catch {
    return sendProblem(
      res,
      502,
      'preview_upstream_unavailable',
      'Không kết nối được API RoadGuard từ Vercel. Hãy bật Tailscale Funnel hoặc cấu hình biến môi trường RG_UPSTREAM_URL trên Vercel.'
    );
  }
}
