/** Organisateur, les décisions : ce que dit chaque ligne du journal des matchs. Fonctions pures. */
import type { MatchLog, MatchResult } from '../../lib/types'

/** Les actions du journal qui sont des décisions de l'organisateur. */
export const DECISION_ACTIONS = ['admin_set', 'admin_unplayed', 'admin_reset', 'admin_postpone', 'link_game', 'unlink_game'] as const

export interface DecisionContext {
  white: string
  black: string
  /** « vendredi » : le soir où le match se joue maintenant (pour un report). */
  playWeekday: string
  /** Un résultat existait déjà avant cette décision. */
  hadResult: boolean
}

const resultPhrase = (r: MatchResult, white: string, black: string) => (r === 'draw' ? 'nulle' : `victoire de ${r === 'white_win' ? white : black}`)

/** Le titre et la phrase d'une décision (« Résultat corrigé », « Ricko contre Jovan, nulle. Coupure. »). */
export function decisionLine(log: Pick<MatchLog, 'action' | 'result' | 'comment'>, c: DecisionContext): { title: string; body: string } {
  const pair = `${c.white} contre ${c.black}`
  const reason = log.comment?.trim() ? ` ${log.comment.trim()}` : ''
  switch (log.action) {
    case 'admin_set':
      return {
        title: c.hadResult ? 'Résultat corrigé' : 'Résultat fixé',
        body: `${pair}, ${log.result ? resultPhrase(log.result, c.white, c.black) : 'résultat fixé'}.${reason}`,
      }
    case 'admin_unplayed':
      return { title: 'Match non joué', body: `${pair}.${reason}` }
    case 'admin_reset':
      return { title: 'Match à rejouer', body: `${pair}.${reason}` }
    case 'admin_postpone':
      return { title: `Match reporté à ${c.playWeekday}`, body: `${pair}.${reason}` }
    case 'link_game':
      return { title: 'Partie Chess.com liée', body: `${pair}.${reason}` }
    default:
      return { title: 'Partie Chess.com retirée', body: `${pair}.${reason}` }
  }
}

/** Une décision sur un joueur (suspension, retour, pseudo) : son titre et sa phrase. */
export function playerDecisionLine(
  d: { kind: 'suspend' | 'reinstate' | 'chesscom_username'; comment: string | null; detail: string | null },
  name: string,
  lostMask?: string,
): { title: string; body: string } {
  const reason = d.comment?.trim() ? ` ${d.comment.trim()}` : ''
  if (d.kind === 'suspend') return { title: 'Participation suspendue', body: `${name}${lostMask ? `, perd ${lostMask}` : ''}.${reason}` }
  if (d.kind === 'reinstate') return { title: 'Retour dans la saison', body: `${name} revient au tirage.` }
  return { title: 'Pseudo Chess.com modifié', body: `${name}${d.detail ? `, ancien pseudo ${d.detail}` : ''}.${reason}` }
}
