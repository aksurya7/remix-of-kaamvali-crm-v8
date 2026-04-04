
CREATE POLICY "Allow public uploads" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'maid-documents');
CREATE POLICY "Allow public reads" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'maid-documents');
CREATE POLICY "Allow public updates" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = 'maid-documents');
