// Bind only the website event endpoint and CV download paths on the public hostname.
export default {
  async fetch(request, env) {
    const headers = new Headers(request.headers);
    for (const header of ['X-DVT-Edge-Key', 'X-DVT-Network', 'X-DVT-Verified-Bot']) headers.delete(header);
    const path = new URL(request.url).pathname;
    if (env.DVT_TRAFFIC_EDGE_SECRET && ['/api/website/events', '/api/website/cv/download', '/downloads/Dang_Van_Tien_CV_Public.pdf'].includes(path)) {
      headers.set('X-DVT-Edge-Key', env.DVT_TRAFFIC_EDGE_SECRET);
      const organization = request.cf?.asOrganization;
      if (typeof organization === 'string' && organization.length <= 120) {
        headers.set('X-DVT-Network', encodeURIComponent(organization));
      }
      if (request.cf?.botManagement?.verifiedBot) headers.set('X-DVT-Verified-Bot', '1');
    }
    return fetch(new Request(request, { headers, redirect: 'manual' }));
  },
};
