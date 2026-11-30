import { useParams } from 'react-router-dom'
import { Placeholder } from '@/ui/Placeholder'

export function TrackPage() {
  const { track } = useParams()
  return (
    <Placeholder eyebrow="TRACK" title={track ? `Track: ${track}` : 'Track'} stage="Stage 4">
      The mission list for a single track lands in Stage 4.
    </Placeholder>
  )
}
