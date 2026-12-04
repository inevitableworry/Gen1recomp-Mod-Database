# Deployment

The site deploys as a Cloudflare Worker with static assets. Run `npm run deploy` after refreshing the catalog.

## Custom domain

The production hostname is `pokmn.orosapp.us`. It is configured in `wrangler.jsonc` as:

```json
"routes": [
  {
    "pattern": "pokmn.orosapp.us",
    "custom_domain": true,
    "zone_name": "orosapp.us"
  }
]
```
