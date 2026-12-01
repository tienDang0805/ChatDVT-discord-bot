// Bind only the website event endpoint and CV download paths on the public hostname.
const metadata = {
  'X-DVT-Network': 'asOrganization',
  'X-DVT-City': 'city',
  'X-DVT-Region': 'region',
  'X-DVT-Country': 'country',
};

export default {
  async fetch(request, env) {
    const headers = new Headers(request.headers);
    for (const header of ['X-DVT-Edge-Key', 'X-DVT-Verified-Bot', ...Object.keys(metadata)]) headers.delete(header);
    const path = new URL(request.url).pathname;
    if (env.DVT_TRAFFIC_EDGE_SECRET && ['/api/website/events', '/api/website/cv/download', '/downloads/Dang_Van_Tien_CV_Public.pdf'].includes(path)) {
      headers.set('X-DVT-Edge-Key', env.DVT_TRAFFIC_EDGE_SECRET);
      for (const [header, key] of Object.entries(metadata)) {
        const value = request.cf?.[key];
        if (typeof value === 'string' && value.trim() && value.length <= 120) {
          headers.set(header, encodeURIComponent(value));
        }
      }
      if (request.cf?.botManagement?.verifiedBot) headers.set('X-DVT-Verified-Bot', '1');
    }
    return fetch(new Request(request, { headers, redirect: 'manual' }));
  },
};
