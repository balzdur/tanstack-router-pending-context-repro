# TanStack Router: `pendingComponent` context depends on timing

A route's `pendingComponent` reads `Route.useRouteContext()`. The key returned by that route's own synchronous `beforeLoad` is present on a fast navigation and missing when the router reaches the route more than `pendingMs` after the navigation started.

```bash
npm install
npm run dev
```

Open `/parent/a` and click the three buttons in turn (use "back to a" in between). The log under the line shows what the pending component and the component read:

```
--- fast navigation
pendingComponent: fromParent=parent fromB=b
component:        fromParent=parent fromB=b
--- parent beforeLoad takes 400ms
pendingComponent: fromParent=parent fromB=undefined
component:        fromParent=parent fromB=b
--- main thread blocked 400ms
pendingComponent: fromParent=parent fromB=undefined
component:        fromParent=parent fromB=b
```

Everything is in `src/main.tsx`. `@tanstack/react-router` 1.170.46, React 19.2.8.
