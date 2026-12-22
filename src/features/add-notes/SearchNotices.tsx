import { useEffect } from 'react'
import { Link } from 'react-router'
import { useAiStarting } from '../../lib/aiStatus'
import { focusMain } from '../shell/useFocusOnNavigate'
import { closeSearch, retrySearch, useTopicSearches, type TopicSearch } from './topicSearch'

/** Shows topic searches whose form was left, on every page. */
export function SearchNotices() {
  const searches = useTopicSearches()
  const isFinding = searches.some((search) => search.status === 'finding')

  // Until the topics are saved, closing the tab would lose the build.
  useEffect(() => {
    if (!isFinding) return
    const askFirst = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', askFirst)
    return () => window.removeEventListener('beforeunload', askFirst)
  }, [isFinding])

  return (
    <div role="status">
      {searches
        .filter((search) => !search.isOnForm)
        .map((search) => (
          <Notice key={search.id} search={search} />
        ))}
    </div>
  )
}

function Notice({ search }: { search: TopicSearch }) {
  const isAiStarting = useAiStarting()
  const { id, name } = search.input.subject

  if (search.status === 'finding') {
    return (
      <p className="shell-notice">
        Finding the topics in {name}. {isAiStarting && 'The AI is starting, which can take a few minutes. '}
        Keep this tab open.
      </p>
    )
  }
  if (search.status === 'found') {
    return (
      <p className="shell-notice">
        Found the topics in {name}. Their notes are being written.
        <Link to={`/build/${id}`} onClick={() => closeSearch(search.id)}>
          See progress
        </Link>
        <CloseButton search={search} />
      </p>
    )
  }
  const retry = () => {
    retrySearch(search)
    focusMain() // this button is about to disappear
  }
  return (
    <p className="shell-notice shell-problem">
      {name} was not built. {search.error}
      <button type="button" className="quiet-button" onClick={retry}>
        Try again
      </button>
      <CloseButton search={search} />
    </p>
  )
}

function CloseButton({ search }: { search: TopicSearch }) {
  const close = () => {
    closeSearch(search.id)
    focusMain()
  }
  return (
    <button type="button" className="quiet-button" onClick={close}>
      Close
    </button>
  )
}
