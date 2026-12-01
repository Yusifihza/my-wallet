-- ============================================================================
-- My Wallet — Migration 003: Goal Auto-Sync Wallet Balance (Optional)
-- Aman dijalankan ulang (idempotent).
-- Catatan: Fitur Alokasi Saldo Eksisting & Hubungkan Wallet Otomatis untuk
-- akun sendiri sudah langsung jalan TANPA perlu migrasi ini.
-- Jalankan migrasi ini hanya jika kamu ingin saldo wallet non-investasi yang
-- di-auto-sync ke Shared Goal (mis. Wedding) juga otomatis terbaca di HP pasangan.
-- ============================================================================

alter table public.goals
  add column if not exists sync_wallet_balance boolean not null default false;

-- Update aggregate RPC so a shared goal with sync_wallet_balance = true
-- includes the owner's synced wallet balance safely (without exposing raw transactions/wallets)
create or replace function public.get_shared_goal_tx_totals(p_goal_ids uuid[])
returns table (
  goal_id uuid,
  user_id uuid,
  tx_saved bigint
)
language sql
security definer
stable
set search_path = public
as $$
  with tx_part as (
    select
      t.goal_id,
      t.owner_id as user_id,
      coalesce(sum(
        case
          when t.type = 'saving' then t.amount
          when t.type = 'saving_withdrawal' then -t.amount
          else 0
        end
      ), 0)::bigint as amount
    from public.transactions t
    join public.goals g on g.id = t.goal_id
    where t.goal_id = any(p_goal_ids)
      and public.can_access_goal(t.goal_id, auth.uid())
      and not (
        g.sync_wallet_balance
        and g.wallet_id is not null
        and t.owner_id = g.owner_id
        and (t.wallet_id = g.wallet_id or t.to_wallet_id = g.wallet_id)
      )
      and (
        t.investment_product_id is null
        or not exists (
          select 1 from public.investment_products ip
          where ip.id = t.investment_product_id
            and ip.goal_id = t.goal_id
            and (ip.market_value > 0 or ip.invested_amount > 0)
        )
      )
    group by t.goal_id, t.owner_id
  ),
  synced_wallet_part as (
    select
      g.id as goal_id,
      g.owner_id as user_id,
      greatest(
        0,
        w.opening_balance + coalesce((
          select sum(
            case
              when t.type = 'income' and t.wallet_id = w.id then t.amount
              when t.type = 'expense' and t.wallet_id = w.id then -t.amount
              when t.type = 'adjustment' and t.wallet_id = w.id then t.amount
              when t.type in ('transfer', 'saving', 'saving_withdrawal') and t.wallet_id = w.id then -(t.amount + coalesce(t.fee, 0))
              when t.type in ('transfer', 'saving', 'saving_withdrawal') and t.to_wallet_id = w.id then t.amount
              else 0
            end
          )
          from public.transactions t
          where t.owner_id = w.owner_id
            and (t.wallet_id = w.id or t.to_wallet_id = w.id)
        ), 0)
      )::bigint as amount
    from public.goals g
    join public.wallets w on w.id = g.wallet_id and w.owner_id = g.owner_id
    where g.id = any(p_goal_ids)
      and g.sync_wallet_balance = true
      and w.wallet_group <> 'investment'
      and public.can_access_goal(g.id, auth.uid())
  ),
  combined as (
    select goal_id, user_id, amount from tx_part
    union all
    select goal_id, user_id, amount from synced_wallet_part
  )
  select
    goal_id,
    user_id,
    coalesce(sum(amount), 0)::bigint as tx_saved
  from combined
  group by goal_id, user_id;
$$;

grant execute on function public.get_shared_goal_tx_totals(uuid[]) to authenticated;
