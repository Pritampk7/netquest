import { useParams } from 'react-router-dom'
import { Placeholder } from '@/ui/Placeholder'

export function MissionPage() {
  const { slug } = useParams()
  return (
    <Placeholder eyebrow="MISSION" title={slug ?? 'Mission'} stage="Stage 3">
      The mission workspace — CodeMirror editor, the async submission hook, the evaluator console
      and the reward moment — is the first screen built for real, in Stage 3.
    </Placeholder>
  )
}
