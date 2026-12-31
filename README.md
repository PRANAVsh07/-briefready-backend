<div align="center">

# BriefReady

### From messy client requests to briefs freelancers can actually work with.

BriefReady helps freelancers turn unstructured project requests into clear, evidence-backed briefs using AI-assisted analysis and a guided completion workflow.

<br />

![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![AI](https://img.shields.io/badge/AI-Groq-orange)
![Tests](https://img.shields.io/badge/Tests-Jest%20%7C%20Supertest-C21325?logo=jest&logoColor=white)

</div>

---

## The idea

Client requests are often incomplete, ambiguous, or scattered across messages. Freelancers need to understand the actual scope before they can confidently plan or quote a project.

**BriefReady bridges that gap.**

- **Understand the request** — AI identifies requirements, ambiguities, deliverables, and questions that still need answers.
- **Keep the freelancer in control** — review and approve the analysis before moving forward.
- **Fill in what's missing** — a guided step helps record answers or mark information as unresolved.
- **Create a usable brief** — generate a structured brief while keeping the source of each answer visible.

> AI helps organise the information. It does not replace the freelancer's judgement or pretend missing details are confirmed.

## How it works

```mermaid
flowchart TD
    A["Client request"] --> B["AI analysis"]
    B --> C["Freelancer reviews"]
    C --> D["Approve analysis"]
    D --> E["Guided brief completion"]
    E --> F["Generate final brief"]
    F --> G["Manage brief"]
    style A fill:#eef2ff,stroke:#6366f1,color:#1e1b4b
    style G fill:#ecfdf5,stroke:#10b981,color:#064e3b
```

## What it includes

| Capability | What it does |
| --- | --- |
| **Authentication** | Freelancer registration, login, and protected routes |
| **AI analysis** | Extracts requirements, ambiguities, deliverables, and clarification questions |
| **Review & approval** | Saves analysis, supports regeneration, and records approval |
| **Guided completion** | Captures freelancer answers and preserves unresolved items |
| **Final brief generation** | Creates a structured brief from approved analysis and completion data |
| **Brief management** | Create, view, edit drafts, submit for review, approve, and delete briefs |

**V1 is freelancer-focused.** Client accounts and in-app client responses are not part of this release; freelancers communicate with clients outside BriefReady.

---

## Built with

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 22+ |
| API | Express 5 |
| Database | MongoDB + Mongoose |
| Validation | Zod |
| Authentication | JWT + bcrypt |
| AI provider | Groq API |
| Testing | Jest + Supertest |
| CI | GitHub Actions |

## Get started

### Requirements

- Node.js 22 or newer
- MongoDB (local or hosted)
- A Groq API key

### 1. Get the code

```bash
git clone https://github.com/PRANAVsh07/-briefready-backend.git
cd -briefready-backend
npm ci
```

### 2. Configure your environment

Copy the example file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Then add your values to `.env`:

| Variable | Required | Description |
| --- | :---: | --- |
| `PORT` | No | API port. Defaults to `5000`. |
| `NODE_ENV` | No | Set to `development` locally and `production` when hosted. |
| `MONGODB_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Private random secret, at least 32 characters. |
| `GROQ_API_KEY` | Yes | API key used by the backend to call Groq. |
| `GROQ_MODEL` | No | Model name. Defaults to `openai/gpt-oss-20b`. |
| `CORS_ORIGINS` | Production | Comma-separated list of allowed frontend origins. |

**Keep secrets private.** Never commit `.env`, expose the Groq key in frontend code, or share your JWT secret.

### 3. Start the server

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The API starts on `http://localhost:5000` by default. The server connects to MongoDB before accepting requests.

### 4. Check the API

```http
GET http://localhost:5000/api/health
```

The health endpoint returns **200** when the database is connected and **503** when it is unavailable.

---

## API at a glance

All endpoints are prefixed with `/api`.

<details>
<summary><strong>Authentication</strong></summary>

| Method | Endpoint | Description | Access |
| --- | --- | --- | --- |
| POST | `/auth/register` | Create an account | Public |
| POST | `/auth/login` | Log in | Public |
| GET | `/auth/me` | Get the current user | Protected |

</details>

<details>
<summary><strong>AI analysis</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/ai/analyze` | Create an analysis or regenerate an existing one |
| GET | `/ai/analyses/:analysisId` | Retrieve a saved analysis |
| POST | `/ai/analyses/:analysisId/approve` | Approve an analysis |

</details>

<details>
<summary><strong>Guided completion</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/completions/:analysisId` | Start or retrieve the completion stage |
| GET | `/completions/:analysisId` | Get saved completion answers |
| PATCH | `/completions/:analysisId` | Update answers and completion status |
| POST | `/completions/:analysisId/generate-brief` | Generate the final brief |

</details>

<details>
<summary><strong>Brief management</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/briefs` | List the freelancer's briefs |
| POST | `/briefs` | Create a manual brief |
| GET | `/briefs/:id` | Retrieve a brief |
| PATCH | `/briefs/:id` | Update a draft brief |
| POST | `/briefs/:id/submit` | Submit a brief for review |
| POST | `/briefs/:id/approve` | Approve a brief |
| DELETE | `/briefs/:id` | Delete a brief |

</details>

<details>
<summary><strong>Health</strong></summary>

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Check API and database readiness |

</details>

### Authentication

Protected endpoints expect the JWT returned by registration or login:

```http
Authorization: Bearer <your_token>
```

### Example: create an analysis

```http
POST /api/ai/analyze
Content-Type: application/json
Authorization: Bearer <your_token>
```

```json
{
  "originalRequest": "Build an e-commerce website with product listings and online payments."
}
```

To regenerate an existing analysis, send its `analysisId`. The backend reuses the original request saved with that analysis:

```json
{
  "analysisId": "YOUR_ANALYSIS_ID"
}
```

---

## Development

### Run the test suite

```bash
npm test -- --runInBand
```

The automated tests use mocked Groq responses, so a live Groq API call is not needed to run the test suite.

### Continuous integration

GitHub Actions runs the test suite on pushes to `feature/brief-lifecycle` and can also be started manually.

### CORS configuration

In development, the API allows `http://localhost:3000` and `http://localhost:5173` by default.

For a hosted frontend, set `CORS_ORIGINS` to the exact origin or comma-separated origins that should be allowed. Requests without an `Origin` header are supported.

---

## Project structure

```text
src/
├── config/         # Database and application configuration
├── controllers/    # HTTP request handlers
├── middlewares/    # Authentication, validation, errors, rate limits
├── models/         # Mongoose data models
├── routes/         # API route definitions
├── schemas/        # Zod request and AI-output schemas
├── services/       # Business logic and Groq integration
└── utils/          # Shared utilities
tests/              # Unit and integration tests
.github/workflows/  # CI configuration
```

## Important notes

- Groq is the only LLM provider in V1; there is no paid-provider fallback.
- AI-generated content is validated before it is saved.
- Analysis, completion, and brief records are scoped to their owner.
- Regeneration does not create a new analysis record, and approved analyses cannot be regenerated.
- Freelancer-provided answers remain labelled as awaiting client confirmation.
- The authentication rate limiter uses in-memory storage. Its counters are per application instance.

---

<div align="center">

**BriefReady** · Turning unclear requests into clearer project starts.

</div>
