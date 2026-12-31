# BriefReady API Integration Guide

Frontend handoff for the `feature/brief-lifecycle` backend branch.

> Base path: `/api`  
> Local default: `http://localhost:5000/api`  
> Authentication: JWT Bearer token  
> Content type: `application/json`

This guide describes the API contract from the current backend source. The frontend should use the actual response data and preserve the workflow states described below.

## 1. Connect to the backend

Configure the API base URL in the frontend environment, for example:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Use a single API client for requests. For protected endpoints, send:

```http
Authorization: Bearer <token>
Content-Type: application/json
```

Do not put the Groq API key or database credentials in the frontend. The browser communicates only with this backend.

## 2. Common response and error handling

Most successful endpoints return:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

Some read endpoints omit `message`. Always read the relevant value inside `data`, such as `data.user`, `data.analysis`, `data.completion`, `data.brief`, or `data.briefs`.

Validation errors use this general shape:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "originalRequest", "message": "Required" }
  ]
}
```

Other errors generally use:

```json
{ "success": false, "message": "Error description" }
```

Handle at least these HTTP statuses:
- `400`: invalid request or validation failure.
- `401`: missing/invalid/expired authentication.
- `404`: resource not found (including resources not owned by the signed-in user).
- `409`: workflow transition is not allowed or a duplicate/conflicting state.
- `502`: invalid response from the AI provider.
- `503`: service/database unavailable.

Show useful messages to the user; do not silently swallow errors. If an authenticated request returns 401, clear the invalid session and route to login.

## 3. Authentication

All authentication routes are under `/auth`.

### Register

`POST /auth/register` — public.

Request:

```json
{
  "name": "Aarav Sharma",
  "email": "aarav@example.com",
  "password": "at-least-8-characters"
}
```

Validation: name 2–80 characters, valid email, password 8–72 characters.

Success: HTTP 201.

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": "USER_ID",
      "name": "Aarav Sharma",
      "email": "aarav@example.com"
    },
    "token": "JWT_TOKEN"
  }
}
```

### Login

`POST /auth/login` — public.

Request:

```json
{
  "email": "aarav@example.com",
  "password": "at-least-8-characters"
}
```

Success: HTTP 200. Response data contains `user` and `token`, in the same shape as registration.

### Current user

`GET /auth/me` — protected.

Success:

```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user": {
      "id": "USER_ID",
      "name": "Aarav Sharma",
      "email": "aarav@example.com"
    }
  }
}
```

## 4. AI analysis

All routes below are protected and use the `/ai` prefix.

### Create an analysis

`POST /ai/analyze`

Request:

```json
{
  "originalRequest": "I need an e-commerce website with product listings, a cart, and online payments."
}
```

The original request must contain 10–10,000 characters.

Success: HTTP 200.

```json
{
  "success": true,
  "message": "Request analyzed successfully",
  "data": {
    "analysisId": "ANALYSIS_ID",
    "analysis": {
      "summary": "Structured summary of the client's request",
      "requirements": [
        {
          "text": "The website must support online payments",
          "status": "confirmed",
          "evidence": "The client explicitly requested online payments",
          "reason": null,
          "impact": null
        }
      ],
      "ambiguities": [
        {
          "text": "The payment provider is not specified",
          "evidence": "The client requested online payments",
          "reason": "No payment provider was named",
          "impact": "The integration approach is not yet determined"
        }
      ],
      "deliverables": ["E-commerce website"],
      "clarificationQuestions": [
        {
          "question": "Which payment provider should be integrated?",
          "priority": "high"
        }
      ]
    }
  }
}
```

The example values above are illustrative. Render the returned data rather than hardcoding these examples.

Requirement status values:
- `confirmed`
- `unclear`
- `missing`

Clarification priority values:
- `high`
- `medium`
- `low`

A requirement contains `text`, `status`, `evidence`, `reason`, and `impact`. Nullable fields may be `null`. Missing requirements must have null evidence.

### Retrieve a saved analysis

`GET /ai/analyses/:analysisId`

Success:

```json
{
  "success": true,
  "message": "Analysis retrieved successfully",
  "data": {
    "analysis": {
      "_id": "ANALYSIS_ID",
      "originalRequest": "Original client request",
      "summary": "Analysis summary",
      "requirements": [],
      "ambiguities": [],
      "deliverables": [],
      "clarificationQuestions": [],
      "status": "pending_review",
      "approvedAt": null,
      "approvedBy": null
    }
  }
}
```

The saved document also has normal Mongoose timestamps and may contain additional persisted fields. Use its `_id` as the analysis ID.

### Regenerate an analysis

`POST /ai/analyze`

The request schema accepts an `analysisId` without an `originalRequest`:

```json
{ "analysisId": "ANALYSIS_ID" }
```

**Current implementation caveat:** the current `ai-analysis.service.js` calls its original-request validation before checking `analysisId`. As written, an ID-only regeneration request can fail validation even though the route schema accepts it. Until the backend service is corrected and verified, the frontend should not rely on ID-only regeneration. This needs a backend fix; do not work around it by inventing a new analysis ID or creating a second project. The intended behavior is to regenerate the same unapproved analysis from its saved original request, preserving the previous analysis if generation fails.

An approved analysis cannot be regenerated (HTTP 409).

### Approve an analysis

`POST /ai/analyses/:analysisId/approve`

No request body is required.

Success:

```json
{
  "success": true,
  "message": "Analysis approved successfully",
  "data": {
    "analysis": {
      "_id": "ANALYSIS_ID",
      "status": "approved",
      "approvedAt": "2026-12-31T10:00:00.000Z",
      "approvedBy": "USER_ID"
    }
  }
}
```

Only an analysis in `pending_review` can be approved. On success, move the UI to the guided completion stage. Do not show regeneration as an available action after approval.

## 5. Guided brief completion

All routes are protected and use the `/completions` prefix. Completion is a separate resource linked to the analysis.

### Start or retrieve completion

`POST /completions/:analysisId`

No request body is required. The analysis must already be approved. This endpoint creates the completion resource if it does not exist, or returns the existing one.

Success: HTTP 201.

```json
{
  "success": true,
  "message": "Brief completion is ready",
  "data": {
    "completion": {
      "_id": "COMPLETION_ID",
      "analysis": "ANALYSIS_ID",
      "owner": "USER_ID",
      "items": [
        {
          "_id": "ITEM_ID",
          "question": "Which payment provider should be integrated?",
          "inputType": "text",
          "options": [],
          "answer": null,
          "answerStatus": "unresolved",
          "source": "freelancer_provided",
          "confirmationStatus": "awaiting_client_confirmation"
        }
      ],
      "status": "in_progress"
    }
  }
}
```

The backend builds completion items from clarification questions and requirements that are not confirmed. Each item has its own `_id`; use this as `itemId` when updating it.

### Get completion

`GET /completions/:analysisId`

Success:

```json
{
  "success": true,
  "data": {
    "completion": {
      "_id": "COMPLETION_ID",
      "analysis": "ANALYSIS_ID",
      "items": [],
      "status": "in_progress"
    }
  }
}
```

Call this when reopening or refreshing the completion screen so previously saved answers are restored.

### Update answers and completion status

`PATCH /completions/:analysisId`

Request example:

```json
{
  "items": [
    {
      "itemId": "ITEM_ID",
      "answer": "Use Stripe",
      "answerStatus": "answered"
    },
    {
      "itemId": "ANOTHER_ITEM_ID",
      "answer": null,
      "answerStatus": "unresolved"
    }
  ],
  "status": "in_progress"
}
```

Rules:
- Each item update must contain a valid `itemId` and at least `answer` or `answerStatus`.
- Answer text can be up to 5,000 characters.
- `answerStatus` is `answered` or `unresolved`.
- An answered item must have a non-empty answer.
- An unresolved item must have no answer; setting it unresolved clears an existing answer.
- Completion status is `in_progress` or `completed`.
- Send only fields being changed. The endpoint supports partial updates.

Success:

```json
{
  "success": true,
  "message": "Brief completion saved",
  "data": { "completion": {} }
}
```

The returned completion is the updated saved resource.

### Generate the final brief

`POST /completions/:analysisId/generate-brief`

No request body is required.

Preconditions:
- Analysis must be approved.
- Completion resource must exist.
- Completion status must be `completed`.

Success: HTTP 201.

```json
{
  "success": true,
  "message": "Final brief generated successfully",
  "data": {
    "brief": {
      "_id": "BRIEF_ID",
      "sourceAnalysis": "ANALYSIS_ID",
      "title": "E-commerce Website",
      "originalRequest": "Original client request",
      "summary": "Final brief summary",
      "scope": { "included": [], "excluded": [] },
      "deliverables": [],
      "requirements": [],
      "ambiguities": [],
      "clarificationQuestions": [],
      "completionAnswers": [],
      "constraints": [],
      "timeline": null,
      "budget": null,
      "status": "draft"
    }
  }
}
```

The backend validates the AI-generated output before saving it. It preserves freelancer answers and unresolved items with their provenance/confirmation status. Calling generation again for the same source analysis returns the already-created brief rather than creating another one.

**Frontend note:** save the returned brief `_id`; use it for all subsequent brief-management actions.

## 6. Brief management

All routes are protected and use the `/briefs` prefix.

### List briefs

`GET /briefs`

Success:

```json
{
  "success": true,
  "data": { "briefs": [] }
}
```

The list is scoped to the authenticated freelancer and sorted by most recently updated.

### Get one brief

`GET /briefs/:id`

Success:

```json
{
  "success": true,
  "data": { "brief": {} }
}
```

### Create a manual brief

`POST /briefs`

Use this when the freelancer creates a brief without the AI-analysis workflow.

Request:

```json
{
  "title": "Portfolio Website",
  "originalRequest": "I need a portfolio website to showcase my work and contact details.",
  "summary": "A portfolio website showcasing projects and contact information.",
  "scope": {
    "included": ["Responsive portfolio pages"],
    "excluded": []
  },
  "deliverables": ["Portfolio website"],
  "requirements": [],
  "ambiguities": [],
  "clarificationQuestions": [],
  "constraints": [],
  "timeline": null,
  "budget": null
}
```

Required: title (3–160 chars), originalRequest (10–20,000 chars), summary (10–5,000 chars). Other listed collections have defaults and may be omitted. Success: HTTP 201, response contains `data.brief`.

### Update a draft brief

`PATCH /briefs/:id`

Only briefs with status `draft` can be edited. Only send fields being changed. Editable fields include:
- `title`
- `summary`
- `scope.included` and/or `scope.excluded`
- `deliverables`
- `ambiguities`
- `clarificationQuestions`
- `constraints`
- `timeline`
- `budget`

The update schema is strict: do not send `originalRequest`, `requirements`, `sourceAnalysis`, `owner`, `status`, or other unsupported fields.

Example:

```json
{
  "title": "Updated Portfolio Website",
  "timeline": "4 weeks",
  "budget": "₹25,000"
}
```

### Submit a brief for review

`POST /briefs/:id/submit`

No request body. Valid transition: `draft` → `under_review`.

### Approve a brief

`POST /briefs/:id/approve`

No request body. Valid transition: `under_review` → `approved`.

### Delete a brief

`DELETE /briefs/:id`

No request body. Success:

```json
{
  "success": true,
  "message": "Brief deleted successfully"
}
```

## 7. Health check

`GET /health`

Full local URL: `http://localhost:5000/api/health`.

Returns HTTP 200 when the database is connected and HTTP 503 when it is not. Use it for a connection/status indicator, not as a substitute for handling errors on normal API calls.

## 8. Recommended frontend workflow

1. Register or log in; retain the returned token and user.
2. Call `GET /auth/me` when restoring an existing session.
3. Load `GET /briefs` for the dashboard.
4. Submit the client's message to `POST /ai/analyze`.
5. Display the returned analysis and its evidence, requirement status, ambiguities, deliverables, and question priorities.
6. Allow regeneration while analysis is pending review (after the ID-only regeneration backend caveat above is fixed).
7. Approve using `POST /ai/analyses/:analysisId/approve`.
8. Start completion using `POST /completions/:analysisId`.
9. Load and save completion using GET/PATCH. Persist progress and restore it when the user returns.
10. When the freelancer explicitly marks the completion status as completed, call the generate-brief endpoint.
11. Display the saved brief and use its `_id` for list/get/edit/submit/approve/delete operations.

## 9. UX and implementation requirements

- Build a centralized API client with a configurable base URL and shared auth header.
- Keep analysis, completion, and brief as distinct frontend data/resources.
- Use backend IDs; do not identify records by array position or display text.
- Render arrays dynamically; do not assume the AI returns a fixed number of requirements or questions.
- Show loading, empty, success, and error states for every API-driven screen.
- Disable actions while requests are pending to avoid accidental duplicate submissions.
- Respect server-side state transitions and show a helpful message for HTTP 409.
- Preserve the distinction between freelancer-provided answers and information awaiting client confirmation.
- Do not imply that the client has confirmed freelancer-entered answers. Client accounts and in-app client replies are not part of V1.
- Never expose secrets or call Groq directly from the browser.

## 10. Endpoint checklist

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | No | Register |
| POST | `/auth/login` | No | Login |
| GET | `/auth/me` | Yes | Current user |
| POST | `/ai/analyze` | Yes | Create/regenerate analysis |
| GET | `/ai/analyses/:analysisId` | Yes | Get analysis |
| POST | `/ai/analyses/:analysisId/approve` | Yes | Approve analysis |
| POST | `/completions/:analysisId` | Yes | Start/get completion |
| GET | `/completions/:analysisId` | Yes | Get completion |
| PATCH | `/completions/:analysisId` | Yes | Update completion |
| POST | `/completions/:analysisId/generate-brief` | Yes | Generate final brief |
| POST | `/briefs` | Yes | Create manual brief |
| GET | `/briefs` | Yes | List briefs |
| GET | `/briefs/:id` | Yes | Get brief |
| PATCH | `/briefs/:id` | Yes | Update draft |
| POST | `/briefs/:id/submit` | Yes | Submit for review |
| POST | `/briefs/:id/approve` | Yes | Approve brief |
| DELETE | `/briefs/:id` | Yes | Delete brief |
| GET | `/health` | No | Health check |

---

## Source of truth

This guide is a frontend integration aid. If an example differs from the live backend response, the route, validation schema, controller, service, and tests on `feature/brief-lifecycle` are authoritative. The regeneration caveat above is explicitly called out because the current service implementation and request schema do not yet agree.
