-- ============================================================================
-- 0015_views.sql
-- View baca-saja untuk dashboard dan laporan.
-- ============================================================================

create or replace view v_xp_total as
select coalesce(sum(amount), 0)::integer as total_xp
from xp_events;

create or replace view v_current_level as
select l.level, l.title, l.min_xp
from levels l
where l.min_xp <= (select total_xp from v_xp_total)
order by l.min_xp desc
limit 1;

create or replace view v_level_progress as
select
  (select total_xp from v_xp_total) as total_xp,
  cl.level,
  cl.title,
  cl.min_xp as level_min_xp,
  nl.min_xp as next_min_xp
from v_current_level cl
left join levels nl on nl.level = cl.level + 1;

create or replace view v_monthly_cashflow as
select
  date_trunc('month', t.date)::date as month,
  coalesce(sum(case when t.kind = 'income' then t.amount end), 0)::numeric(14, 2) as income,
  coalesce(sum(case when t.kind = 'expense' then t.amount end), 0)::numeric(14, 2) as expense,
  (
    coalesce(sum(case when t.kind = 'income' then t.amount end), 0)
    - coalesce(sum(case when t.kind = 'expense' then t.amount end), 0)
  )::numeric(14, 2) as net
from transactions t
group by 1;

create or replace view v_savings_rate as
select
  month,
  income,
  expense,
  case
    when income > 0 then round(100 * (income - expense) / income, 2)
    else null
  end as savings_pct
from v_monthly_cashflow;

create or replace view v_category_spend as
select
  c.id as category_id,
  c.name,
  date_trunc('month', t.date)::date as month,
  coalesce(sum(t.amount), 0)::numeric(14, 2) as spent,
  b.amount as budget_amount,
  case
    when b.amount is not null and b.amount > 0
      then round(100 * sum(t.amount) / b.amount, 2)
    else null
  end as used_pct
from transactions t
join categories c on c.id = t.category_id
left join budgets b
  on b.category_id = c.id
 and b.month = date_trunc('month', t.date)::date
where t.kind = 'expense'
group by c.id, c.name, date_trunc('month', t.date)::date, b.amount;

create or replace view v_continue_media as
select
  m.id,
  m.type,
  m.title,
  m.cover_url,
  m.total_units,
  m.current_unit,
  m.unit_label,
  p.date as last_progress_date,
  p.position_seconds,
  p.percent
from media_items m
left join lateral (
  select mp.date, mp.position_seconds, mp.percent, mp.created_at
  from media_progress mp
  where mp.media_item_id = m.id
  order by mp.created_at desc
  limit 1
) p on true
where m.status = 'in_progress'
order by p.created_at desc nulls last;

insert into schema_migrations (version) values ('0015_views')
  on conflict do nothing;
