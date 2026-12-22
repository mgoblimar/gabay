import { createHashRouter, Outlet, RouterProvider } from 'react-router'
import { Shell } from './features/shell/Shell'

function Layout() {
  return (
    <Shell sidebar={<a href="#/">Home</a>}>
      <Outlet />
    </Shell>
  )
}

const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <h1>Your vault</h1> },
      { path: '/add', element: <h1>Add notes</h1> },
      { path: '/note/:noteId', element: <h1>Note</h1> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
