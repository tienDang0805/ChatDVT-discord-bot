import { resolve } from 'path'
import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'

const adminShell: Connect.NextHandleFunction = (req, res, next) => {
  const [path, query] = (req.url || '').split(/\?(.*)/s);
  if (path === '/admin') {
    res.writeHead(302, { Location: '/admin/' + (query ? '?' + query : '') });
    return res.end();
  }
  if (path.startsWith('/admin/') && !/\.[^/]+$/.test(path)) req.url = '/admin/index.html';
  next();
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'control-center-shell',
    configureServer(server) { server.middlewares.use(adminShell); },
    configurePreviewServer(server) { server.middlewares.use(adminShell); },
  }],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin/index.html'),
        gym8D: resolve(__dirname, 'gym8D/index.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/lucide-react')) {
            return 'lucide-icons';
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/downloads/Dang_Van_Tien_CV_Public.pdf': 'http://localhost:3000',
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
