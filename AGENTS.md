# Repository Rules

## 24 MiB Maximum File Size Rule (Permanent)
- Every file in the repository and in the build output (`dist`) must be **24 MiB (25,165,824 bytes) or smaller**. Cloudflare's hosting limit is 25 MiB, so this leaves a small safety margin.
- Existing files of 24 MiB or smaller are fine. Do not replace, split, or downgrade them just to make them smaller.
- Before adding or upgrading any package, model, wasm, font, or other asset, check its file sizes. If any file that would ship is larger than 24 MiB, **STOP**, report it to the user, and suggest a smaller option.
- After the size guard script exists, run it before reporting any task as done.
- This 24 MiB rule overrides any different size threshold mentioned elsewhere.
