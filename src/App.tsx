import { useEffect, useState } from 'react'
import { createHashRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router'
import { addSamplesOnce } from './data/db'
import { HomePage } from './features/home/HomePage'
import { NotePage } from './features/note/NotePage'
import { Shell } from './features/shell/Shell'
import { Sidebar } from './features/shell/Sidebar'

const STORAGE_PROBLEM =
  "Your browser is blocking storage, so Gabay can't keep notes here. Leave private mode or allow storage, then refresh."

function Layout() {
  const [problem, setProblem] = useState('')

  useEffect(() => {
    addSamplesOnce().catch((cause: unknown) => {
      console.error('Storage is not available', cause)
      setProblem(STORAGE_PROBLEM)
    })
  }, [])

  return (
    <Shell sidebar={<Sidebar />}>
      {problem && (
        <p role="alert" className="shell-problem">
          {problem}
        </p>
      )}
      <Outlet />
      <ScrollRestoration />
    </Shell>
  )
}

const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/add', element: <h1>Add notes</h1> },
      { path: '/note/:noteId', element: <NotePage /> },
      { path: '*', element: <HomePage /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
