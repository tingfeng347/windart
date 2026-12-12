import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      output: {
        // Share Three.js between the shelf viewer and the flower studio.
        codeSplitting: { groups: [{ name: 'scene-graph', test: /three\.core\.js$/ }] },
      },
    },
  },
})
