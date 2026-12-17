/**
 * Database types for the tables used by the app.
 * Hand-maintained to match supabase/migrations. Once a Supabase project exists,
 * regenerate with:  npx supabase gen types typescript --project-id <id> > src/lib/supabase/types.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type PlanTier = "free" | "pro" | "professional" | "teams";
export type SubscriptionStatus = "active" | "trialing" | "past_due" | "unpaid" | "canceled" | "incomplete" | "incomplete_expired" | "paused";
export type MembershipRole = "owner" | "admin" | "pilot" | "viewer";
export type PilotType = "recreational" | "professional";
export type DroneStatus = "active" | "maintenance" | "archived";
export type BatteryCondition = "excellent" | "good" | "fair" | "poor" | "retired";
export type MaintenanceKind = "inspection" | "propeller_replacement" | "battery_replacement" | "repair" | "firmware_update" | "calibration" | "equipment_issue" | "other";
export type MissionStatus = "draft" | "planned" | "completed" | "cancelled";
export type CheckOutcome = "no_restriction_identified" | "caution" | "restriction_identified" | "unavailable";
export type DataMode = "live" | "demo";
export type NotificationKind = "mission_upcoming" | "weather_change" | "maintenance_due" | "battery_maintenance" | "data_warning" | "subscription" | "job_reminder" | "system";

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  pilot_type: PilotType;
  country_code: string;
  locale: string;
  timezone: string;
  unit_system: "metric" | "imperial";
  flyer_id: string | null;
  operator_id: string | null;
  dashboard_prefs: Json;
  notification_prefs: Json;
  default_organisation_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Organisation = { id: string; name: string; is_personal: boolean; country_code: string; created_by: string | null; created_at: string; updated_at: string };
export type Membership = { organisation_id: string; user_id: string; role: MembershipRole; created_at: string };
export type Subscription = {
  id: string; organisation_id: string; tier: PlanTier; status: SubscriptionStatus;
  billing_interval: "month" | "year" | null; stripe_customer_id: string | null; stripe_subscription_id: string | null;
  stripe_price_id: string | null; current_period_end: string | null; cancel_at_period_end: boolean; complimentary: boolean; admin_note: string | null;
  created_at: string; updated_at: string;
};
export type Drone = {
  id: string; organisation_id: string; created_by: string | null; nickname: string | null; manufacturer: string; model: string;
  serial_number: string | null; takeoff_mass_g: number | null; class_mark: string | null; has_camera: boolean; remote_id: boolean | null;
  purchase_date: string | null; warranty_expires: string | null; warranty_notes: string | null; operator_id_displayed: string | null;
  specs: Json; specs_source: string | null; image_path: string | null; status: DroneStatus; notes: string | null; created_at: string; updated_at: string;
};
export type Battery = {
  id: string; organisation_id: string; drone_id: string | null; created_by: string | null; label: string; serial_number: string | null;
  capacity_mah: number | null; purchase_date: string | null; charge_cycles: number; condition: BatteryCondition; retired_at: string | null;
  replaced_by: string | null; notes: string | null; cycle_alert_at: number | null; next_check_on: string | null; created_at: string; updated_at: string;
};
export type MaintenanceRecord = {
  id: string; organisation_id: string; drone_id: string | null; battery_id: string | null; created_by: string | null; kind: MaintenanceKind;
  title: string; performed_on: string | null; due_on: string | null; completed: boolean; cost_pence: number | null; notes: string | null;
  repeat_days: number | null; created_at: string; updated_at: string;
};
export type Mission = {
  id: string; organisation_id: string; created_by: string | null; name: string; location_id: string | null; latitude: number | null;
  longitude: number | null; location_label: string | null; drone_id: string | null; pilot_id: string | null; scheduled_start: string | null;
  expected_duration_min: number | null; max_height_m: number | null; objectives: string | null; notes: string | null; checklist: Json;
  status: MissionStatus; job_id: string | null; created_at: string; updated_at: string;
};
export type FlightLog = {
  id: string; organisation_id: string; created_by: string | null; drone_id: string | null; mission_id: string | null; pilot_id: string | null;
  pilot_name: string | null; started_at: string; duration_min: number; location_label: string | null; latitude: number | null;
  longitude: number | null; purpose: string | null; weather_summary: string | null; notes: string | null; created_at: string; updated_at: string;
};
export type FlightCheck = {
  id: string; organisation_id: string; created_by: string | null; mission_id: string | null; drone_id: string | null; latitude: number;
  longitude: number; location_label: string | null; planned_start: string; planned_height_m: number | null; outcome: CheckOutcome;
  data_mode: DataMode; sources: Json; findings: Json; warnings: Json; weather: Json | null; retrieved_at: string; created_at: string;
};
export type FlightLocation = {
  id: string; organisation_id: string; created_by: string | null; name: string; latitude: number; longitude: number;
  postcode: string | null; address: string | null; country_code: string; notes: string | null; created_at: string; updated_at: string;
};
export type Notification = {
  id: string; user_id: string; organisation_id: string | null; kind: NotificationKind; title: string; body: string | null;
  href: string | null; dedupe_key: string | null; read_at: string | null; created_at: string;
  show_in_app: boolean; emailed_at: string | null; email_attempts: number;
};
export type AirspaceData = {
  id: string; source: string; source_ref: string | null; country_code: string; category: string; name: string;
  lower_limit_m: number | null; upper_limit_m: number | null; geometry: Json; valid_from: string | null; valid_to: string | null;
  effective_cycle: string | null; licence: string | null; retrieved_at: string; created_at: string;
  min_lat: number | null; min_lon: number | null; max_lat: number | null; max_lon: number | null;
};
export type NotamRow = {
  id: string; source: string; notam_id: string; country_code: string; q_code: string | null; latitude: number | null; longitude: number | null;
  radius_nm: number | null; lower_limit_ft: number | null; upper_limit_ft: number | null; valid_from: string | null; valid_to: string | null;
  raw_text: string; retrieved_at: string; created_at: string;
};
export type JobStatus = "enquiry" | "quoted" | "scheduled" | "in_progress" | "completed" | "cancelled";
export type DocumentKind = "site_assessment" | "risk_assessment" | "preflight_checklist" | "operational_notes" | "postflight_report" | "client_report" | "other";
export type DocumentStatus = "draft" | "final" | "archived";
export type Customer = {
  id: string; organisation_id: string; created_by: string | null; name: string; company: string | null; email: string | null; phone: string | null;
  address_line1: string | null; address_line2: string | null; town: string | null; postcode: string | null; country_code: string; notes: string | null;
  created_at: string; updated_at: string;
};
export type Job = {
  id: string; organisation_id: string; created_by: string | null; customer_id: string | null; title: string; status: JobStatus;
  location_label: string | null; latitude: number | null; longitude: number | null; scheduled_start: string | null; scheduled_end: string | null;
  drone_ids: string[]; requirements: string | null; notes: string | null; quote_pence: number | null; created_at: string; updated_at: string;
};
export type DocumentTemplate = {
  id: string; organisation_id: string | null; kind: DocumentKind; name: string; schema: Json; version: number; created_at: string; updated_at: string;
};
export type DocumentRow = {
  id: string; organisation_id: string; created_by: string | null; template_id: string | null; kind: DocumentKind; title: string;
  job_id: string | null; mission_id: string | null; drone_id: string | null; content: Json; file_path: string | null; status: DocumentStatus;
  created_at: string; updated_at: string;
};
export type IntegrationStatus = {
  key: string; label: string; configured: boolean; last_success_at: string | null; last_error_at: string | null;
  last_error: string | null; stale_after: string; updated_at: string;
};

export type AuditLog = {
  id: number; organisation_id: string | null; actor_id: string | null; action: string; table_name: string;
  record_id: string | null; changes: Json | null; created_at: string;
};
export type AdminUserRow = {
  id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null;
  organisation_id: string | null; tier: PlanTier; status: SubscriptionStatus; complimentary: boolean;
  stripe_customer_id: string | null; is_admin: boolean; drones: number; flight_logs: number;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, "id">;
      organisations: Table<Organisation, "name">;
      memberships: Table<Membership, "organisation_id" | "user_id">;
      platform_admins: Table<{ user_id: string; created_at: string }, "user_id">;
      stripe_events: Table<{ id: string; type: string; processed_at: string }, "id" | "type">;
      audit_logs: Table<AuditLog, "action" | "table_name">;
      subscriptions: Table<Subscription, "organisation_id">;
      drones: Table<Drone, "organisation_id" | "manufacturer" | "model">;
      batteries: Table<Battery, "organisation_id" | "label">;
      maintenance_records: Table<MaintenanceRecord, "organisation_id" | "kind" | "title">;
      missions: Table<Mission, "organisation_id" | "name">;
      flight_logs: Table<FlightLog, "organisation_id" | "started_at" | "duration_min">;
      flight_locations: Table<FlightLocation, "organisation_id" | "name" | "latitude" | "longitude">;
      flight_checks: Table<FlightCheck, "organisation_id" | "latitude" | "longitude" | "planned_start" | "outcome" | "data_mode">;
      notifications: Table<Notification, "user_id" | "kind" | "title">;
      airspace_data: Table<AirspaceData, "source" | "category" | "name" | "geometry" | "retrieved_at">;
      notams: Table<NotamRow, "source" | "notam_id" | "raw_text" | "retrieved_at">;
      integration_status: Table<IntegrationStatus, "key" | "label">;
      customers: Table<Customer, "organisation_id" | "name">;
      jobs: Table<Job, "organisation_id" | "title">;
      document_templates: Table<DocumentTemplate, "kind" | "name">;
      documents: Table<DocumentRow, "organisation_id" | "kind" | "title">;
    };
    Views: { [_ in never]: never };
    Functions: {
      org_tier: { Args: { org: string }; Returns: PlanTier };
      is_platform_admin: { Args: Record<string, never>; Returns: boolean };
      refresh_notifications: { Args: Record<string, never>; Returns: number };
      refresh_all_notifications: { Args: Record<string, never>; Returns: number };
      admin_overview: { Args: Record<string, never>; Returns: Json };
      admin_users: { Args: { search?: string | null; max_rows?: number }; Returns: AdminUserRow[] };
    };
    Enums: { plan_tier: PlanTier };
    CompositeTypes: { [_ in never]: never };
  };
};
