# Grind — v2 Architecture Spec

> A personal student OS. Track your diet, organize course materials,
> chat with your documents, generate quizzes, and track learning goals.
> Built for one user (you), self-hosted, fully owned.

---

## 1. Vision

| Property | Value |
|---|---|
| Version | 2.0 |
| Type | Personal productivity platform |
| Users | Single user (private, no signup flow needed) |
| Platforms | Mobile (Android) + Web |
| Hosting | Self-hosted on existing DigitalOcean VPS |

---

## 2. Feature Modules

### 2.1 Diet tracker
- Log meals by searching OpenFoodFacts API or manually
- Auto-calculate calories from portion size + kcal/100g
- Log daily weight
- View calorie progress toward daily goal
- Weight trend chart (last 14 days)
- Configurable daily calorie goal, start weight, target weight

### 2.2 Course materials
- Upload PDFs, PowerPoint slides, and text notes per course
- Organize files under courses and topics
- Files stored in RustFS (S3-compatible)
- File metadata (name, size, type, upload date) stored in PostgreSQL
- View/download uploaded files from mobile and web

### 2.3 LLM chat (NotebookLM-style)
- Chat with your uploaded course materials
- RAG pipeline: parse → chunk → store chunks in DB → retrieve on query
- Context-aware: LLM only sees chunks relevant to the question
- Conversation history persisted per session
- Powered by OpenAI GPT-4o

### 2.4 Quiz generation
- Auto-generate multiple choice or open questions from a course or file
- Quiz results saved and reviewable
- Powered by OpenAI GPT-4o with structured output (JSON mode)

### 2.5 Learning tracker
- Create learning goals (e.g. "Master DSA")
- Add topics under each goal
- Mark topics as todo / in_progress / done
- Daily study log (minutes studied, topics worked on)
- Streak tracking (consecutive days with study activity)

---

## 3. Tech Stack

### 3.1 Monorepo structure

```
grind/
├── apps/
│   ├── mobile/          ← React Native + Expo SDK 56
│   ├── web/             ← React 19 + Vite
│   └── api/             ← FastAPI (Python 3.12)
├── packages/
│   └── types/           ← Shared TypeScript types (API contracts)
├── turbo.json
├── package.json         ← workspace root
└── docker-compose.yml   ← full stack local dev
```

### 3.2 Mobile (apps/mobile)

| Property | Value |
|---|---|
| Framework | React Native 0.85 + Expo SDK 56 |
| Router | Expo Router (file-based) |
| Styling | StyleSheet (no Tailwind) |
| State | React Context + useReducer |
| Storage | No AsyncStorage in v2 — all data synced from API |
| HTTP | axios with JWT interceptor + refresh token logic |
| Icons | @expo/vector-icons (Feather) |
| Charts | react-native-svg |
| Build | EAS Build (local, arm64-v8a only) |

### 3.3 Web (apps/web)

| Property | Value |
|---|---|
| Framework | React 19 + Vite |
| Styling | Tailwind CSS v4 |
| Router | React Router v7 |
| State | React Context + useReducer |
| HTTP | axios with JWT interceptor + refresh token logic |
| Icons | Lucide React |
| Charts | Recharts |

### 3.4 API (apps/api)

| Property | Value |
|---|---|
| Framework | FastAPI (Python 3.12) |
| Package manager | uv |
| ORM | SQLAlchemy 2.0 (async) |
| Migrations | Alembic |
| Auth | JWT access token (15min) + refresh token (7 days) |
| Password hashing | passlib (bcrypt) |
| File storage client | boto3 (S3-compatible, points to RustFS) |
| PDF parsing | PyMuPDF (fitz) |
| PPTX parsing | python-pptx |
| LLM | openai Python SDK (GPT-4o) |
| Validation | Pydantic v2 |
| CORS | fastapi.middleware.cors |
| Server | Uvicorn |

### 3.5 Infrastructure

| Service | Tool | Notes |
|---|---|---|
| Database | PostgreSQL 16 | Docker container |
| File storage | RustFS | Docker container, Apache 2.0, S3-compatible |
| Reverse proxy | Nginx + Traefik | HTTPS via Let's Encrypt |
| Deployment | Dokploy | Existing VPS setup |
| Container | Docker + docker-compose | All services containerized |
| VPS | DigitalOcean | Existing server |

---

## 4. Authentication

Single-user system. No registration flow — credentials seeded via env vars or a one-time setup script.

### 4.1 Flow

```
POST /auth/login  { email, password }
  → returns { access_token, refresh_token }

POST /auth/refresh  { refresh_token }
  → returns { access_token, refresh_token }

POST /auth/logout
  → invalidates refresh token in DB
```

### 4.2 Token strategy

| Token | Expiry | Storage (mobile) | Storage (web) |
|---|---|---|---|
| Access token | 15 minutes | Memory (React Context) | Memory (React Context) |
| Refresh token | 7 days | SecureStore (Expo) | httpOnly cookie |

### 4.3 Axios interceptor logic (both mobile and web)

1. Attach `Authorization: Bearer <access_token>` to every request
2. On 401 response → call `POST /auth/refresh` automatically
3. On refresh success → retry the original request
4. On refresh failure → clear tokens, redirect to login

---

## 5. Database Schema

### 5.1 users
```
id            UUID PRIMARY KEY
email         VARCHAR UNIQUE NOT NULL
password_hash VARCHAR NOT NULL
created_at    TIMESTAMP DEFAULT now()
```

### 5.2 refresh_tokens
```
id            UUID PRIMARY KEY
user_id       UUID FK → users.id
token_hash    VARCHAR NOT NULL
expires_at    TIMESTAMP NOT NULL
revoked       BOOLEAN DEFAULT false
created_at    TIMESTAMP DEFAULT now()
```

### 5.3 diet_settings
```
id                  UUID PRIMARY KEY
user_id             UUID FK → users.id UNIQUE
daily_calorie_goal  INTEGER DEFAULT 2600
start_weight        NUMERIC(5,2)
target_weight       NUMERIC(5,2)
updated_at          TIMESTAMP DEFAULT now()
```

### 5.4 meal_entries
```
id                UUID PRIMARY KEY
user_id           UUID FK → users.id
name              VARCHAR NOT NULL
calories          INTEGER NOT NULL
meal_type         ENUM (breakfast, lunch, dinner, snack)
portion_grams     NUMERIC(6,1)
calories_per_100g NUMERIC(6,1)
source            ENUM (api, manual)
off_id            VARCHAR         ← OpenFoodFacts product id
logged_at         DATE NOT NULL   ← date the meal was eaten
created_at        TIMESTAMP DEFAULT now()
```

### 5.5 weight_entries
```
id          UUID PRIMARY KEY
user_id     UUID FK → users.id
weight      NUMERIC(5,2) NOT NULL
note        TEXT
logged_at   DATE NOT NULL UNIQUE per user
created_at  TIMESTAMP DEFAULT now()
```

### 5.6 courses
```
id          UUID PRIMARY KEY
user_id     UUID FK → users.id
name        VARCHAR NOT NULL
description TEXT
color       VARCHAR             ← hex color for UI
created_at  TIMESTAMP DEFAULT now()
```

### 5.7 course_files
```
id           UUID PRIMARY KEY
course_id    UUID FK → courses.id
user_id      UUID FK → users.id
name         VARCHAR NOT NULL
file_type    ENUM (pdf, pptx, txt)
storage_key  VARCHAR NOT NULL    ← RustFS object key
size_bytes   INTEGER
parsed       BOOLEAN DEFAULT false
created_at   TIMESTAMP DEFAULT now()
```

### 5.8 document_chunks
```
id          UUID PRIMARY KEY
file_id     UUID FK → course_files.id
course_id   UUID FK → courses.id
content     TEXT NOT NULL        ← parsed text chunk
chunk_index INTEGER NOT NULL     ← order within file
created_at  TIMESTAMP DEFAULT now()
```

### 5.9 chat_sessions
```
id          UUID PRIMARY KEY
user_id     UUID FK → users.id
course_id   UUID FK → courses.id (nullable — can be global)
title       VARCHAR
created_at  TIMESTAMP DEFAULT now()
```

### 5.10 chat_messages
```
id          UUID PRIMARY KEY
session_id  UUID FK → chat_sessions.id
role        ENUM (user, assistant)
content     TEXT NOT NULL
created_at  TIMESTAMP DEFAULT now()
```

### 5.11 quizzes
```
id          UUID PRIMARY KEY
user_id     UUID FK → users.id
course_id   UUID FK → courses.id
title       VARCHAR NOT NULL
created_at  TIMESTAMP DEFAULT now()
```

### 5.12 quiz_questions
```
id              UUID PRIMARY KEY
quiz_id         UUID FK → quizzes.id
question        TEXT NOT NULL
options         JSONB            ← array of strings for MCQ
correct_answer  VARCHAR NOT NULL
question_type   ENUM (mcq, open)
```

### 5.13 quiz_attempts
```
id           UUID PRIMARY KEY
quiz_id      UUID FK → quizzes.id
user_id      UUID FK → users.id
score        INTEGER
total        INTEGER
completed_at TIMESTAMP DEFAULT now()
```

### 5.14 goals
```
id          UUID PRIMARY KEY
user_id     UUID FK → users.id
title       VARCHAR NOT NULL
category    ENUM (dsa, os, web, algorithms, other)
deadline    DATE
created_at  TIMESTAMP DEFAULT now()
```

### 5.15 topics
```
id            UUID PRIMARY KEY
goal_id       UUID FK → goals.id
user_id       UUID FK → users.id
title         VARCHAR NOT NULL
status        ENUM (todo, in_progress, done)
notes         TEXT
completed_at  TIMESTAMP
created_at    TIMESTAMP DEFAULT now()
```

### 5.16 study_logs
```
id                 UUID PRIMARY KEY
user_id            UUID FK → users.id
date               DATE NOT NULL UNIQUE per user
minutes_studied    INTEGER DEFAULT 0
topics_worked_on   UUID[]          ← array of topic ids
created_at         TIMESTAMP DEFAULT now()
```

---

## 6. API Routes

### Auth
```
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
```

### Diet
```
GET    /diet/settings
PUT    /diet/settings
GET    /diet/meals?date=YYYY-MM-DD
POST   /diet/meals
DELETE /diet/meals/{id}
GET    /diet/weight?days=14
POST   /diet/weight
```

### Courses
```
GET    /courses
POST   /courses
GET    /courses/{id}
PUT    /courses/{id}
DELETE /courses/{id}
GET    /courses/{id}/files
POST   /courses/{id}/files        ← multipart upload
DELETE /courses/{id}/files/{fid}
GET    /courses/{id}/files/{fid}/download
```

### LLM Chat
```
GET    /chat/sessions
POST   /chat/sessions
GET    /chat/sessions/{id}/messages
POST   /chat/sessions/{id}/messages   ← sends message, streams response
DELETE /chat/sessions/{id}
```

### Quiz
```
GET    /quizzes
POST   /quizzes/generate    ← { course_id, file_id?, num_questions }
GET    /quizzes/{id}
POST   /quizzes/{id}/attempt
GET    /quizzes/{id}/attempts
```

### Learning
```
GET    /goals
POST   /goals
PUT    /goals/{id}
DELETE /goals/{id}
GET    /goals/{id}/topics
POST   /goals/{id}/topics
PUT    /topics/{id}
DELETE /topics/{id}
GET    /study-logs?days=7
POST   /study-logs
```

---

## 7. RAG Pipeline (LLM Chat)

```
Upload file
  └─► Store raw file in RustFS
  └─► Parse text:
        PDF  → PyMuPDF (fitz.open)
        PPTX → python-pptx (slide text extraction)
        TXT  → direct read
  └─► Chunk text (500 tokens, 50 token overlap)
  └─► Store chunks in document_chunks table
  └─► Mark course_files.parsed = true

User sends message in chat session
  └─► Retrieve top-K relevant chunks from document_chunks
        (simple keyword/trigram search via PostgreSQL pg_trgm)
  └─► Build prompt:
        system: "You are a study assistant. Answer using the context below."
        context: top-K chunks joined
        history: last 10 messages from chat_messages
        user: current message
  └─► Stream response from GPT-4o
  └─► Save user message + assistant response to chat_messages
```

> Note: Using PostgreSQL pg_trgm for retrieval (no vector DB needed).
> Simple, fast, zero extra infrastructure. Can upgrade to pgvector later.

---

## 8. File Parsing Strategy

| Type | Library | What gets extracted |
|---|---|---|
| PDF | PyMuPDF (fitz) | All text per page, page number preserved |
| PPTX | python-pptx | Text from every shape per slide, slide number preserved |
| TXT | built-in | Raw content |

Chunks are split at ~500 tokens with 50-token overlap to preserve context across chunk boundaries.

---

## 9. Project Structure

### apps/api

```
apps/api/
├── pyproject.toml
├── .env.example
├── alembic/
│   ├── env.py
│   └── versions/
├── app/
│   ├── main.py              ← FastAPI app init, CORS, routers
│   ├── config.py            ← settings from env vars (pydantic-settings)
│   ├── database.py          ← SQLAlchemy async engine + session
│   ├── dependencies.py      ← get_db, get_current_user
│   ├── models/              ← SQLAlchemy ORM models
│   │   ├── user.py
│   │   ├── diet.py
│   │   ├── course.py
│   │   ├── chat.py
│   │   ├── quiz.py
│   │   └── learning.py
│   ├── schemas/             ← Pydantic request/response schemas
│   │   ├── auth.py
│   │   ├── diet.py
│   │   ├── course.py
│   │   ├── chat.py
│   │   ├── quiz.py
│   │   └── learning.py
│   ├── routers/             ← FastAPI routers
│   │   ├── auth.py
│   │   ├── diet.py
│   │   ├── courses.py
│   │   ├── chat.py
│   │   ├── quiz.py
│   │   └── learning.py
│   └── services/            ← Business logic
│       ├── auth.py
│       ├── storage.py       ← RustFS / boto3 wrapper
│       ├── parser.py        ← PDF + PPTX text extraction
│       ├── chunker.py       ← text chunking logic
│       ├── retriever.py     ← pg_trgm chunk retrieval
│       └── llm.py           ← OpenAI GPT-4o calls
```

### apps/mobile

```
apps/mobile/
├── src/
│   ├── app/
│   │   ├── _layout.tsx
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx
│   │   │   ├── index.tsx       ← Home
│   │   │   ├── diet.tsx
│   │   │   ├── courses.tsx
│   │   │   ├── learn.tsx
│   │   │   └── profile.tsx
│   │   ├── log-meal.tsx        ← modal
│   │   ├── chat/[sessionId].tsx
│   │   └── quiz/[quizId].tsx
│   ├── components/
│   │   ├── diet/
│   │   ├── courses/
│   │   ├── chat/
│   │   ├── quiz/
│   │   ├── learning/
│   │   └── shared/
│   ├── services/
│   │   └── api.ts              ← axios instance + interceptors
│   ├── context/
│   │   └── AuthContext.tsx
│   └── constants/
│       └── tokens.ts
```

### apps/web

```
apps/web/
├── src/
│   ├── pages/
│   │   ├── Home.tsx
│   │   ├── Diet.tsx
│   │   ├── Courses.tsx
│   │   ├── Chat.tsx
│   │   ├── Quiz.tsx
│   │   └── Learn.tsx
│   ├── components/
│   ├── services/
│   │   └── api.ts
│   ├── context/
│   │   └── AuthContext.tsx
│   └── main.tsx
```

---

## 10. Docker Compose (docker-compose.yml)

```yaml
services:
  api:
    build: ./apps/api
    ports: ["8000:8000"]
    env_file: ./apps/api/.env
    depends_on: [db, rustfs]

  db:
    image: postgres:16
    environment:
      POSTGRES_DB: grind
      POSTGRES_USER: grind
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data

  rustfs:
    image: rustfs/rustfs:latest
    ports: ["9000:9000", "9001:9001"]
    environment:
      RUSTFS_ROOT_USER: ${RUSTFS_USER}
      RUSTFS_ROOT_PASSWORD: ${RUSTFS_PASSWORD}
    volumes:
      - rustfsdata:/data

volumes:
  pgdata:
  rustfsdata:
```

---

## 11. Environment Variables (apps/api/.env.example)

```env
# Database
DATABASE_URL=postgresql+asyncpg://grind:password@db:5432/grind

# Auth
SECRET_KEY=your-secret-key-here
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

# RustFS (S3-compatible)
S3_ENDPOINT=http://rustfs:9000
S3_ACCESS_KEY=your_access_key
S3_SECRET_KEY=your_secret_key
S3_BUCKET=grind-files

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o

# App
APP_ENV=production
CORS_ORIGINS=http://localhost:5173,https://yourdomain.com
```

---

## 12. Build Order (v2 development plan)

| Phase | What to build | Why |
|---|---|---|
| 1 | API: auth + user setup | Everything else needs auth |
| 2 | API: diet module | Port v1 logic to backend |
| 3 | Mobile: auth + diet screens | Replace AsyncStorage with API calls |
| 4 | API: courses + file upload | Foundation for LLM chat |
| 5 | API: RAG pipeline (parse → chunk → retrieve) | Core LLM feature |
| 6 | API: LLM chat | Depends on RAG pipeline |
| 7 | Mobile: courses + chat screens | |
| 8 | API + Mobile: quiz generation | Builds on chat + courses |
| 9 | API + Mobile: learning tracker | |
| 10 | Web app | Mirror of mobile, same API |

---

## 13. Key Design Decisions

| Decision | Choice | Reason |
|---|---|---|
| Single user | No multi-tenancy | Personal tool, simpler schema |
| No vector DB | pg_trgm for retrieval | Zero extra infra, good enough for personal use |
| RustFS over MinIO | Apache 2.0 license | No licensing concerns |
| uv over pip | Faster, lockfile-based | Already familiar from llm2sh |
| Monorepo | Turborepo workspaces | Shared types, one git history |
| SQLAlchemy async | asyncpg driver | Non-blocking I/O for file parsing + LLM calls |
| Streaming chat | SSE (Server-Sent Events) | Real-time LLM response on both mobile and web |
| JWT in memory | Not in localStorage | XSS protection on web |
| Refresh in httpOnly cookie | Web only | CSRF-safe on web |
| Refresh in SecureStore | Mobile only | Expo secure storage |
