The system follows a layered contract on both sides.

Backend:

- request -> middleware -> controller/route -> service -> model -> response
- services own business rules
- models own queries
- responses use `status`, `message`, and `data`

Frontend:

- page/feature -> API client -> backend -> response -> render
- pages own behavior
- API client owns transport
- shared UI owns presentation
- backend remains the source of truth for business rules and final state
