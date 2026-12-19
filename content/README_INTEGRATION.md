# SystemV Extensive Course Content Pack (`v2.0.0`) — Frontend Integration Guide

## Contents Overview
- **8 Modules · 40 Deep Lessons** (`data/modules_index.json` + lazy-loadable `data/modules/m01..m08.json`)
- **240 Unique Interview-Grade MCQs** (`data/quizzes_bank.json`, 4-option, balanced answer indices `0..3`, IEEE 1800-2023 explanations)
- **32 Graded Arena Quests** (`data/arena_quests.json`: 16 RTL Design Quests + 16 DV & Bug Hunt Quests with 32 seeded RTL bug mutants)
- **24 Real `.sv` Lab Files** (`labs/starter/*.sv` scaffolded `// TODO` + `labs/solutions/*.sv` verified golden solutions)
- **9 Dense Study Cheat Sheets** (`study_guides/*.md` + `data/cheatsheets.json`)
- **5 Pre-Computed Waveform Presets** (`data/waveforms.json`) & **AI Tutor Grounding KB** (`data/ai_tutor_kb.json`)

## Drop-In Wiring for `/home/civo/SystemV`
1. Extract `SystemV_course_content.zip` into `/home/civo/SystemV/content/` (or directly into `/home/civo/SystemV/` so `data/`, `labs/`, and `study_guides/` sit beside `index.html`).
2. In your frontend (`index.html` or Next.js):
   - Fetch `data/modules_index.json` on **Courses** tab load to render the 8 module cards.
   - Lazy-fetch `data/modules/m0X_*.json` when a learner clicks a module card (keeps memory low on 4 GB student laptops).
   - Fetch `data/arena_quests.json` to populate **Arena** (`RTL Design Quests` & `DV & Bug Hunt` tracks) and fetch `labs/starter/<lab_file>` into the Step 2 code editor.
   - Fetch `data/quizzes_bank.json` for module practice exams & timed interview drills.
   - Fetch `data/cheatsheets.json` to add a **Cheat Sheets** reader inside Courses/Profile, and `data/ai_tutor_kb.json` to ground the top-right **SystemV AI** drawer.
