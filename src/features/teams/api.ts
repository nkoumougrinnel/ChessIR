/** La semaine des équipes : lire les équipes, et la publier (organisateur). */
import { supabase, unwrap } from '../../lib/supabase'
import type { Team } from '../../lib/types'
import type { FormedTeam } from './rules'

export async function fetchTeams(tournamentId: string): Promise<Team[]> {
  return unwrap(await supabase.from('teams').select('*').eq('tournament_id', tournamentId).order('number')) as Team[]
}

/** Enregistre la composition et crée les 5 soirs : le serveur vérifie tout. */
export async function publishTeamWeek(tournamentId: string, startDate: string, teams: FormedTeam[]): Promise<void> {
  unwrap(await supabase.rpc('publish_team_week', { p_tournament: tournamentId, p_start_date: startDate, p_teams: teams }))
}
