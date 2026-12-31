# BriefReady Frontend API Integration Guide

> **Audience:** Frontend developer  
> **Backend branch:** `feature/brief-lifecycle`  
> **Base path:** `/api`  
> **Status:** V1 API handoff. Use the live response from the backend as the source of truth if an example differs.

This guide explains how to connect the frontend to BriefReady's existing backend. It covers the complete freelancer workflow, endpoint contracts, request payloads, response envelopes, validation rules, and important product constraints.

## 1. Product workflow

BriefReady turns a freelancer's unstructured client request into a structured brief:

1. Register or log in.
2. Submit the client's original message for AI analysis.
3. Review the saved analysis and optionally regenerate it.
4. Approve the analysis.
5. Complete the guided questions: answer what is known and mark unknown items unresolved.
6. Mark the completion stage complete.
7. Generate the final brief.
8. View, edit, submit, approve, or delete briefs.

The backend has three separate resources: **AIAnalysis**, **BriefCompletion**, and **Brief**. Keep their IDs and data separate in frontend state. The frontend must not invent or silently merge workflow states.

## 2. Setup and API client

Configure the backend URL in the frontend environment, for example:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Use one shared API client for all requests. It should:
- Set `Content-Type: application/json` for JSON requests.
- Attach `Authorization: Bearer <token>` to protected requests.
- Parse the JSON response and expose `data` to feature code.
- Handle non-2xx responses centrally.
- On 401, clear the invalid session and route the user to login.
- Avoid logging tokens or sensitive client content.

Example using fetch:

```js
const API_BASE = import.meta.env.VITE_API_BASE_URL;

export async function apiRequest(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(body.message || "Request failed");
    error.status = response.status;
    error.details = body.errors || [];
    throw error;
  }

  return body;
}
```

Do not put the Groq API key in the frontend. The browser calls this backend; only the backend calls Groq.

## 3. Response and error format

Most successful endpoints return:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

Some successful GET responses omit `message`. Read the resource under the named key in `data`, such as `data.analysis`, `data.completion`, `data.brief`, or `data.briefs`.

Validation errors use:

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
{
  "success": false,
  "message": "Error description"
}
```

Handle at least these status codes:
- **400** — invalid input or ID.
- **401** — missing/invalid authentication.
- **404** — resource not found or not owned by the signed-in user.
- **409** — invalid workflow transition (for example, approving an already-approved analysis).
- **502** — invalid response from the AI provider.
- **503** — service/database unavailable.

Show useful error messages in the UI. Do not assume every failure is a network error.

## 4. Authentication

### POST `/auth/register` — public

Request:

```json
{
  "name": "Alex Freelancer",
  "email": "alex@example.com",
  "password": "at-least-8-characters"
}
```

Validation: name 2–80 characters; valid email; password 8–72 characters.

Success: **201**

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": "USER_ID",
      "name": "Alex Freelancer",
      "email": "alex@example.com"
    },
    "token": "JWT_TOKEN"
  }
}
```

### POST `/auth/login` — public

Request:

```json
{
  "email": "alex@example.com",
  "password": "your-password"
}
```

Success: **200**, with the same `data.user` and `data.token` shape as registration.

### GET `/auth/me` — protected

Headers: `Authorization: Bearer <token>`

Success: **200**

```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user": {
      "id": "USER_ID",
      "name": "Alex Freelancer",
      "email": "alex@example.com"
    }
  }
}
```

Use this on app startup to validate/restore the current session. The token expiry is configured by the backend (currently defaults to 7 days).

## 5. AI analysis

All AI endpoints below are protected.

### POST `/ai/analyze` — create a new analysis

Request:

```json
{
  "originalRequest": "I need an e-commerce website with product listings, a cart, online payments, and an admin dashboard."
}
```

Validation: original request must contain 10–10,000 characters.

Success: **200**

```json
{
  "success": true,
  "message": "Request analyzed successfully",
  "data": {
    "analysisId": "ANALYSIS_ID",
    "analysis": {
      "summary": "A concise summary of the project request.",
      "requirements": [
        {
          "text": "The website needs product listings",
          "status": "confirmed",
          "evidence": "The client explicitly requested product listings.",
          "reason": null,
          "impact": null
        },
        {
          "text": "The payment provider is not specified",
          "status": "missing",
          "evidence": null,
          "reason": "No provider was named in the request.",
          "impact": "Payment integration scope cannot yet be finalized."
        }
      ],
      "ambiguities": [
        {
          "text": "The expected admin dashboard capabilities are unclear.",
          "evidence": "The client mentioned an admin dashboard without listing its functions.",
          "reason": "The dashboard scope is not specified.",
          "impact": "Development effort and deliverables may change."
        }
      ],
      "deliverables": ["E-commerce website", "Product listing", "Shopping cart"],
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

The example illustrates the response structure; actual AI content depends on the submitted request.

Analysis field rules:
- Requirement `status`: `confirmed`, `unclear`, or `missing`.
- A `missing` requirement must have `evidence: null`.
- `evidence`, `reason`, and `impact` may be null where allowed by the schema.
- Clarification priority: `high`, `medium`, or `low`.

Render this as a readable review page, not raw JSON. Preserve the analysis ID for every subsequent step.

### GET `/ai/analyses/:analysisId` — retrieve saved analysis

Success: **200**

```json
{
  "success": true,
  "message": "Analysis retrieved successfully",
  "data": {
    "analysis": {
      "_id": "ANALYSIS_ID",
      "originalRequest": "Original client request...",
      "summary": "Analysis summary...",
      "requirements": [],
      "ambiguities": [],
      "deliverables": [],
      "clarificationQuestions": [],
      "status": "pending_review",
      "approvedAt": null,
      "approvedBy": null,
      "createdAt": "TIMESTAMP",
      "updatedAt": "TIMESTAMP"
    }
  }
}
```

The saved document also includes MongoDB metadata and its owner reference. Do not expose internal owner data in the UI.

### POST `/ai/analyses/:analysisId/approve` — approve analysis

No request body is required.

Success: **200**, response contains `data.analysis`. The analysis status becomes `approved`, and approval metadata is recorded.

Only a `pending_review` analysis can be approved. An invalid transition returns **409**.

### Regenerate an analysis

Use **POST `/ai/analyze`** again with the existing analysis ID:

```json
{
  "analysisId": "ANALYSIS_ID"
}
```

The intended contract is to regenerate the same saved analysis using its stored original request. It must not create a second analysis. Keep the previous analysis visible until regeneration succeeds.

**Integration note:** The request schema accepts an `analysisId` without `originalRequest`, but the current service implementation also validates `originalRequest` before loading the saved analysis. This makes the ID-only regeneration example fail in the current code. Until the backend service is corrected, do not wire the ID-only form as a working feature. This is a backend contract mismatch to fix before release. Do not work around it by inventing or resending a different original request.

Approved analyses cannot be regenerated (**409**).

## 6. Guided brief completion

Completion is created from an **approved** analysis. It is a separate resource linked to the analysis.

### POST `/completions/:analysisId` — start/get completion

No body required.

Success: **201**, returns `data.completion`. If it already exists, the backend returns the existing completion rather than creating another one.

Each item has:
- `_id`: use as `itemId` when updating.
- `question`: question shown to the freelancer.
- `inputType`: currently `text`.
- `options`: currently an empty array.
- `answer`: string or null.
- `answerStatus`: `answered` or `unresolved`.
- `source`: `freelancer_provided`.
- `confirmationStatus`: `awaiting_client_confirmation`.

Completion status is `in_progress` or `completed`.

### GET `/completions/:analysisId` — retrieve completion

Success: **200**

```json
{
  "success": true,
  "data": {
    "completion": {
      "_id": "COMPLETION_ID",
      "analysis": "ANALYSIS_ID",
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
      "status": "in_progress",
      "createdAt": "TIMESTAMP",
      "updatedAt": "TIMESTAMP"
    }
  }
}
```

### PATCH `/completions/:analysisId` — save answers/status

Request example:

```json
{
  "items": [
    {
      "itemId": "ITEM_ID",
      "answer": "Stripe",
      "answerStatus": "answered"
    },
    {
      "itemId": "ANOTHER_ITEM_ID",
      "answer": null,
      "answerStatus": "unresolved"
    }
  ]
}
```

To mark the stage complete, include:

```json
{
  "status": "completed"
}
```

You may send `items` and `status` together. At least one update field is required.

Rules:
- Each item update must include a valid `itemId` and either `answer` or `answerStatus`.
- An answered item must have a non-empty answer.
- An unresolved item must have a null/empty answer; marking it unresolved clears any previous answer.
- Answers are limited to 5,000 characters.
- Save progress as the freelancer works; reload completion with GET when returning to this stage.
- The UI must clearly label freelancer-provided answers as awaiting client confirmation. Do not present them as client-approved facts.

**Important:** The backend currently accepts the explicit completion status `completed`; the frontend should only offer the “Mark complete” action when the freelancer has reviewed all items and deliberately confirms the stage is ready. The backend does not infer completion from every answer automatically.

## 7. Final brief generation

### POST `/completions/:analysisId/generate-brief`

No body required.

Preconditions:
- The analysis exists and is approved.
- A completion record exists.
- Completion status is `completed`.

Success: **201**, returns `data.brief`.

The backend uses the approved analysis and completion answers to generate and save the final brief. A second request for the same source analysis returns the existing brief instead of creating a duplicate.

The brief contains fields including:
- `_id`, `sourceAnalysis`, `title`, `originalRequest`, `summary`
- `scope.included` and `scope.excluded`
- `deliverables`, `requirements`, `ambiguities`
- `clarificationQuestions`, `completionAnswers`, `constraints`
- `timeline`, `budget`, `status`
- `approvedAt`, `approvedBy`, `createdAt`, `updatedAt`

Generated briefs start with status `draft`. Render the final brief as a polished, document-like page. Keep unresolved completion answers and their provenance visible.

## 8. Brief management

All brief management endpoints are protected.

### POST `/briefs` — create a manual brief

Request:

```json
{
  "title": "E-commerce Website",
  "originalRequest": "I need an e-commerce website for my business...",
  "summary": "Build an online store with product discovery and checkout.",
  "scope": {
    "included": ["Product catalogue", "Shopping cart"],
    "excluded": ["Native mobile application"]
  },
  "deliverables": ["Responsive website"],
  "requirements": [],
  "ambiguities": [],
  "clarificationQuestions": [],
  "constraints": ["Must work on mobile"],
  "timeline": "6 weeks",
  "budget": "To be confirmed"
}
```

Required: title (3–160 chars), originalRequest (10–20,000 chars), summary (10–5,000 chars). Other list fields default to empty arrays; scope defaults to empty included/excluded arrays. Requirements and clarification questions must follow the same enums/shape described above. Timeline and budget may be null or omitted.

Success: **201**, returns `data.brief`.

### GET `/briefs` — list current user's briefs

Success: **200**

```json
{
  "success": true,
  "data": {
    "briefs": []
  }
}
```

The backend sorts briefs by most recently updated first. This endpoint returns only the signed-in user's briefs.

### GET `/briefs/:id` — retrieve one brief

Success: **200**, returns `data.brief`.

### PATCH `/briefs/:id` — update a draft brief

Only briefs with status `draft` can be edited. Otherwise the backend returns **409**.

Allowed fields (send only the fields being changed):
- `title`
- `summary`
- `scope` with optional `included` and/or `excluded`
- `deliverables`
- `ambiguities`
- `clarificationQuestions`
- `constraints`
- `timeline`
- `budget`

The update schema is strict. Do not send `originalRequest`, `requirements`, `sourceAnalysis`, `completionAnswers`, `owner`, or `status` in this PATCH request.

Example:

```json
{
  "title": "Updated e-commerce website scope",
  "scope": {
    "included": ["Product catalogue", "Cart", "Stripe checkout"],
    "excluded": ["Native mobile app"]
  },
  "timeline": "8 weeks"
}
```

Success: **200**, returns `data.brief`.

### POST `/briefs/:id/submit` — submit for review

No body required. Transition: `draft` → `under_review`.

Success: **200**, returns `data.brief`. Invalid transition returns **409**.

### POST `/briefs/:id/approve` — approve brief

No body required. Transition: `under_review` → `approved`.

Success: **200**, returns `data.brief` with approval metadata. Invalid transition returns **409**.

V1 has no client accounts or in-app client approval. These endpoints implement the backend brief status workflow; do not imply that an external client has approved something unless that actually happened outside the app.

### DELETE `/briefs/:id` — delete brief

No body required.

Success: **200**

```json
{
  "success": true,
  "message": "Brief deleted successfully"
}
```

Ask for confirmation in the UI before deleting.

## 9. Health check

### GET `/health`

Full URL example: `http://localhost:5000/api/health`

Returns **200** when the database is connected and **503** when it is unavailable. Use it for a connection/status indicator if useful; it is not a substitute for handling errors on normal API calls.

## 10. Suggested frontend screens and integration order

1. **Auth:** Register, login, session restoration with `/auth/me`.
2. **Dashboard:** Load `GET /briefs`; show empty state and existing briefs.
3. **New analysis:** Submit original client request; show AI loading state.
4. **Analysis review:** Display summary, requirements, ambiguities, deliverables, questions; allow regenerate and approve.
5. **Guided completion:** Start/retrieve completion; answer questions; save progress; mark completion complete.
6. **Final brief:** Generate once; display the saved brief.
7. **Brief workspace:** List, view, edit draft, submit, approve, delete.

Use the returned IDs to navigate between stages:
- Save `analysisId` from analysis creation.
- Use that ID for analysis retrieval/approval and completion endpoints.
- Save `brief._id` after generation and use it for brief management.

## 11. Frontend implementation checklist

- [ ] One shared API client and one source of truth for the API base URL.
- [ ] JWT attached to every protected endpoint.
- [ ] Session restored/validated using `GET /auth/me`.
- [ ] Loading, empty, success, validation, authorization, conflict, and server-error states.
- [ ] AI analysis displayed as structured UI, not raw JSON.
- [ ] Regeneration does not discard the previous analysis on failure.
- [ ] Approval state disables regeneration.
- [ ] Completion answers persist after refresh/navigation.
- [ ] Unresolved answers are visibly distinguished from answered items.
- [ ] Completion status is explicitly set to `completed` before generation.
- [ ] Final brief displays source/provenance and unresolved items.
- [ ] Only draft briefs show editable controls.
- [ ] Delete requires confirmation.
- [ ] No Groq key or database credentials in frontend code.
- [ ] Test the complete journey against the backend, not only mocked UI data.

## 12. Source files to consult

If anything in this guide is unclear, these backend files contain the actual route and validation contracts:

- `src/routes/auth.routes.js`, `src/schemas/auth.schema.js`
- `src/routes/ai.routes.js`, `src/schemas/ai-analysis.schema.js`
- `src/routes/completion.routes.js`, `src/schemas/brief-completion.schema.js`
- `src/routes/brief.routes.js`, `src/schemas/brief.schema.js`
- Corresponding controllers under `src/controllers/`
- Business rules under `src/services/`
- Data shapes under `src/models/`

**V1 boundary:** BriefReady is freelancer-focused. Client accounts, client login, in-app client replies, and client-side approval are not implemented. Freelancer-client communication happens outside the platform.
