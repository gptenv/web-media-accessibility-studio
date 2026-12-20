# Web Media Accessibility Studio

Review supplied static HTML and WebVTT captions together. Find missing native controls, caption tracks, language and labels, duplicate default tracks, invalid cue timing, overlaps and high reading speeds. Export JSON and CSV findings in a ZIP.

## Use

Open the [production app](https://web-media-accessibility-studio.pages.dev/). The single-page review runs locally in your browser. Supply an absolute page URL, HTML and an optional map of caption URLs to VTT text. Relative track URLs are resolved against the page URL. No URLs are fetched.

The paid API supports up to five pages and 2 MiB per batch for US$30. POST to \`/v1/pack\` for an x402 challenge. GET \`/payments\` for payment options. Stripe checkout requires operator configuration. Manual payments require a delivery arrangement.

The MCP endpoint at \`/mcp\` offers page review, ZIP export and payment information. POST to \`/v1/preview\` for a single-page export.

\`\`\`json
{"pages":[{"url":"https://example.com/demo","html":"<video controls><track kind=\"captions\" src=\"en.vtt\" srclang=\"en\" label=\"English\"></video>","tracks":{"en.vtt":"WEBVTT\n\n00:00.000 --> 00:02.000\nHello."}}]}
\`\`\`

Static analysis cannot verify playback, caption accuracy, custom controls, audio descriptions or compliance. Manually test the published player with keyboard and assistive technology.

## Development

Run \`npm ci\`, \`npm test\` and \`npm run build:pages\`. Deploy the \`pages\` directory with Cloudflare Pages advanced mode. Configure \`STUDIO_STRIPE_SECRET_KEY\` as a server-side secret to enable Stripe checkout. Never commit credentials.

MIT licensed.

Additional MCP tools review standalone VTT captions and compare findings between two page versions. Comparison uses media position and finding details, so reordered media may require manual matching.
