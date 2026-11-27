import { StrictMode, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function blockMainThread(ms: number) {
  const start = performance.now()
  while (performance.now() - start < ms) {
    // busy wait
  }
}

// What the next navigation to /parent/b does before the router reaches that route.
let parentBeforeLoadMs = 0

const lines: Array<string> = []
const listeners = new Set<() => void>()
let snapshot = lines.join('\n')
function log(line: string) {
  if (lines.at(-1) === line) return
  lines.push(line)
  snapshot = lines.join('\n')
  queueMicrotask(() => listeners.forEach((listener) => listener()))
}

function Log() {
  const text = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => snapshot,
  )
  return <pre data-testid="log">{text}</pre>
}

const rootRoute = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <hr />
      <Log />
    </>
  ),
})

const parentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'parent',
  component: Outlet,
  beforeLoad: async () => {
    await sleep(parentBeforeLoadMs)
    return { fromParent: 'parent' }
  },
})

const aRoute = createRoute({
  getParentRoute: () => parentRoute,
  path: 'a',
  component: function A() {
    const go = (label: string, options: { parentMs?: number; blockMs?: number }) => () => {
      parentBeforeLoadMs = options.parentMs ?? 0
      log(`--- ${label}`)
      void router.navigate({ to: '/parent/b' })
      if (options.blockMs) blockMainThread(options.blockMs)
    }
    return (
      <>
        <p>pendingMs is 200. Each button navigates to /parent/b.</p>
        <p>
          <button onClick={go('fast navigation', {})}>fast navigation</button>{' '}
          <button onClick={go('parent beforeLoad takes 400ms', { parentMs: 400 })}>
            parent beforeLoad takes 400ms
          </button>{' '}
          <button onClick={go('main thread blocked 400ms', { blockMs: 400 })}>
            main thread blocked 400ms
          </button>
        </p>
      </>
    )
  },
})

const bRoute = createRoute({
  getParentRoute: () => parentRoute,
  path: 'b',
  // Synchronous.
  beforeLoad: () => ({ fromB: 'b' }),
  loader: () => sleep(600),
  pendingComponent: function Pending() {
    // Typed as { fromParent: string; fromB: string }.
    const context = bRoute.useRouteContext()
    log(`pendingComponent: fromParent=${context.fromParent} fromB=${context.fromB}`)
    return <p>pending…</p>
  },
  component: function B() {
    const context = bRoute.useRouteContext()
    log(`component:        fromParent=${context.fromParent} fromB=${context.fromB}`)
    return (
      <p>
        b loaded. <Link to="/parent/a">back to a</Link>
      </p>
    )
  },
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <Link to="/parent/a">open /parent/a</Link>,
})

const router = createRouter({
  routeTree: rootRoute.addChildren([indexRoute, parentRoute.addChildren([aRoute, bRoute])]),
  defaultPendingMs: 200,
  defaultPendingMinMs: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
