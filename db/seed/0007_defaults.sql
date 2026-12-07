-- ============================================================================
-- seed/0007_defaults.sql
-- Baris tunggal app_settings dan profiles. Password diisi lewat dashboard
-- Rahasia tidak pernah masuk seed. Nilai diisi dari environment atau /settings.
-- ============================================================================

insert into app_settings (id) values (true)
on conflict (id) do nothing;

insert into profiles (id, display_name, timezone, meals_per_day, water_target_ml)
values (true, 'Altair', 'Asia/Jakarta', 2, 2000)
on conflict (id) do nothing;

-- Tema awal: Minimal Noir (dipasang jika taste tersedia).
update app_settings
set active_taste_id = (select id from tastes where slug = 'noir')
where id = true and active_taste_id is null;
