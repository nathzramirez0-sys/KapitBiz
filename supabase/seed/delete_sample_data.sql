-- KapitBiz — delete ALL sample data (businesses marked is_sample = true,
-- with their private details, photo records and sample payments).
--
-- Easiest: Admin > Settings > "Delete all sample data" (also removes uploaded photo files).
-- Or run this in Supabase > SQL Editor. If you uploaded photos to a sample listing,
-- delete those files in Storage > business-photos too.
select public.admin_delete_sample_data() as sample_businesses_deleted;
