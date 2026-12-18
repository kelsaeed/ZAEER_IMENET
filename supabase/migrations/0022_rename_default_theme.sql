-- The default board ('navy') was restyled as warm basalt stone, but its
-- catalog row still described the old blue look. Rename it to match.
-- The id stays 'navy': ownership rows and profile defaults point at it.
update public.themes_catalog
set
  display_name    = 'Basalt',
  display_name_ar = 'البازلت',
  description     = 'Carved dark stone with bone and red-lacquer pieces. The default table.',
  description_ar  = 'حجر داكن منحوت مع قطع عاجية وحمراء مطلية. الطاولة الافتراضية.',
  updated_at      = now()
where id = 'navy';
