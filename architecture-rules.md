# Frontend and Backend Architecture Rules

This file defines the structural frontend and backend rules used by the system. These rules keep request flow, business ownership, async handling, API behavior, and data boundaries consistent.

## Backend Architecture Rules

### Backend Request Flow

Backend request flow is enforced as:

```text
request -> middleware -> controller/route -> service -> model -> response
```

The route/controller receives the request.
Middleware enforces auth, role, and boundary validation.
Services own business rules and workflow decisions.
Models stay query and data-access focused.
Responses return through the unified API envelope.

### Backend Core Rules

- API routes must not execute raw SQL directly.
- Business rules must be implemented in services.
- Models must stay query-focused and data-access focused.
- Middleware must handle authentication, authorization, and request boundary checks.
- Services must own lifecycle rules, transactional rules, and state transitions.
- Models must not silently invent business behavior.
- Models may contain transaction-safe helpers, but all business decisions must remain in services.

### Service Ownership Rules

Services own:

- order lifecycle
- checkout validation
- stock reservation
- reward attachment
- delivery and return evaluation
- schedule normalization
- settings enforcement
- service-area enforcement

Order lifecycle is service-owned and constrained.

### Model Rules

Models are responsible for:

- database reads
- database writes
- query composition
- record retrieval
- persistence helpers

Models must not become the place where workflow meaning is decided.

### Route Rules

- Routes validate method and required request shape.
- Routes call services for business execution.
- Routes return standardized responses.
- Route aliases must not introduce duplicate state meanings.
- A route must not create a second competing interpretation of the same workflow.

### Response Standard

API response standard is unified:

```text
status
message
data
```

All backend endpoints should follow this structure unless a download/stream response explicitly requires a non-JSON output.

### Transaction and State Rules

- Checkout is the hard transactional boundary.
- Stock is reserved and deducted at checkout, not at delivery.
- Stock is reserved atomically within a transaction and must never be partially committed.
- Orders use snapshot-based historical data after checkout.
- Delivery does not rewrite checkout truth.
- Scheduling is soft-priority logic, not a hard execution lock.
- Time slots are informational and operational prioritization signals, not enforcement constraints.
- Settings are runtime control, not scattered constants.

### Authorization Rules

- Protected endpoints require authenticated access.
- Role-restricted endpoints must enforce the allowed role explicitly.
- Admin-only operational endpoints must remain admin-only.
- Sensitive exports and control endpoints must not fall back to token-only access.

## Frontend Request Flow

Frontend request flow is enforced as:

```text
page/feature -> API client -> backend endpoint -> response -> render/update
```

The page or feature starts the action.
The API client owns transport behavior.
The backend remains the source of truth.
The frontend renders the returned state.

## Core Rules

- UI code must not call arbitrary protected `fetch` paths outside the central API client.
- Page or feature files own async coordination and lifecycle behavior.
- Shared layout and render helpers must not own page-specific business logic.
- Backend responses remain authoritative for business truth.
- Rendering logic is display-focused, not rule-focused.

## Layer Responsibilities

### Page / Feature Layer

The page or feature layer owns:

- data loading
- event binding
- polling
- pagination
- filter state
- lifecycle cleanup
- async request coordination

This layer is responsible for making sure the page behaves correctly while active.

### API Client Layer

The API client owns:

- base URL resolution
- auth header attachment
- request transport
- unified error handling
- response parsing
- auth failure event emission

This layer must not become page-specific.

### UI / Render Layer

The UI layer owns:

- rendering
- formatting
- display helpers
- modal helpers
- alert/toast helpers

It must not become the source of truth for:

- auth validity
- checkout totals
- scheduling rules
- stock acceptance
- return evaluation

## Backend-Owned Truth

The frontend must display backend-owned results for:

- authentication validity
- checkout totals
- delivery fee
- schedule normalization
- stock acceptance or rejection
- return status
- order status

Frontend code must not silently invent or override these rules.
- Frontend must never cache business-critical state such as stock, totals, or return status without backend confirmation.

## Async and Navigation Rules

- Requests must not mutate a page after navigation.
- Page cleanup must abort stale requests.
- Abort-based cleanup is preferred over stale-response workaround layers.
- Background refresh must not reset user-controlled state.
- Filters, pagination, and local interaction state must remain stable during refresh.

## Polling Rules

- Polling is allowed only where operationally justified.
- Polling belongs in the page orchestration layer.
- Polling must not live inside shared UI modules or layout modules.
- Polling must not mutate user-controlled state.

## Feature Structure Rule

Use:

```text
1 feature = 1 file
```

when reuse is not real.

Keep only true shared utilities separate, such as:

- auth service
- API client
- shared layout shell
- common UI helpers
- shared formatting helpers

Do not preserve extra layers just for theoretical purity.

## Unified Response Contract

Frontend response handling uses the unified backend API envelope:

```text
status
message
data
```

All page and feature logic should assume this response standard unless a route is explicitly documented otherwise.

## Summary

The system follows a layered contract on both sides.

Backend:

- request -> middleware -> service -> model -> response
- services own business rules
- models own queries
- responses use `status`, `message`, and `data`

Frontend:

- page/feature -> API client -> backend -> response -> render
- pages own behavior
- API client owns transport
- shared UI owns presentation
- backend remains the source of truth for business rules and final state
