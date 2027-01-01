import { describe, expect, it } from 'vitest'
import { isGameLink } from '../src/features/tonight/gameLink'

describe('le lien de la partie', () => {
  it('accepte les liens de partie Chess.com, ou rien', () => {
    for (const u of ['', '  ', 'https://www.chess.com/game/live/123456', 'https://chess.com/live/game/42', 'https://www.chess.com/game/daily/7?move=3', 'https://www.chess.com/analysis/game/live/99'])
      expect(isGameLink(u)).toBe(true)
  })
  it('refuse le reste', () => {
    for (const u of ['chess.com/game/live/1', 'http://www.chess.com/game/live/1', 'https://lichess.org/abc', 'https://www.chess.com/member/germain', 'https://www.chess.com.evil.io/game/live/1'])
      expect(isGameLink(u)).toBe(false)
  })
})
