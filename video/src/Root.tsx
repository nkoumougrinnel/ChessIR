import { Composition } from 'remotion'
import { DURATION, FPS, Presentation } from './Presentation'
import { Trailer, TFPS, TRAILER_DURATION } from './trailer/Trailer'

export function Root() {
  return (
    <>
      <Composition id="DecemberCrown" component={Trailer} durationInFrames={TRAILER_DURATION} fps={TFPS} width={1080} height={1920} />
      <Composition id="Presentation" component={Presentation} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
    </>
  )
}
