-- The default board ('navy') was restyled as a white and black table, but its
-- catalog row still described the old blue look. Rename it to match.
-- The id stays 'navy': ownership rows and profile defaults point at it.
update public.themes_catalog
set
  display_name    = 'Classic',
  display_name_ar = 'الكلاسيكي',
  description     = 'White and black squares, green barriers and a red throne. The default table.',
  description_ar  = 'مربعات بيضاء وسوداء وحواجز خضراء وعرش أحمر. الطاولة الافتراضية.',
  updated_at      = now()
where id = 'navy';
