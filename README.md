<p align="center">
  <img src="docs/banner.png" alt="UGC Video Studio" width="100%">
</p>

<p align="center">
  <b>UGC Video Studio turns a product description into a short UGC-style ad video with voiceover and subtitles.</b> A local web dashboard drives fal.ai video models, shows a cost estimate before every run and tracks each production from queue to finished video.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-3D5C48?style=for-the-badge&logo=nodedotjs&logoColor=F6F4EF">
  <img src="https://img.shields.io/badge/Express-3D5C48?style=for-the-badge&logo=express&logoColor=F6F4EF">
  <img src="https://img.shields.io/badge/JavaScript-3D5C48?style=for-the-badge&logo=javascript&logoColor=F6F4EF">
  <img src="https://img.shields.io/badge/fal.ai-3D5C48?style=for-the-badge&logoColor=F6F4EF">
  <img src="https://img.shields.io/badge/Claude_Code-3D5C48?style=for-the-badge&logo=anthropic&logoColor=F6F4EF">
</p>

---

## Features

- **Six video languages** — Turkish (default), English, German, French, Spanish and Arabic (Gulf dialect, Cairo subtitle font). The language list lives in a single file, `mini-app/config/languages.json`.
- **Bilingual dashboard** — the interface switches between Turkish and English.
- **Quality levels** — Economy, Standard and Premium use Veo 3.1 (Lite / Fast / Standard); videos longer than 8 seconds use Seedance 2.0 Fast.
- **Eight UGC styles** — honest confession, excited discovery, problem–solution, street interview, luxury, comedy, expert advice and before–after.
- **People and product images** — save a person's photo once, then merge it with a product image into a start frame before generating the video.
- **Spoken line when you write none** — if the dialogue field is empty, the prompt asks for one short, clearly pronounced sentence built from the product and its key benefit.
- **Automatic subtitles** — added in a separate step after generation, in the video's language.
- **Cost estimate** — shown before each production; paid steps are never started silently.
- **Production tracker and history** — a stage view (queue, generation, subtitles, ready) plus a gallery of all past productions.
- **Readable errors** — fal.ai rejections are parsed into plain messages (content rejection vs. invalid input), unsupported video lengths are refused before any request is sent, and oversized uploads return a JSON error.
- **Demo mode** — open `http://localhost:3000/?demo=1` to see every state with fake data and no API calls.

## Screenshots

<p align="center">
  <img src="docs/screenshots/01-create.png" width="48%">
  <img src="docs/screenshots/02-progress.png" width="48%">
</p>
<p align="center">
  <img src="docs/screenshots/03-videos.png" width="48%">
  <img src="docs/screenshots/04-people.png" width="48%">
</p>

All screenshots were taken in demo mode (`?demo=1`), so the data shown is fake.

## How It Works

You fill in a product name, a key benefit and an optional dialogue, pick a person, a language, a style, a length and a quality level, and the dashboard shows the estimated cost. If you attached a product image, it is first merged with the chosen person's photo into a single start frame. The backend then checks the requested length, picks the video model from the quality level, builds the prompt and submits the request to fal.ai. A background poller checks the job until the video is ready, then sends it to an automatic subtitle step. The finished video appears in the tracker and in the gallery. Jobs, including the prompt that was sent, and saved people are stored as local JSON files, and the API key is read from a `.env` file that never leaves your machine.

## Setup

```bash
git clone https://github.com/emirhanoktay/ugc-video-studio.git
cd ugc-video-studio/mini-app
npm install
```

Copy `mini-app/.env.example` to `.env` in the **project root** (the folder that contains `mini-app/`) and add your fal.ai key as `FAL_KEY`. `FAL_ADMIN_KEY` (balance display) and `PORT` are optional. Then start the server:

```bash
npm start
```

Open `http://localhost:3000`. The free unit tests run with:

```bash
node --test test/payload.test.js test/upload-errors.test.js test/prompt.test.js
```

## Limitations

- This is a local prototype for one user, not a hosted service.
- Videos longer than 8 seconds are currently locked to Turkish.
- Cost estimates are verified for Veo Lite, Veo Fast, auto-subtitle and image merging. Seedance Fast image-to-video (about $0.24 per second) comes from a single measured run; Seedance text-to-video reuses that value and Premium is not verified.
- Each language was checked with a small number of paid test generations. The template sentences used for German, French, Spanish and Arabic when no dialogue is given have not been reviewed by native speakers.
- Every generation is billed by fal.ai; keep an eye on your balance.

## Contact

<p align="center">
  <a href="https://www.linkedin.com/in/emirhanoktay"><img src="https://img.shields.io/badge/LinkedIn-3D5C48?style=for-the-badge&logo=linkedin&logoColor=F6F4EF"></a>
  <a href="https://instagram.com/emirhannoktayy"><img src="https://img.shields.io/badge/Instagram-3D5C48?style=for-the-badge&logo=instagram&logoColor=F6F4EF"></a>
  <a href="mailto:emirhanoktayy1@gmail.com"><img src="https://img.shields.io/badge/Gmail-3D5C48?style=for-the-badge&logo=gmail&logoColor=F6F4EF"></a>
</p>
