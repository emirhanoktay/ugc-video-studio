# UGC Video Studio

Multi-language UGC ad videos (TR/EN/DE/FR/ES/AR; default: Turkish; Arabic = Gulf dialect, subtitles use the Cairo font) produced from a local web dashboard (UI: TR/EN), powered by fal.ai. Videos longer than 8 s (Seedance) are currently locked to Turkish (see `mini-app/config/languages.json`).
Stack: Node + Express backend (`mini-app/server.js`), vanilla HTML/JS/CSS frontend (`mini-app/public/`), video generation via fal.ai.

## Run

```
cd mini-app && npm install && npm start
```

- URL: http://localhost:3000
- `.env` lives in the project root (not in `mini-app/`); `server.js` reads `../.env`.
- Variables (names only): `FAL_KEY` (required), `FAL_ADMIN_KEY` (optional, balance display), `PORT` (optional, default 3000).

## Structure

- `mini-app/server.js` – backend, API endpoints, fal.ai calls
- `mini-app/public/` – frontend (`index.html`, `app.js`, `styles.css`)
- `mini-app/data/` – local JSON data (jobs, personas); `mini-app/uploads/` – uploaded files
- `ugc-video-studio/` – video production skill (SKILL.md + references)
- `mini-app-builder/` – skill that builds the mini-app
- `dokumanlar/` – guides and example prompts; `docs/` – README images

## Rules

- Code, variable and file names are in English. Explanations to the user are in Turkish.
- The user does not know git: before every git command, explain in one plain Turkish sentence what it does.
- Always ask for approval before any fal.ai call that spends credits (video/image generation).
- Never read, display or commit `.env`.
- Language settings must come from a single config file; no UI text hard-coded in the code.
- Do not break the existing Turkish production flow.
- Ask the user before any `git push`.
- When the last item of a stage is done, ask once: "Aşama bitti, Notion notu alayım mı?" Run the `stage-notes` skill only if the user explicitly says yes. Do not ask after every commit.

## Çalışma kuralları

- Dosya okuma/arama/düzenleme için Bash yerine Read, Grep, Glob, Edit araçlarını kullan; Bash ile cat/grep/sed/python ile dosya okuma-yazma yapma.
- Komutlarda `cd` kullanma; gerekirse mutlak yol ya da `git -C` kullan.
- Ücretli fal.ai çağrısı ve `/api/produce`, kullanıcının açık onayı olmadan her seferinde çalıştırılmaz.
- Kullanıcının git bilgisi yok: her git komutunu sade Türkçe ile açıkla.
