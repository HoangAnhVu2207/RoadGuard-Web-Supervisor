import {supervisorPreviewConfig} from '../tools/supervisor-capabilities.mjs';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.status(403).setHeader('Content-Type', 'application/problem+json');
    return res.end(JSON.stringify({
      type: 'about:blank',
      status: 403,
      code: 'preview_operation_denied',
      title: 'Thao tác chưa được mở trong môi trường này.',
    }));
  }
  const readOnly = process.env.RG_SUP_READ_ONLY === 'true';
  const config = supervisorPreviewConfig('ubuntu', false, readOnly);
  res.status(200).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(config));
}
