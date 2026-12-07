-- ============================================================================
-- seed/0003_tastes.sql
-- Lima preset tampilan. Nilai tokens mencerminkan variabel CSS di globals.css;
-- taste kustom cukup menambah baris baru dengan slug unik.
-- ============================================================================

insert into tastes (slug, name, era, is_builtin, tokens) values
  ('noir', 'Minimal Noir', 'modern', true, '{
    "colors": {
      "bg": "#0b0b0c", "surface": "#121214", "surface2": "#19191c",
      "fg": "#f2efe9", "muted": "#a8a29a", "border": "#2a2a2e",
      "accent": "#e0b15c", "accent2": "#8fa596"
    },
    "type": { "display": "Instrument Serif", "body": "Geist", "tracking": "-0.01em", "case": "normal" },
    "shape": { "radius": 18, "borderWidth": 1 },
    "texture": { "grain": 0.035, "pattern": "grain" },
    "motion": { "duration": 220, "spring": "soft" },
    "scene": "minimal"
  }'::jsonb),
  ('cowboy', 'Cowboy Western', 'american-frontier', true, '{
    "colors": {
      "bg": "#17110c", "surface": "#211710", "surface2": "#2b1e14",
      "fg": "#f3e3c3", "muted": "#b9a183", "border": "#3a2a1d",
      "accent": "#c0562f", "accent2": "#d9a441"
    },
    "type": { "display": "Rye", "body": "Lora", "tracking": "0.01em", "case": "normal" },
    "shape": { "radius": 4, "borderWidth": 1 },
    "texture": { "grain": 0.1, "pattern": "grain" },
    "motion": { "duration": 200, "spring": "snappy" },
    "scene": "western"
  }'::jsonb),
  ('marble', 'Greek Marble', 'classical', true, '{
    "colors": {
      "bg": "#111311", "surface": "#181b18", "surface2": "#20241f",
      "fg": "#eef0e6", "muted": "#a9ad9f", "border": "#31362e",
      "accent": "#c9b27a", "accent2": "#7fa59a"
    },
    "type": { "display": "Cormorant Garamond", "body": "Inter", "tracking": "0.005em", "case": "normal" },
    "shape": { "radius": 2, "borderWidth": 1 },
    "texture": { "grain": 0.03, "pattern": "marble" },
    "motion": { "duration": 260, "spring": "smooth" },
    "scene": "marble"
  }'::jsonb),
  ('wabi', 'Wabi-Sabi', 'japanese', true, '{
    "colors": {
      "bg": "#12100d", "surface": "#1a1713", "surface2": "#221e18",
      "fg": "#e8e0d1", "muted": "#a99f8d", "border": "#332c23",
      "accent": "#8a9a7b", "accent2": "#b08968"
    },
    "type": { "display": "Shippori Mincho", "body": "Noto Sans JP", "tracking": "0.01em", "case": "normal" },
    "shape": { "radius": 6, "borderWidth": 1 },
    "texture": { "grain": 0.08, "pattern": "paper" },
    "motion": { "duration": 300, "spring": "slow" },
    "scene": "wabi"
  }'::jsonb),
  ('cyber', 'Cyber Noir', 'near-future', true, '{
    "colors": {
      "bg": "#070a10", "surface": "#0c111a", "surface2": "#111827",
      "fg": "#dbe7ff", "muted": "#8fa3c4", "border": "#1e2a3f",
      "accent": "#4cc9f0", "accent2": "#f72585"
    },
    "type": { "display": "Space Grotesk", "body": "Inter", "tracking": "-0.015em", "case": "normal" },
    "shape": { "radius": 12, "borderWidth": 1 },
    "texture": { "grain": 0.02, "pattern": "grid" },
    "motion": { "duration": 180, "spring": "snappy" },
    "scene": "grid"
  }'::jsonb)
on conflict (slug) do nothing;
