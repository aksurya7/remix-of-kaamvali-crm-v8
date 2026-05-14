-- Phase C.0: Performance indexes for server-side filter/list engine
-- All indexes use IF NOT EXISTS for idempotency

-- ===== maids =====
CREATE INDEX IF NOT EXISTS idx_maids_deleted_at ON public.maids (deleted_at);
CREATE INDEX IF NOT EXISTS idx_maids_phone ON public.maids (phone);
CREATE INDEX IF NOT EXISTS idx_maids_status ON public.maids (status);
CREATE INDEX IF NOT EXISTS idx_maids_services_gin ON public.maids USING GIN (services);
CREATE INDEX IF NOT EXISTS idx_maids_languages_gin ON public.maids USING GIN (languages);
CREATE INDEX IF NOT EXISTS idx_maids_work_area ON public.maids (work_area);
CREATE INDEX IF NOT EXISTS idx_maids_primary_service ON public.maids (primary_service);
CREATE INDEX IF NOT EXISTS idx_maids_is_blacklisted ON public.maids (is_blacklisted);
CREATE INDEX IF NOT EXISTS idx_maids_created_at_desc ON public.maids (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_maids_worker_type ON public.maids (worker_type);
CREATE INDEX IF NOT EXISTS idx_maids_gender ON public.maids (gender);
CREATE INDEX IF NOT EXISTS idx_maids_religion ON public.maids (religion);
CREATE INDEX IF NOT EXISTS idx_maids_salary_expectation ON public.maids (salary_expectation);
CREATE INDEX IF NOT EXISTS idx_maids_experience_years ON public.maids (experience_years);
CREATE INDEX IF NOT EXISTS idx_maids_work_type ON public.maids (work_type);
CREATE INDEX IF NOT EXISTS idx_maids_work_hours ON public.maids (work_hours);
-- Composite hot path: list page filters out deleted then sorts by created_at
CREATE INDEX IF NOT EXISTS idx_maids_active_list ON public.maids (created_at DESC) WHERE deleted_at IS NULL;

-- ===== clients =====
CREATE INDEX IF NOT EXISTS idx_clients_deleted_at ON public.clients (deleted_at);
CREATE INDEX IF NOT EXISTS idx_clients_phone ON public.clients (phone);
CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients (status);
CREATE INDEX IF NOT EXISTS idx_clients_pipeline_stage ON public.clients (pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_clients_services_needed_gin ON public.clients USING GIN (services_needed);
CREATE INDEX IF NOT EXISTS idx_clients_location ON public.clients (location);
CREATE INDEX IF NOT EXISTS idx_clients_is_blacklisted ON public.clients (is_blacklisted);
CREATE INDEX IF NOT EXISTS idx_clients_created_at_desc ON public.clients (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clients_primary_service ON public.clients (primary_service);
CREATE INDEX IF NOT EXISTS idx_clients_enrolled_status ON public.clients (enrolled_status);
CREATE INDEX IF NOT EXISTS idx_clients_lead_type ON public.clients (lead_type);
CREATE INDEX IF NOT EXISTS idx_clients_active_list ON public.clients (created_at DESC) WHERE deleted_at IS NULL;

-- ===== client_requirements (FK indexes) =====
CREATE INDEX IF NOT EXISTS idx_creq_client_id ON public.client_requirements (client_id);
CREATE INDEX IF NOT EXISTS idx_creq_assigned_maid_id ON public.client_requirements (assigned_maid_id);
CREATE INDEX IF NOT EXISTS idx_creq_status ON public.client_requirements (status);
CREATE INDEX IF NOT EXISTS idx_creq_pipeline_stage ON public.client_requirements (pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_creq_service_type ON public.client_requirements (service_type);
CREATE INDEX IF NOT EXISTS idx_creq_created_at_desc ON public.client_requirements (created_at DESC);

-- ===== contracts (FK indexes) =====
CREATE INDEX IF NOT EXISTS idx_contracts_client_id ON public.contracts (client_id);
CREATE INDEX IF NOT EXISTS idx_contracts_maid_id ON public.contracts (maid_id);
CREATE INDEX IF NOT EXISTS idx_contracts_requirement_id ON public.contracts (requirement_id);
CREATE INDEX IF NOT EXISTS idx_contracts_status ON public.contracts (status);
CREATE INDEX IF NOT EXISTS idx_contracts_end_date ON public.contracts (end_date);
CREATE INDEX IF NOT EXISTS idx_contracts_created_at_desc ON public.contracts (created_at DESC);

-- ===== manual_tasks =====
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON public.manual_tasks (assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_entity_id ON public.manual_tasks (entity_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.manual_tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON public.manual_tasks (due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_reminder_at ON public.manual_tasks (reminder_at);

-- ===== profile_shares =====
CREATE INDEX IF NOT EXISTS idx_shares_client_id ON public.profile_shares (client_id);
CREATE INDEX IF NOT EXISTS idx_shares_maid_id ON public.profile_shares (maid_id);
CREATE INDEX IF NOT EXISTS idx_shares_status ON public.profile_shares (status);
CREATE INDEX IF NOT EXISTS idx_shares_created_at_desc ON public.profile_shares (created_at DESC);

-- ===== client_maid_assignments =====
CREATE INDEX IF NOT EXISTS idx_cma_client_id ON public.client_maid_assignments (client_id);
CREATE INDEX IF NOT EXISTS idx_cma_maid_id ON public.client_maid_assignments (maid_id);
CREATE INDEX IF NOT EXISTS idx_cma_status ON public.client_maid_assignments (status);

-- ===== replacement_requests =====
CREATE INDEX IF NOT EXISTS idx_repreq_client_id ON public.replacement_requests (client_id);
CREATE INDEX IF NOT EXISTS idx_repreq_contract_id ON public.replacement_requests (contract_id);
CREATE INDEX IF NOT EXISTS idx_repreq_status ON public.replacement_requests (status);

-- ===== revenue_entries =====
CREATE INDEX IF NOT EXISTS idx_revenue_entity_id ON public.revenue_entries (entity_id);
CREATE INDEX IF NOT EXISTS idx_revenue_payment_date ON public.revenue_entries (payment_date DESC);

-- ===== activity_logs =====
CREATE INDEX IF NOT EXISTS idx_activity_related_entity_id ON public.activity_logs (related_entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_created_at_desc ON public.activity_logs (created_at DESC);

-- ===== change_logs =====
CREATE INDEX IF NOT EXISTS idx_changelogs_entity_id ON public.change_logs (entity_id);
CREATE INDEX IF NOT EXISTS idx_changelogs_created_at_desc ON public.change_logs (created_at DESC);

-- ===== message_logs =====
CREATE INDEX IF NOT EXISTS idx_msglog_recipient_phone ON public.message_logs (recipient_phone);
CREATE INDEX IF NOT EXISTS idx_msglog_created_at_desc ON public.message_logs (created_at DESC);

-- ===== import / export =====
CREATE INDEX IF NOT EXISTS idx_importlogs_created_at_desc ON public.import_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exportjobs_created_by_id ON public.export_jobs (created_by_id);
CREATE INDEX IF NOT EXISTS idx_exportjobs_created_at_desc ON public.export_jobs (created_at DESC);

-- ===== client_replacements =====
CREATE INDEX IF NOT EXISTS idx_creplace_client_id ON public.client_replacements (client_id);
CREATE INDEX IF NOT EXISTS idx_creplace_old_maid ON public.client_replacements (old_maid_id);
CREATE INDEX IF NOT EXISTS idx_creplace_new_maid ON public.client_replacements (new_maid_id);

-- ===== contract_payments =====
CREATE INDEX IF NOT EXISTS idx_cpay_contract_id ON public.contract_payments (contract_id);

-- ===== reminder_logs =====
CREATE INDEX IF NOT EXISTS idx_remlog_task_id ON public.reminder_logs (task_id);
CREATE INDEX IF NOT EXISTS idx_remlog_client_id ON public.reminder_logs (client_id);

-- ===== profile_fields / sections (config lookups) =====
CREATE INDEX IF NOT EXISTS idx_pfields_entity_section ON public.profile_fields (entity_type, section_key);
CREATE INDEX IF NOT EXISTS idx_psections_entity ON public.profile_sections (entity_type);

-- ===== areas / cities (location cascades) =====
CREATE INDEX IF NOT EXISTS idx_areas_city_id ON public.areas (city_id);
CREATE INDEX IF NOT EXISTS idx_cities_state_id ON public.cities (state_id);
CREATE INDEX IF NOT EXISTS idx_communities_religion_id ON public.communities (religion_id);
CREATE INDEX IF NOT EXISTS idx_dishes_cuisine_id ON public.dishes (cuisine_id);
CREATE INDEX IF NOT EXISTS idx_custom_skills_parent_id ON public.custom_skills (parent_id);
CREATE INDEX IF NOT EXISTS idx_custom_skills_service_type ON public.custom_skills (service_type);
