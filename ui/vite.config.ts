import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import {renderDashboard} from './dashboard.ts';

export default defineConfig({
  plugins: [{
    name: 'tabby-receipts',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace('<!-- recorded-receipts -->', renderDashboard)
    }
  }],
  build: {
    rolldownOptions: {
      input: {
        dashboard: fileURLToPath(new URL('./dashboard.html', import.meta.url)),
        home: fileURLToPath(new URL('./index.html', import.meta.url)),
        chat: fileURLToPath(new URL('./chat.html', import.meta.url))
      }
    }
  }
});
