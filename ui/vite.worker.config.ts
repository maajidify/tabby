import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

export default defineConfig({
  build:{
    target:'es2022',
    outDir:fileURLToPath(new URL('../provider/dist',import.meta.url)),
    emptyOutDir:true,
    lib:{entry:fileURLToPath(new URL('../provider/worker.mjs',import.meta.url)),formats:['es'],fileName:()=>'worker.mjs'},
    rolldownOptions:{output:{codeSplitting:false}}
  }
});
