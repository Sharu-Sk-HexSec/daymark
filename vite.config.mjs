import {defineConfig} from 'vite';
export default defineConfig({
  base: './',
  build: {
    outDir: 'docs',
    assetsInlineLimit: 50000,
    rolldownOptions: {output:{codeSplitting:{groups:[
      {name:'firestore',test:/@firebase\/firestore/},
      {name:'identity',test:/@firebase\/auth/},
      {name:'react',test:/node_modules\/(react-dom|react|scheduler)\//},
    ]}}}
  }
});
