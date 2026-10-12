# Lean

A responsive fitness web app with workout planning, meal logging, recovery tracking, and an AI coach.

This history was reconstructed from local work; dates on reconstructed commits group changes for the import and do not necessarily identify the original work date.

## Local development

Use Node.js 22.16 or later. Run `npm ci --legacy-peer-deps`, then `npm run dev`. Open the landing page and choose Open the web app. Run `npm run ci` to verify the project.

Copy `.env.example` to `.env.local` only if configuring your own Supabase backend. Keep provider and service-role keys on the server. Browser capability varies for camera and voice. Native Android tooling is retained in the original local project; this repository targets the web.
