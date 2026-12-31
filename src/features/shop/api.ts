/** Boutique, décors du mois et joker. Le serveur vérifie tout (buy_item, use_joker). */
import { supabase, unwrap } from '../../lib/supabase'
import type { ItemKey } from './items'

export interface Purchase {
  id: string
  item: ItemKey
  variant: string | null
  used_at: string | null
  removed_at: string | null
}

export interface Cosmetic {
  profile_id: string
  item: Exclude<ItemKey, 'joker'>
  variant: string | null
}

export async function fetchMyPurchases(profileId: string, month: string): Promise<Purchase[]> {
  return unwrap(
    await supabase.from('shop_purchases').select('id, item, variant, used_at, removed_at').eq('profile_id', profileId).eq('month', month),
  ) as Purchase[]
}

export async function buyItem(item: ItemKey, variant?: string): Promise<void> {
  unwrap(await supabase.rpc('buy_item', { p_item: item, p_variant: variant ?? null }))
}

export async function spendJoker(matchId: string): Promise<string> {
  return unwrap(await supabase.rpc('use_joker', { p_match: matchId })) as string
}

export async function fetchCosmetics(): Promise<Cosmetic[]> {
  return unwrap(await supabase.rpc('month_cosmetics')) as Cosmetic[]
}

export interface MonthPhrase {
  id: string
  profile_id: string
  variant: string
  removed_at: string | null
}

export async function fetchMonthPhrases(): Promise<MonthPhrase[]> {
  return unwrap(await supabase.rpc('month_phrases')) as MonthPhrase[]
}

export async function removePhrase(id: string): Promise<void> {
  unwrap(await supabase.rpc('remove_phrase', { p_purchase: id }))
}
