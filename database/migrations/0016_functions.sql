-- ============================================================================
-- 0016_functions.sql
-- Logika inti: XP, habit, streak, skor keseimbangan, ringkasan dashboard,
-- pencarian catatan, kutipan harian, snapshot, dan gerbang reward.
-- Semua fungsi dipanggil server (service role); tidak ada akses anon.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- XP
-- ---------------------------------------------------------------------------
create or replace function award_xp(
  p_source_type text,
  p_source_id text,
  p_amount integer,
  p_date date default current_date,
  p_note text default null
)
returns integer
language plpgsql
as $$
declare
  v_inserted integer := 0;
begin
  insert into xp_events (source_type, source_id, date, amount, note)
  values (p_source_type, p_source_id, p_date, p_amount, p_note)
  on conflict (source_type, source_id, date) do nothing;

  get diagnostics v_inserted = row_count;
  return case when v_inserted = 1 then p_amount else 0 end;
end;
$$;

comment on function award_xp(text, text, integer, date, text) is
  'Menambah XP sekali per (source_type, source_id, date). Mengembalikan XP yang benar-benar ditambahkan (0 jika sudah ada).';

-- ---------------------------------------------------------------------------
-- Habit
-- ---------------------------------------------------------------------------
create or replace function toggle_habit(
  p_habit_id uuid,
  p_date date default current_date
)
returns table (done boolean, value numeric, xp_awarded integer)
language plpgsql
as $$
declare
  v_habit habits%rowtype;
  v_existing habit_logs%rowtype;
  v_done boolean;
  v_value numeric := 0;
  v_xp integer := 0;
  v_rows integer := 0;
begin
  select * into v_habit from habits where id = p_habit_id;
  if not found then
    raise exception 'Habit % tidak ditemukan', p_habit_id using errcode = 'P0002';
  end if;

  select * into v_existing
  from habit_logs
  where habit_id = p_habit_id and date = p_date;

  if found and v_existing.done then
    delete from habit_logs where id = v_existing.id;
    delete from xp_events
     where source_type = 'habit'
       and source_id = p_habit_id::text
       and date = p_date;
    v_done := false;
  else
    insert into habit_logs (habit_id, date, value, done)
    values (p_habit_id, p_date, v_habit.target_value, true)
    on conflict (habit_id, date)
      do update set value = excluded.value, done = true
    returning habit_logs.value into v_value;

    v_done := true;
    v_xp := award_xp('habit', p_habit_id::text, 10, p_date, v_habit.name);
  end if;

  return query select v_done, coalesce(v_value, 0), v_xp;
end;
$$;

create or replace function habit_streak(
  p_habit_id uuid,
  p_date date default current_date
)
returns integer
language plpgsql
stable
as $$
declare
  v_day date;
  v_streak integer := 0;
begin
  if exists (
    select 1 from habit_logs
    where habit_id = p_habit_id and date = p_date and done
  ) then
    v_day := p_date;
  else
    v_day := p_date - 1;
  end if;

  loop
    exit when not exists (
      select 1 from habit_logs
      where habit_id = p_habit_id and date = v_day and done
    );
    v_streak := v_streak + 1;
    v_day := v_day - 1;
  end loop;

  return v_streak;
end;
$$;

-- ---------------------------------------------------------------------------
-- Skor keseimbangan
-- Setiap domain = rata-rata sinyal yang tersedia (jurnal, habit, task, batas).
-- Total = harmonic mean: satu domain jeblok menurunkan skor keseluruhan.
-- ---------------------------------------------------------------------------
create or replace function balance_scores(p_date date default current_date)
returns jsonb
language sql
stable
as $$
with domain_list(domain) as (
  values
    ('career'::domain_t), ('body'), ('mind'), ('spirit'),
    ('wealth'), ('relationship'), ('craft')
),
signals as (
  select
    d.domain,
    (
      -- Nilai jurnal bisa berupa teks bebas; hanya angka yang dipakai.
      select case
        when (j.scores ->> d.domain::text) ~ '^[0-9]+(\.[0-9]+)?$'
          then round((j.scores ->> d.domain::text)::numeric * 10, 1)
        else null
      end
      from journal_entries j
      where j.date = p_date and j.scores ? d.domain::text
    ) as journal_score,
    (
      select case
        when count(h.id) = 0 then null
        else round(100.0 * count(*) filter (where hl.done) / count(h.id), 1)
      end
      from habits h
      left join habit_logs hl
        on hl.habit_id = h.id and hl.date = p_date
      where h.active and h.domain = d.domain and h.cadence = 'daily'
    ) as habit_score,
    (
      select case
        when count(*) = 0 then null
        else round(100.0 * count(*) filter (where t.status = 'done') / count(*), 1)
      end
      from tasks t
      where t.due_date = p_date
        and t.domain = d.domain
        and t.status <> 'cancelled'
    ) as task_score,
    (
      select case
        when count(*) = 0 then null
        else round(100.0 * count(*) filter (where cl.met) / count(*), 1)
      end
      from life_constraints c
      join life_constraint_logs cl
        on cl.constraint_id = c.id and cl.date = p_date
      where c.active and c.domain = d.domain
    ) as constraint_score
  from domain_list d
),
combined as (
  select
    s.domain,
    (
      select avg(x)
      from unnest(array[
        s.journal_score, s.habit_score, s.task_score, s.constraint_score
      ]) as x
      where x is not null
    ) as raw_score
  from signals s
),
scored as (
  select
    domain,
    case
      when raw_score is null then null
      else round(least(100, greatest(0, raw_score)), 1)
    end as score
  from combined
),
totals as (
  -- Domain tanpa sinyal dianggap netral (50), bukan 0 dan bukan 100.
  -- Dengan begitu skor total tidak bisa "sempurna" hanya karena satu area terisi.
  select
    7 as n,
    count(score) as covered,
    coalesce(sum(1.0 / greatest(coalesce(score, 50), 1)), 0) as inverse_sum,
    coalesce(min(coalesce(score, 50)), 50) as worst
  from scored
)
select jsonb_build_object(
  'date', p_date,
  'domains', (
    select coalesce(jsonb_object_agg(domain::text, score), '{}'::jsonb) from scored
  ),
  'coverage', (select round(covered * 100.0 / 7, 0) from totals),
  'total', (
    select case
      -- Database baru tidak boleh menampilkan "50/100" palsu.
      when covered = 0 then null
      when worst = 0 then 0
      else round(n / inverse_sum, 1)
    end
    from totals
  )
);
$$;

comment on function balance_scores(date) is
  'Skor 0-100 per domain + total harmonic mean 7 domain. Domain tanpa sinyal dianggap netral 50 agar tidak bisa "sempurna"; bila belum ada sinyal sama sekali, total = null.';

-- ---------------------------------------------------------------------------
-- Kutipan harian
-- Deterministik per tanggal dan murni baca: tidak menulis apa pun saat
-- dashboard dirender. Urutan memakai md5(id) dengan tie-breaker id agar
-- hasilnya stabil walau teks kutipan disunting.
-- ---------------------------------------------------------------------------
create or replace function quote_of_day(p_date date default current_date)
returns jsonb
language sql
stable
as $$
with pool as (
  select
    q.*,
    row_number() over (order by md5(q.id::text), q.id) as rn,
    count(*) over () as total
  from quotes q
  where q.active
),
pick as (
  select *
  from pool
  where rn = 1 + mod(abs((p_date - date '2026-01-01')::integer), total)
)
select to_jsonb(pick) - 'rn' - 'total'
from pick;
$$;

comment on function quote_of_day(date) is
  'Kutipan deterministik untuk satu tanggal. Tidak menulis ke database; aman dipanggil saat render.';

-- ---------------------------------------------------------------------------
-- Pencarian catatan (full-text + trigram)
-- ---------------------------------------------------------------------------
create or replace function search_notes(p_query text, p_limit integer default 20)
returns table (id uuid, title text, snippet text, rank real)
language sql
stable
as $$
with q as (
  select websearch_to_tsquery('simple', p_query) as tsq
)
select
  n.id,
  n.title,
  ts_headline(
    'simple',
    left(n.content_text, 600),
    q.tsq,
    'MaxWords=28, MinWords=8, StartSel=**, StopSel=**'
  ) as snippet,
  (ts_rank(n.search, q.tsq) + similarity(n.title, p_query))::real as rank
from notes n, q
where btrim(coalesce(p_query, '')) <> ''
  and n.is_archived = false
  and (n.search @@ q.tsq or n.title % p_query)
order by rank desc
limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;

-- ---------------------------------------------------------------------------
-- Zona waktu profil (dipakai untuk mengelompokkan timestamptz per tanggal)
-- ---------------------------------------------------------------------------
create or replace function profile_timezone()
returns text
language sql
stable
as $$
  select coalesce((select timezone from profiles where id), 'Asia/Jakarta');
$$;

-- ---------------------------------------------------------------------------
-- Snapshot harian
-- ---------------------------------------------------------------------------
create or replace function refresh_daily_snapshot(p_date date default current_date)
returns daily_snapshots
language plpgsql
as $$
declare
  v_balance jsonb := balance_scores(p_date);
  v_row daily_snapshots;
  v_tz text := profile_timezone();
begin
  insert into daily_snapshots (
    date, xp, habits_done, habits_total, tasks_done, tasks_total,
    focus_minutes, compliance_pct, domain_scores, balance_score, updated_at
  )
  values (
    p_date,
    (select coalesce(sum(amount), 0) from xp_events where date = p_date),
    (
      select count(*) from habit_logs hl
      join habits h on h.id = hl.habit_id
      where hl.date = p_date and hl.done and h.active
    ),
    (select count(*) from habits where active and cadence = 'daily'),
    (select count(*) from tasks where due_date = p_date and status = 'done'),
    (
      -- Total = seluruh task terjadwal hari itu, bukan hanya yang masih terbuka.
      select count(*) from tasks
      where due_date = p_date and status <> 'cancelled'
    ),
    (
      select coalesce(sum(minutes), 0) from focus_sessions
      where (started_at at time zone v_tz)::date = p_date
    ),
    (
      select case
        when count(*) = 0 then null
        else round(100.0 * count(*) filter (where met) / count(*), 2)
      end
      from life_constraint_logs where date = p_date
    ),
    coalesce(v_balance -> 'domains', '{}'::jsonb),
    nullif(v_balance ->> 'total', '')::numeric,
    now()
  )
  on conflict (date) do update set
    xp = excluded.xp,
    habits_done = excluded.habits_done,
    habits_total = excluded.habits_total,
    tasks_done = excluded.tasks_done,
    tasks_total = excluded.tasks_total,
    focus_minutes = excluded.focus_minutes,
    compliance_pct = excluded.compliance_pct,
    domain_scores = excluded.domain_scores,
    balance_score = excluded.balance_score,
    updated_at = now();

  select * into v_row from daily_snapshots where date = p_date;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reward dengan gerbang disiplin
-- Syarat: level cukup, kepatuhan 7 hari >= 80%, tidak ada batas keras
-- yang gagal hari ini, dan belum diklaim (kecuali repeatable).
-- ---------------------------------------------------------------------------
create or replace function claim_reward(p_reward_id uuid)
returns jsonb
language plpgsql
as $$
declare
  v_reward rewards%rowtype;
  v_level integer;
  v_compliance numeric;
  v_hard_fail integer;
begin
  select * into v_reward from rewards where id = p_reward_id and active;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'Reward tidak ditemukan.');
  end if;

  select level into v_level from v_current_level;
  if v_level is null or v_level < v_reward.unlock_level then
    return jsonb_build_object(
      'ok', false,
      'reason', format('Butuh level %d.', v_reward.unlock_level)
    );
  end if;

  -- Kepatuhan dihitung langsung dari log 7 hari terakhir, bukan dari snapshot,
  -- karena snapshot hanya terisi bila refresh_daily_snapshot dijadwalkan.
  select round(100.0 * count(*) filter (where met) / nullif(count(*), 0), 2)
  into v_compliance
  from life_constraint_logs
  where date > current_date - 7;

  if v_compliance is null then
    return jsonb_build_object(
      'ok', false,
      'reason', 'Belum ada log batas 7 hari terakhir. Catat dulu agar disiplin bisa dinilai.'
    );
  end if;

  if v_compliance < 80 then
    return jsonb_build_object(
      'ok', false,
      'reason', format('Kepatuhan 7 hari baru %s%%. Minimal 80%%.', round(v_compliance, 1))
    );
  end if;

  -- Batas keras yang TIDAK dicatat hari ini juga dianggap gagal. Tanpa ini,
  -- gerbang bisa dilewati hanya dengan tidak membuka atau tidak mencatat
  -- batas kerasnya sama sekali.
  select count(*) into v_hard_fail
  from life_constraints c
  left join life_constraint_logs cl
    on cl.constraint_id = c.id and cl.date = current_date
  where c.active
    and c.hard
    and c.period = 'day'
    and (cl.id is null or cl.met = false);

  if v_hard_fail > 0 then
    return jsonb_build_object(
      'ok', false,
      'reason', format(
        'Ada %s batas keras hari ini yang gagal atau belum dicatat.',
        v_hard_fail
      )
    );
  end if;

  if not v_reward.repeatable and exists (
    select 1 from reward_claims where reward_id = p_reward_id
  ) then
    return jsonb_build_object('ok', false, 'reason', 'Reward ini sudah diklaim.');
  end if;

  -- Kunci unik (reward_id, claimed_on) yang memutuskan, bukan SELECT di atas:
  -- dua permintaan paralel tidak bisa sama-sama menyisipkan.
  insert into reward_claims (reward_id) values (p_reward_id)
  on conflict (reward_id, claimed_on) do nothing;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'reason', 'Reward ini sudah diklaim hari ini.'
    );
  end if;

  return jsonb_build_object('ok', true, 'reward', v_reward.name);
end;
$$;

-- ---------------------------------------------------------------------------
-- Ringkasan dashboard (satu panggilan untuk halaman utama)
-- ---------------------------------------------------------------------------
create or replace function dashboard_summary(p_date date default current_date)
returns jsonb
language plpgsql
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'date', p_date,
    'level', (select to_jsonb(lp) from v_level_progress lp),
    'today', jsonb_build_object(
      'xp', (
        select coalesce(sum(amount), 0) from xp_events where date = p_date
      ),
      'habits_done', (
        select count(*) from habit_logs hl
        join habits h on h.id = hl.habit_id
        where hl.date = p_date and hl.done and h.active
      ),
      'habits_total', (
        select count(*) from habits where active and cadence = 'daily'
      ),
      'tasks_done', (
        select count(*) from tasks where due_date = p_date and status = 'done'
      ),
      'tasks_open', (
        select count(*) from tasks
        where due_date = p_date and status in ('todo', 'doing')
      ),
      'focus_minutes', (
        select coalesce(sum(minutes), 0) from focus_sessions
        where started_at::date = p_date
      )
    ),
    'balance', balance_scores(p_date),
    'quote', quote_of_day(p_date),
    'tasks', (
      select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
      from (
        select id, title, status, priority, domain, due_at
        from tasks
        where due_date = p_date and status in ('todo', 'doing')
        order by priority desc, sort_order, created_at
        limit 8
      ) t
    ),
    'habits', (
      select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb)
      from (
        select
          hb.id, hb.name, hb.domain, hb.metric, hb.target_value, hb.unit,
          coalesce(hl.done, false) as done,
          coalesce(hl.value, 0) as value,
          habit_streak(hb.id, p_date) as streak
        from habits hb
        left join habit_logs hl on hl.habit_id = hb.id and hl.date = p_date
        where hb.active and hb.cadence = 'daily'
        order by hb.sort_order, hb.name
      ) h
    ),
    'constraints', (
      select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
      from (
        select
          co.id, co.name, co.kind, co.metric, co.limit_value, co.period,
          co.domain, co.hard,
          coalesce(cl.value, 0) as value,
          coalesce(cl.met, false) as met
        from life_constraints co
        left join life_constraint_logs cl
          on cl.constraint_id = co.id and cl.date = p_date
        where co.active
        order by co.hard desc, co.name
      ) c
    ),
    'continue_media', (
      select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb)
      from (select * from v_continue_media limit 5) m
    ),
    'projects', (
      select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb)
      from (
        select id, name, status, progress
        from projects
        where status in ('active', 'idea')
        order by progress desc, updated_at desc
        limit 6
      ) p
    ),
    'cashflow', (
      select to_jsonb(cf)
      from (
        select month, income, expense, net
        from v_monthly_cashflow
        order by month desc
        limit 1
      ) cf
    )
  )
  into v_result;

  return v_result;
end;
$$;

insert into schema_migrations (version) values ('0016_functions')
  on conflict do nothing;
