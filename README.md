# BriefReady Backend

BriefReady helps freelancers turn unstructured client requests into clear, evidence-backed project briefs. The backend provides authentication, AI-assisted request analysis, guided completion, and final brief management.

## Tech stack

- Node.js (22 or newer recommended)
- Express 5
- MongoDB with Mongoose
- Groq API for AI analysis and brief generation
- JWT authentication
- Jest and Supertest

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

- `MONGODB_URI`: MongoDB connection string.
- `JWT_SECRET`: random secret of at least 32 characters.
- `GROQ_API_KEY`: your Groq API key.
- `GROQ_MODEL`: model name; defaults to `openai/gpt-oss-20b`.
- `CORS_ORIGINS`: comma-separated allowed frontend origins.

Never commit your real `.env` file or API keys.

### 3. Run the API

Development:

```bash
npm run dev
```

Production:

```bash
npm start
```

The API listens on port `5000` by default. Set `PORT` to override it. The server connects to MongoDB before accepting requests.

## Main API routes

All routes are prefixed with `/api`.

| Method | Route | Purpose | Authentication |
| --- | --- | --- | --- |
| GET | `/health` | API and database readiness | No |
| POST | `/auth/register` | Register a freelancer | No |
| POST | `/auth/login` | Log in | No |
| GET | `/auth/me` | Get the current user | Yes |
| POST | `/ai/analyze` | Analyse a client request | Yes |
| GET | `/ai/analyses/:analysisId` | Retrieve an analysis | Yes |
| POST | `/ai/analyses/:analysisId/approve` | Approve an analysis | Yes |
| POST | `/completions/:analysisId` | Start guided brief completion | Yes |
| GET | `/completions/:analysisId` | Retrieve completion answers | Yes |
| PATCH | `/completions/:analysisId` | Update completion answers | Yes |
| POST | `/completions/:analysisId/generate-brief` | Generate the final brief | Yes |
| GET | `/briefs` | List the freelancer's briefs | Yes |
| POST | `/briefs` | Create a brief | Yes |
| GET | `/briefs/:id` | Retrieve a brief | Yes |
| PATCH | `/briefs/:id` | Update a draft brief | Yes |
| POST | `/briefs/:id/submit` | Submit a brief for review | Yes |
| POST | `/briefs/:id/approve` | Approve a brief | Yes |
| DELETE | `/briefs/:id` | Delete a brief | Yes |

Protected routes require the JWT returned during registration or login, sent as a Bearer token in the `Authorization` header.

## Product workflow

1. Freelancer registers or logs in.
2. Freelancer submits the client's original request for AI analysis.
3. Freelancer reviews and approves the analysis.
4. Freelancer completes the guided questions, answering what they can and marking unresolved items.
5. BriefReady generates a final brief while preserving which information came from the client and which answers were supplied by the freelancer.
6. Freelancer manages the resulting brief.

BriefReady does not provide client accounts in V1. Freelancers communicate with clients outside the application.

## CORS

In development, the API allows `http://localhost:3000` and `http://localhost:5173` by default.

In production, configure `CORS_ORIGINS` with the exact frontend origin(s), separated by commas. Requests without an `Origin` header (such as server-to-server requests) are supported.

## Tests

Run the complete Jest suite:

```bash
npm test -- --runInBand
```

Groq calls are mocked in automated tests; a live Groq API key is not required to run the test suite.

## Deployment notes

- Set `NODE_ENV=production`.
- Configure `MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, and `CORS_ORIGINS` in the hosting provider's environment settings.
- Use a strong, private JWT secret and never expose the Groq key to the frontend.
- The health endpoint returns HTTP 200 when MongoDB is connected and HTTP 503 when it is not.
- The authentication rate limiter currently uses in-memory storage. It is suitable for a single application instance; multiple instances will have separate counters.
