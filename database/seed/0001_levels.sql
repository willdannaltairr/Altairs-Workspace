-- ============================================================================
-- seed/0001_levels.sql
-- Kurva level. Ambang naik lembut lalu menantang; total ~40 level.
-- ============================================================================

insert into levels (level, title, min_xp) values
  (1,  'Initiate',        0),
  (2,  'Apprentice',      120),
  (3,  'Journeyman',      300),
  (4,  'Adept',           560),
  (5,  'Practitioner',    900),
  (6,  'Steady Hand',     1350),
  (7,  'Disciplined',     1900),
  (8,  'Composed',        2550),
  (9,  'Focused',         3350),
  (10, 'Grounded',        4300),
  (11, 'Reliable',        5400),
  (12, 'Resolute',        6700),
  (13, 'Tempered',        8200),
  (14, 'Seasoned',        9900),
  (15, 'Balanced',        11800),
  (16, 'Sovereign',       14000),
  (17, 'Architect',       16500),
  (18, 'Sage',            19300),
  (19, 'Luminary',        22400),
  (20, 'Altair',          25800)
on conflict (level) do nothing;
