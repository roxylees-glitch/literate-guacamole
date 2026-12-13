# Deploying Calibration Swiftly (no Lovable)

Hosts on Cloudflare Workers (free tier is fine).

1. Install Node 20+ then run: npm install --legacy-peer-deps
2. npm run build
3. npx wrangler login
4. Set the three secrets (you will be prompted to paste each value):
   npx wrangler secret put SITE_PASSWORD --config .output/server/wrangler.json
   npx wrangler secret put SESSION_SECRET --config .output/server/wrangler.json
   npx wrangler secret put ANTHROPIC_API_KEY --config .output/server/wrangler.json
   (SESSION_SECRET: any random 32+ characters, e.g. run: openssl rand -base64 48)
   (ANTHROPIC_API_KEY: create at console.anthropic.com)
5. npm run deploy   -> gives you a *.workers.dev address
6. Custom domain: Cloudflare dashboard > Workers > your worker > Settings > Domains.

Local testing: copy .dev.vars.example to .dev.vars, fill it in, run npm run dev.
Changing SITE_PASSWORD later logs everyone out.
