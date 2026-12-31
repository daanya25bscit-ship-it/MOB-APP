# DrillEdu — Disaster Management & Preparedness App

A clean, mobile-first disaster management and preparedness application built with HTML, CSS, JavaScript, a zero-dependency Node.js backend, and SQLite (`node:sqlite`).

## Features
- **Responsive Dashboard** (`index.html`): Blue, white, and light grey theme with readiness score ring, quick search bar, disaster category cards, safety information, learning materials, quiz access, and emergency SOS modal.
- **Disaster Information Guides** (`disaster.html?topic=...`): Detailed, easy-to-read guides for **Flood**, **Earthquake**, **Fire**, **Cyclone**, and **Landslide** with simple explanations, causes, effects & response efforts, prevention methods, and preparedness steps.
- **Interactive Drills & Safety Tips**: Guided step-by-step emergency drills with a live timer, plus color-coded **Before / During / After** safety instructions.
- **School Safety Drills** (`school-drills.html`): Preparedness, evacuation awareness, and teacher guidance.
- **Emergency Information** (`emergency.html`): Verified 24×7 helplines (`112`, `1078`, `101`, `108`, `100`, `1091`, `1098`, `139`) and official safety resource links (NDMA, IMD, NDRF, WHO, IFRC).
- **Interactive Quiz**: 6 multiple-choice questions (4 options each) with final score summary, correct answers, and explanations.
- **Live Search**: Searches across disasters, drills, safety tips, prevention methods, and educational guides with highlighted results.
- **Authentication & Profile** (`login.html`, `register.html`, `profile.html`): Secure registration, login, show/hide password, forgot password prompt, profile view/edit, and logout with route protection.
- **About Us & Contact Us** (`about-contact.html`): App mission and validated enquiry form.

## Backend & Database
- **Server**: `server.js` (Node.js built-in `http`, `fs`, `path`, `crypto`, `node:sqlite`)
- **Database**: `db.js` → `data/drilledu.db` (tables: `users`, `disasters`, `quiz_questions`, `quiz_results`)
- **Security**: Salted `crypto.scryptSync` password hashing, `crypto.timingSafeEqual` verification, and `HttpOnly; SameSite=Strict` session cookies.

### API Endpoints
- `POST /api/register`, `POST /api/login`, `POST /api/logout`
- `GET /api/me`, `PUT /api/profile`
- `GET /api/disasters`, `GET /api/disasters/:id`
- `GET /api/quiz`, `POST /api/quiz/submit`
- `GET /api/search?q=<keyword>`

## Run Locally
```powershell
node c:\MOBILE-APP\drilledu\server.js
```
Open `http://localhost:3000` in your browser.

## Build an Android APK
The frontend is mobile-ready with `manifest.json` and can be wrapped into an Android APK using **Capacitor** (requires Android Studio and npm):

```powershell
cd c:\MOBILE-APP\drilledu
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init DrillEdu com.drilledu.app --web-dir .
npx cap add android
npx cap sync
npx cap open android
```
In Android Studio, select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

> Note: Existing workspace files (`main.cpp`, `greatest/`) were kept untouched.
