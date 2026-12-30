# Aurum Interiors website

A 10-page React website with a Node/Express API, MongoDB storage and two AI features:

- **AI project summaries.** Each project page can explain itself for clients or for designers.
- **Chatbot.** An "Ask Aurum" button on every page. It answers questions about packages, prices, process and projects, works out estimates from an area, and links to the right page.
- **Smart contact form.** Visitors write a rough message, the AI turns it into a clear enquiry and shows the questions the studio will probably ask.

Pages: Home, About, Services, Projects (with a page per project), Pricing, Process, Blog (with a page per post), FAQ, Get your estimate (plus a 404 page).

> The text, projects and photos come from the studio's existing website (auruminteriors.in), and the package prices from the studio price sheet. A few blog posts are demo posts (they say so in `client/src/data/blog.js`). Get your manager's approval before publishing.

## Folder layout

```
aurum-interiors/
  client/   React + Vite website
  server/   Express API (contact form, AI endpoints)
  scripts/  helper script
```

## Run it on your computer

You need Node.js 18 or newer (nodejs.org).

**1. Start the API** (terminal 1)

```
cd server
npm install
copy .env.example .env      (Mac/Linux: cp .env.example .env)
npm start
```

It runs on http://localhost:5000. With no keys set it still works: enquiries are saved to `server/storage/enquiries.jsonl` and the AI features return standard text.

**2. Start the website** (terminal 2)

```
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Turn on the real AI

1. Create an API key at console.anthropic.com.
2. Open `server/.env` and set `ANTHROPIC_API_KEY=your-key`.
3. Restart the API. The start-up line should say `AI: live`.

The key stays on the server and is never sent to the browser. The API limits requests per visitor to control cost. Set a spending limit in your Anthropic account as well.

## Use MongoDB

1. Create a free cluster at mongodb.com/atlas and copy the connection string.
2. Put it in `server/.env` as `MONGODB_URI=...`.
3. Restart. The start-up line should say `Storage: MongoDB connected`.

## Edit the content

| What | File |
|---|---|
| Studio city, email, phone | `client/src/data/site.js` |
| Services, process steps, FAQ, "why Aurum" list | `client/src/data/content.js` |
| Package prices and what each includes (Pricing page) | `client/src/data/packages.js` |
| Blog posts | `client/src/data/blog.js` |
| Logo (header and footer) | `client/public/logo.svg` and `logo-light.svg`: replace with the official files, same names |
| Projects and their photos | `client/src/data/projects.json`, then run `node scripts/sync-projects.mjs` from the main folder. Fields such as area, year and style are optional and are hidden when empty. |

## Photos

There are three kinds of photos, and the site labels each one honestly:

1. **Project photos** (from the old website): loaded from the old site's address. If one cannot load, it is hidden (or a drawn room is shown), so nothing looks broken. Click any photo to open the viewer (arrows, Esc and captions work).
2. **Inspiration photos** (free stock from Pexels): on the Services page, under each project ("More ideas like this") and as covers of some blog posts. They are labelled "not Aurum projects". Edit them in `client/src/data/inspiration.js`.
3. **Illustrations from the original posts**: kept as the last photo of the matching project and as a blog cover, labelled "Illustration from the original website".

### Make the project photos your own copies, sharper

Run these on your computer (they need internet), from the main folder:

```
node scripts/download-photos.mjs      saves each photo (the full-size original when the old site has one)
cd scripts && npm install             one time only
node enhance-photos.mjs               fixes rotation, evens out brightness, adds slight colour and sharpness, saves small WebP files
cd .. && node scripts/sync-projects.mjs
```

The enhancer keeps your untouched originals in `client/public/photos-original`. Only use photos your company owns.

## Client reviews slider

The sliding reviews right after the home page hero come from `reviews` in `client/src/data/content.js`. The quotes there are the parts of each review that could be read from the old site, so paste the full original text over them. The slider moves by itself, pauses on hover, on focus and with the Pause button, and starts paused for visitors who use "reduce motion".

## The chatbot (AI agent)

With `ANTHROPIC_API_KEY` set, the chatbot is a tool-using agent. It decides what to do and calls tools on the server:

| Tool | What it does |
|---|---|
| `get_estimate` | Calculates package totals for an area (the model never does price maths itself) |
| `get_package_details`, `compare_packages` | Reads package specifications from your data |
| `search_projects`, `search_knowledge` | Finds projects, FAQ answers, stages, inclusions, blog posts |
| `suggest_link` | Shows a button to a page on the site |
| `draft_enquiry` | Prepares an estimate request from the chat |

Safety: the agent can only **prepare** a request. The visitor sees a card with the details and must press **Send to Aurum team**; only then does the website submit it through the normal enquiry endpoint (same validation, rate limit and spam check as the form). The agent has no way to send, edit or delete anything on its own, it stops after 6 tool steps, and visitor text is always treated as data.

Without a key it runs in "Quick answers mode": rule-based answers, no tools, no request drafting.

The studio facts live in `server/content/knowledge.json`. After changing packages, FAQ, services, projects or blog, run this from the main folder:

```
node scripts/sync-projects.mjs
```

Server tests (no API key or database needed; the AI parts use a stand-in): `cd server`, then `npm test`. `npm run lint` checks the code style.

## Uploaded floor plans and photos

Visitors can attach up to 3 files (PDF, JPG, PNG, WebP, 5 MB each) to the estimate form. The server checks the real file contents, renames each file randomly and saves it in `server/storage/uploads/`. These files are not public. The enquiry record lists their stored names.

On Render's free plan the disk is wiped on every deploy, so uploads there are temporary. For a real launch, move them to permanent storage (for example Cloudinary or S3) before relying on them.

## Read the saved enquiries

- MongoDB Atlas: open your cluster, then Browse Collections, then `enquiries`.
- Local file mode: open `server/storage/enquiries.jsonl`.

## Before you share it

- Replace the sample projects, reviews and team roles.
- Fill in `site.js` with the real email and phone.
- Get your manager's approval before publishing the site or sharing screenshots.

## Design studio (`/configurator`)

A browser-only tool (no server needed) built with Three.js. It loads only when someone opens the page. It has four steps, and a **Simple / Studio tools** switch for the studio team.

1. **Layout**: Wall, Room, Door, Window, Erase tools (Measure in Studio mode). Type exact sizes. Upload a floor plan image, set its scale, and let the page trace the walls (beta). Studio mode adds snap size and a wall elevation drawing for any wall.
2. **Furnish**: a searchable library in groups (living, bedroom, dining and work, storage, kitchen and bath, decor, electrical). *Furnish a room for me* places a starter set for the room's type, with lights, fan, AC, sockets and a switch board beside the door. Notes pins let a client write "TV on this wall". Furniture can be locked in place.
3. **Style**: five colour looks (wall, floors and furniture tones in one tap), wall colours, and a row per room for name, type, floor and ceiling (plain or false ceiling with cove light). Day, Evening and Night lighting is in the 3D bar.
4. **Review**: project and client name, the package-based estimate, quantities measured from the drawing, design options (up to five saved versions), print or save as PDF, share link, SVG plan, 3D picture, layout file and *Send this design to Aurum* (fills the contact form with the summary and a 3D picture).

Studio mode also shows a rate column in *Quantities*. **Rates are not pre-filled.** Type your own price list once; it is kept in that browser only (`aurum-configurator-rates`). Quantities are rounded measurements, not a quote.

Code lives in `client/src/configurator/`: `plan.js` (geometry model and cleaning of outside data), `catalog.js` (furniture and room types), `studio.js` (looks and starter furniture), `boq.js` (quantities), `Editor2D.jsx`, `Viewer3D.jsx`, `Elevation.jsx`, `PrintSheet.jsx`, the panels, and `autotrace.js`.

## Look and feel

`client/src/styles/refine.css` is loaded after `global.css` and sets the calm look: warm neutrals, one gold accent, serif headings (Newsreader), sans body (Inter), square-ish corners, one dark band per page. Change the colours in its `:root` block.

## Security

Short version: see `SECURITY.md` for what is protected and what you still have to do yourself. In the code:

- **API** (`server/src`): input checked with zod on every route, body size limits, per-visitor rate limits plus a global one, CORS allow-list (required and https-only in production), strict security headers, no stack traces in responses, request timeouts, a daily cap on AI calls.
- **Uploads**: type decided from the file's bytes, random names, stored outside any public folder, removed again if the enquiry could not be saved.
- **Website** (`client`): no HTML injection points, layouts opened from a file are cleaned before use, and `public/.htaccess` sends the browser security headers when the site runs on Hostinger.
- Packages are kept current: `npm audit` reports 0 known problems in both folders.

## Going live checklist (standalone version)

- Images: the old-site photos were removed. One AI-generated concept image is included (`client/public/photos/ai-living-room.jpg`). Add more by putting files in `client/public/photos/` and listing them under `images` in `client/src/data/projects.json` (then run `node scripts/sync-projects.mjs`). Projects without photos show a drawn room.
- Reviews: the list in `client/src/data/content.js` is empty on purpose, so the slider is hidden. Add only real reviews, with permission.
- Contact details: set your own email, phone and city in `client/src/data/site.js`.
- Deploy: MongoDB Atlas, then Render (root `server`), then Netlify (base `client`, publish `client/dist`, variable `VITE_API_URL`). `client/public/_redirects` is already included. Set `ALLOWED_ORIGINS` on Render to your website's https address.
