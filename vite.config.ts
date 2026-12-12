import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { createWeddingCalendar } from './src/draftCalendarFile.ts'
import { copyDefaults } from './src/draftCopy.ts'
import { invitationCopy } from './src/invitationVariants.ts'

const repository = process.env.GITHUB_REPOSITORY
const basePath = repository ? `/${repository.split('/')[1]}/` : '/mobile-wedding-invitation/'
const siteUrl = process.env.VITE_PUBLIC_SITE_URL || (repository ? `https://${repository.split('/')[0].toLowerCase()}.github.io/${repository.split('/')[1]}/` : 'http://localhost:5173/mobile-wedding-invitation/')

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  base: basePath,
  define: { 'import.meta.env.VITE_PUBLIC_SITE_URL': JSON.stringify(siteUrl) },
  plugins: [react(), {
    name: 'wedding-calendar-file',
    transformIndexHtml(html) { return html.replaceAll('__WEDDING_SITE_URL__', siteUrl) },
    generateBundle() {
      const calendar = createWeddingCalendar(copyDefaults)
      if (calendar) this.emitFile({ type:'asset', fileName:'calendar/wedding.ics', source:calendar })
      for (const variant of ['main', 'a', 'b'] as const) {
        const editionCalendar = createWeddingCalendar(invitationCopy(variant))
        if (editionCalendar) this.emitFile({ type:'asset', fileName:`calendar/wedding-${variant}.ics`, source:editionCalendar })
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        const variant = (['main', 'a', 'b'] as const).find(value => path === `${basePath}calendar/wedding-${value}.ics`)
        if (!variant && path !== `${basePath}calendar/wedding.ics`) return next()
        const calendar = createWeddingCalendar(variant ? invitationCopy(variant) : copyDefaults)
        if (!calendar) { res.statusCode = 404; res.end('예식 일시 미정'); return }
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
        res.end(calendar)
      })
    },
  }],
  build: {
    rollupOptions: {
      input: {
        main: `${projectRoot}index.html`,
        designLab: `${projectRoot}design-lab/index.html`,
        draft: `${projectRoot}draft/index.html`,
        invitationA: `${projectRoot}invitation-a/index.html`,
        invitationB: `${projectRoot}invitation-b/index.html`,
      },
    },
  },
})
