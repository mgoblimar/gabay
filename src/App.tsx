import { useEffect, useState } from 'react'
import { createHashRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router'
import { addSamplesOnce } from './data/db'
import { AddNotesPage } from './features/add-notes/AddNotesPage'
import { BuildPage } from './features/add-notes/BuildPage'
import { SearchNotices } from './features/add-notes/SearchNotices'
import { ExportPage } from './features/export/ExportPage'
import { HomePage } from './features/home/HomePage'
import { MapPage } from './features/map/MapPage'
import { NotePage } from './features/note/NotePage'
import { ReviewPage } from './features/review/ReviewPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { Shell } from './features/shell/Shell'
import { Sidebar } from './features/shell/Sidebar'
import { useFocusOnNavigate } from './features/shell/useFocusOnNavigate'

const STORAGE_PROBLEM =
  "Your browser is blocking storage, so Gabay can't keep notes here. Leave private mode or allow storage, then refresh."

function Layout() {
  const [problem, setProblem] = useState('')
  useFocusOnNavigate()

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
      <SearchNotices />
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
      { path: '/add', element: <AddNotesPage /> },
      { path: '/build/:subjectId', element: <BuildPage /> },
      { path: '/note/:noteId', element: <NotePage /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '/review/:noteId', element: <ReviewPage /> },
      { path: '/review/subject/:subjectId', element: <ReviewPage /> },
      { path: '/map', element: <MapPage /> },
      { path: '/map/:subjectId', element: <MapPage /> },
      { path: '/export', element: <ExportPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <HomePage /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
