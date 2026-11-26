# blasthip — Blender models for Roblox games

A static portfolio site. No build step: every file here is served as is.

## Run it locally

The page uses JavaScript modules, so it must be served over http (opening `index.html` by double-click won't load the 3D viewer):

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Host it on Render

This repo has a `render.yaml`, so Render sets it up for you:

1. In the Render Dashboard: **New → Blueprint**, connect GitHub and pick this repository.
2. Render reads `render.yaml` and creates a static site named `portfolio` (no build step, published from the repo root). Click **Apply**.
3. It goes live at `https://portfolio-xxxx.onrender.com`. Every push to `main` redeploys it.

Without the Blueprint: **New → Static Site**, pick the repo, leave the build command as `echo "No build step"` and set the publish directory to `.`.

## Host it on GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository: **Settings → Pages → Build and deployment → Deploy from a branch**, pick `main` and `/ (root)`, then **Save**.
3. The site appears at `https://<your-username>.github.io/<repo-name>/` within a minute or two.

Any static host works the same way (Netlify, Cloudflare Pages, Vercel: point it at the folder, no build command).

## What's where

| Path | What it is |
|---|---|
| `index.html` | The page: copy, layout and page styles |
| `assets/viewer.js` | The 3D viewer in the "What I model" section: categories, arrows, drag to turn |
| `assets/models/*.json` | Each model as glTF (JSON with the mesh data embedded), exported from the .blend files |
| `assets/posters/*.jpg` | A still of each model, shown until its 3D view has loaded |
| `assets/work/*.jpg` | Renders for the hero, the work grid, the process steps, the request form and the footer |
| `assets/three/` | three.js 0.160.0, bundled so the site needs no CDN |
| `assets/*.css`, `assets/*.js`, other `assets/` folders | Layout, type, motion and the word-highlight moment |

## Add or change a model in the viewer

1. Export it from Blender as glTF (`.glb` is fine on your own host).
2. Put it in `assets/models/`, and a still in `assets/posters/` with the same name.
3. Add it to the `MODELS` list at the top of `assets/viewer.js`, e.g. `['mytruck', 'My truck']`.

If you use `.glb` files, change the `fetchModel` function in `viewer.js` to simply `return (await fetch(\`assets/models/${id}.glb\`)).arrayBuffer();` — the `.json` packing was only needed for the Claude artifact host.

## Still to change

- The about text in the `#about` section is a first draft: edit it in `index.html`.
- The request form sends to `hello@blasthip.example`: put your real address in `index.html`, or point the form at a service such as Formspree.
- Check the lines about how you work: "Priced per model from your brief", "I reply by email with a quote", and the three process steps.
