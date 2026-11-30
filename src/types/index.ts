// Core data models for PestControl99 CRM

export interface Client {
  id: number;
  full_name: string;
  mobile: string;
  email?: string;
  state?: string;
  city?: string;
  flat_number?: string;
  building_name?: string;
  landmark?: string;
  area?: string;
  address?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * partner   — 40/60 share, sees the open booking broadcast in the partner app.
 * salaried  — fixed salary, no 40% pool share.
 * secondary — 40/60 share like a partner, but no broadcast: office staff
 *             assign each booking manually.
 */
export type TechnicianType = 'partner' | 'salaried' | 'secondary';

/**
 * The technician's work status, set by the CRM desk.
 *
 * These are the only three values the backend accepts, and the partner app
 * reads the same field — there is no separate app-side status.
 *
 * active    — available for work; sees the app booking pool.
 * on_leave  — temporarily away; no broadcast, no push, cannot accept a job.
 * suspended — blocked; also hidden from the assign dropdown.
 */
export type TechnicianStatus = 'active' | 'on_leave' | 'suspended';

/** A dated note against a technician, newest first. Append-only. */
export interface TechnicianRemark {
  id: number;
  technician?: number;
  remark: string;
  /** Date the remark refers to, which may predate when it was typed. */
  remark_date: string;
  remark_time: string;
  created_by?: number | null;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export interface TechnicianRemarkFormData {
  remark: string;
  remark_date: string;
  remark_time: string;
}

export interface Technician {
  id: number;
  name: string;
  mobile: string;
  phone?: string;
  age?: number;
  alternative_mobile?: string;
  /** Full address where this technician lives or works from. */
  address?: string;
  /** City and area they are based in. Separate from service areas. */
  location?: string;
  is_active: boolean;
  service_area?: string;
  city?: string;
  /** Master City IDs this technician serves (structured service areas). */
  service_cities?: Array<{
    id: number;
    name: string;
    is_active?: boolean;
    state?: number;
    state_name?: string | null;
  }>;
  /** Write-only on create/update — replaces prior service cities. */
  service_city_ids?: number[];
  last_active?: string;
  active_jobs?: number;
  has_partner_app?: boolean;
  partner_app_approved?: boolean;
  partner_id?: number | null;
  partner_name?: string | null;
  technician_type?: TechnicianType;
  branch?: string;
  aadhaar?: string;
  pan?: string;
  security_deposit_amount?: number | string;
  security_deposit_status?: 'pending' | 'collected' | 'refunded';
  /** Canonical pest services this technician handles (Termite, Rodent, …). */
  base_services?: string[];
  /**
   * Service eligibility. New technicians start with all four enabled (same
   * default the API applies to existing technicians).
   */
  accepts_one_time_jobs?: boolean;
  accepts_amc_jobs?: boolean;
  accepts_standard_service?: boolean;
  accepts_premium_service?: boolean;
  /**
   * Present on GET /technicians/active/?job_id=. False means the desk can see
   * this person but must not assign them to that booking.
   */
  service_eligible?: boolean | null;
  service_ineligibility_reason?: string | null;
  /** @deprecated Prefer base_services — kept in sync by the API. */
  skills?: string[];
  star_rating?: number | string;
  presence_status?: TechnicianStatus;
  /** Server-rendered label for presence_status ("On Leave"). */
  presence_label?: string;
  /** False when on leave, suspended, or deactivated. */
  is_available_for_work?: boolean;
  suspended_at?: string | null;
  suspend_reason?: string;
  reactivated_at?: string | null;
  /** Newest-first remark history. */
  remarks?: TechnicianRemark[];
  latest_remark?: TechnicianRemark | null;
  active_job_details?: {
    id: number;
    client__full_name: string;
    service_type: string;
    client_name?: string;
    service?: string;
  }[];
  /**
   * Open bookings on the assign-popup booking's calendar day.
   * Present on GET /technicians/active/?job_id=.
   */
  lineup_bookings?: TechnicianLineupBooking[];
  /** This booking and its service lines already assigned to the technician. */
  assigned_service_lines?: TechnicianAssignedServiceLine[];
  created_at: string;
  updated_at: string;
}

/** One open booking already on the technician for the lineup day. */
export interface TechnicianLineupBooking {
  id: number;
  client_name?: string;
  service_type?: string;
  status?: string;
  schedule_datetime?: string | null;
  time_slot?: string;
  city?: string;
  location?: string;
  role?: 'lead' | 'crew' | string;
  this_booking?: boolean;
}

/** A service line of the booking currently being assigned. */
export interface TechnicianAssignedServiceLine {
  id: number;
  client_name?: string;
  service_type?: string;
  status?: string;
  schedule_datetime?: string | null;
  time_slot?: string;
  city?: string;
  location?: string;
  role?: 'lead' | 'crew' | string;
  this_booking?: boolean;
}

/** CRM technician edit page — monthly earnings + completed bookings. */
export interface TechnicianMonthlyPerformance {
  technician_id: number;
  technician_name: string;
  technician_type?: TechnicianType | string;
  year: number;
  month: number;
  month_label: string;
  monthly_earnings: string | number;
  monthly_bookings: number;
  earnings_note?: string;
  monthly_stats?: Array<{
    month: number;
    name: string;
    completed?: number;
    revenue?: number;
    avg_rating?: number | null;
  }>;
  recent_feedbacks?: unknown[];
}

export type PackageTier = 'standard' | 'premium';
export type PaymentModel = 'revenue_sharing' | 'salaried';
export type PayoutStatus =
  | 'legacy_exempt'
  | 'not_applicable'
  | 'pending'
  | 'held'
  | 'approved'
  | 'paid'
  | 'cancelled';

export interface JobCardTechnicianParticipation {
  id: number;
  jobcard: number;
  technician: number;
  technician_name?: string;
  technician_mobile?: string;
  technician_type?: TechnicianType;
  partner?: number | null;
  partner_name?: string | null;
  role: 'lead' | 'crew';
  attendance_status: 'assigned' | 'checked_in' | 'completed' | 'absent';
  checked_in_at?: string | null;
  checked_out_at?: string | null;
  is_payout_eligible: boolean;
  share_percent_snapshot?: number | string | null;
  payout_amount_snapshot?: number | string;
  created_at: string;
  updated_at: string;
}

export interface FeatureFlags {
  REVENUE_MODEL_V2: boolean;
}

export type SettlementCadence = 'weekly' | 'monthly';
export type SettlementStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'paid'
  | 'cancelled';

export interface SettlementLineItem {
  id: number;
  settlement: number;
  job: number;
  job_code?: string;
  participation?: number | null;
  technician_name?: string | null;
  partner_earning?: number | null;
  earning_type: 'revenue_share' | 'incentive' | 'deduction';
  amount: number | string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface TechnicianSettlement {
  id: number;
  technician: number;
  technician_name?: string;
  technician_mobile?: string;
  partner?: number | null;
  partner_name?: string | null;
  period_start: string;
  period_end: string;
  cadence: SettlementCadence;
  status: SettlementStatus;
  gross_amount: number | string;
  incentive_amount: number | string;
  deduction_amount: number | string;
  net_amount: number | string;
  notes?: string;
  approved_at?: string | null;
  approved_by_name?: string | null;
  paid_at?: string | null;
  paid_by_name?: string | null;
  line_count?: number;
  line_items?: SettlementLineItem[];
  created_at: string;
  updated_at: string;
}

export interface LatestRemarkSummary {
  id: number | null;
  remark: string;
  remark_type?: string;
  created_by_name?: string;
  created_at?: string | null;
}

export interface InquiryRemarkEntry {
  id: number;
  remark: string;
  remark_type: string;
  created_by?: number | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  inquiry?: number;
  lead?: number;
  client?: number;
}

/** BookingClientReport snapshot row (name + mobile + remarks). */
export interface BookingReportClient {
  id: number;
  name: string;
  mobile: string;
  remarks_count: number;
  latest_remark?: LatestRemarkSummary | null;
  created_at: string;
  updated_at: string;
}

export interface BookingReportClientFilters {
  name?: string;
  mobile?: string;
  number?: string;
  search?: string;
  q?: string;
  page?: number;
  page_size?: number;
  ordering?: string;
}

export interface ServiceRateInfo {
  plan: string;
  items: { pest: string; rate: number }[];
  total: number | null;
  display_total: number | null;
  rate_label: string | null;
  has_service_rate: boolean;
  area_label?: string | null;
  rate_note?: string | null;
}

export interface Inquiry {
  id: number;
  name: string;
  mobile: string;
  email?: string;
  message: string;
  service_interest: string;
  state?: string;
  city?: string;
  flat_number?: string;
  building_name?: string;
  landmark?: string;
  area?: string;
  status: 'New' | 'Inspection Requested' | 'Contacted' | 'Converted' | 'Closed';
  is_read?: boolean;
  premise_type?: string;
  premise_size?: string;
  pest_problems?: string;
  estimated_price?: number | string;
  is_inspection_required?: boolean;
  service_frequency?: string;
  remark?: string | null;
  latest_remark?: LatestRemarkSummary | null;
  remark_count?: number;
  /** True when the lead has no comment, or the comment is older than a later lead change. */
  needs_comment_update?: boolean;
  /** Backend-derived: required | added */
  comment_status?: 'required' | 'added';
  service_rate_info?: ServiceRateInfo;
  reminder_date?: string | null;
  reminder_time?: string | null;
  reminder_note?: string | null;
  is_reminder_done?: boolean;
  created_by?: number;
  created_by_name?: string;
  converted_by?: number;
  converted_by_name?: string;
  /** True when any JobCard exists for this inquiry mobile (or linked_jobcard). */
  has_booking?: boolean;
  /** Inverse of has_booking — show Not Booked chip when true. */
  not_booked?: boolean;
  linked_jobcard?: number | null;
  created_at: string;
  updated_at: string;
}

/** Leads from deepcleaning99.com — separate from pest Website Leads. */
export interface DeepCleaningInquiry {
  id: number;
  name: string;
  mobile: string;
  email?: string | null;
  city: string;
  area?: string;
  address?: string;
  segment?: string;
  service: string;
  package_name?: string;
  package_id?: string;
  quantity?: string;
  unit?: string;
  plan?: string;
  property_size?: string;
  property_type?: string;
  preferred_date?: string | null;
  preferred_date_display?: string;
  preferred_time?: string;
  estimated_price?: number | string | null;
  regular_price?: number | string | null;
  discount_amount?: number | string | null;
  notes?: string;
  booking_session_id?: string | null;
  page_url?: string | null;
  source?: string;
  status: 'New' | 'Contacted' | 'Converted' | 'Closed';
  is_read?: boolean;
  remark?: string | null;
  latest_remark?: LatestRemarkSummary | null;
  remark_count?: number;
  needs_comment_update?: boolean;
  comment_status?: 'required' | 'added';
  received_display?: string;
  booking_id?: number | null;
  booking_code?: string;
  created_at: string;
  updated_at: string;
}

export interface DeepCleaningTechnician {
  id: number;
  name: string;
  mobile: string;
  age?: number | null;
  alternative_mobile?: string | null;
  address?: string;
  location?: string;
  cities: string[];
  localities?: Array<{ city: string; name: string }>;
  services: string[];
  presence_status: 'active' | 'on_leave' | 'suspended';
  presence_label?: string;
  is_active: boolean;
  is_available_for_work?: boolean;
  created_at: string;
  updated_at: string;
}

export type DeepCleaningBookingStatus = 'Pending' | 'On Process' | 'Done' | 'Cancelled';

export interface DeepCleaningBooking {
  id: number;
  code: string;
  inquiry?: number | null;
  technician?: number | null;
  technician_name?: string;
  technician_mobile?: string;
  name: string;
  mobile: string;
  email?: string | null;
  city: string;
  area?: string;
  address?: string;
  segment?: string;
  service: string;
  package_name?: string;
  package_id?: string;
  quantity?: string;
  unit?: string;
  plan?: string;
  property_size?: string;
  property_type?: string;
  preferred_date?: string | null;
  preferred_date_display?: string;
  preferred_time?: string;
  price?: number | string | null;
  notes?: string;
  status: DeepCleaningBookingStatus;
  assigned_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeepCleaningBookingStatusCounts {
  all: number;
  Pending: number;
  'On Process': number;
  Done: number;
  Cancelled: number;
}

export type CRMInquiryStatus = 'New' | 'Contacted' | 'Converted' | 'Closed';

export type PartnerReferralPartnerStatus = 'pending' | 'in_progress' | 'successful' | 'closed';

export interface PartnerReferral {
  id: number;
  client_name: string;
  mobile: string;
  area: string;
  partner_id: number;
  partner_name: string;
  partner_mobile: string;
  partner_role: string;
  crm_inquiry_id: number | null;
  crm_status: CRMInquiryStatus;
  partner_status: PartnerReferralPartnerStatus;
  partner_status_label: string;
  referred_at: string;
  inquiry_date: string | null;
  inquiry_time: string | null;
  created_at: string;
  updated_at: string;
}
export type PestType = string; // Using string for maximum flexibility in CRM

export interface CRMInquiry {
  id: number;
  name: string;
  mobile: string;
  location?: string;
  master_country?: number;
  master_country_name?: string;
  master_state?: number;
  master_state_name?: string;
  master_city?: number;
  master_city_name?: string;
  master_location?: number;
  master_location_name?: string;
  pest_type: PestType;
  remark?: string | null;
  latest_remark?: LatestRemarkSummary | null;
  remark_count?: number;
  service_rate_info?: ServiceRateInfo;
  service_frequency?: string;
  inquiry_date: string;
  inquiry_time: string;
  status: CRMInquiryStatus;
  is_read?: boolean;
  created_by?: number;
  created_by_name?: string;
  converted_by?: number;
  converted_by_name?: string;
  reminder_date?: string | null;
  reminder_time?: string | null;
  reminder_note?: string | null;
  is_reminder_done?: boolean;
  /** True when any JobCard exists for this CRM inquiry mobile. */
  has_booking?: boolean;
  /** Inverse of has_booking — show Not Booked chip when true. */
  not_booked?: boolean;
  created_at: string;
  updated_at: string;
}

export interface JobCard {
  id: number;
  code: string;
  client: number;
  client_name: string;
  client_mobile: string;
  client_email?: string;
  client_state?: string;
  client_city?: string;
  client_address?: string;
  client_notes?: string;
  flat_number?: string;
  building_name?: string;
  landmark?: string;
  area?: string;
  job_type: 'Customer' | 'Society';
  commercial_type: 'home' | 'hotel' | 'society' | 'villa' | 'office' | 'other';
  is_price_estimated: boolean;
  service_category?: 'One-Time Service' | 'AMC';
  property_type?: string;
  visit_type?: string | null;
  source_service?: string | null;
  is_auto_generated?: boolean;
  service_timeline?: ServiceTimelineVisit[];
  bhk_size?: '1 RK' | '1 BHK' | '2 BHK' | '3 BHK' | '4 BHK';
  contract_duration?: string;
  society_billing_type?: 'Free' | 'Paid' | null;
  is_paused?: boolean;
  is_service_call?: boolean;
  is_amc_main_booking?: boolean;
  is_followup_visit?: boolean;
  included_in_amc?: boolean;
  status: 'Upcoming' | 'Pending' | 'On Process' | 'Done' | 'Cancelled';
  booking_category?: 'normal_booking' | 'service_call' | 'complaint_call' | 'amc_followup';
  payment_status?: string;
  payment_status_display?: string;
  payment_mode?: 'Cash' | 'Online';
  total_amount?: number | string;
  paid_amount?: number | string;
  pending_amount?: number | string;
  gst_paid?: boolean | null;
  has_extra_amount?: boolean;
  extra_amount?: number | string;
  gst_mode?: 'GST_INCLUSIVE' | 'GST_EXCLUSIVE';
  gst_rate?: number | string;
  original_service_price?: number | string | null;
  taxable_amount?: number | string | null;
  gst_amount?: number | string | null;
  final_payable_amount?: number | string | null;
  overridden_price?: number | string | null;
  service_type: string;
  service_items?: ServiceItemConfig[];
  schedule_datetime: string;
  completed_at?: string;
  booking_priority?: number;
  time_slot?: string;
  state?: string;
  city?: string;
  master_country?: number;
  master_country_name?: string;
  master_state?: number;
  master_state_name?: string;
  master_city?: number;
  master_city_name?: string;
  master_location?: number;
  master_location_name?: string;
  full_address?: string;
  price?: number | string;
  price_display?: string;
  requires_payment_on_completion?: boolean;
  booking_type?: string;
  assigned_to?: string;
  technician?: number | null;
  technician_name?: string;
  technician_mobile?: string;
  partner?: number | null;
  partner_name?: string | null;
  partner_status?: string;
  sent_to_app?: boolean;
  sent_to_app_at?: string | null;
  job_start_selfie_url?: string | null;
  reference?: string;
  customer_type?: string;
  next_service_date?: string;
  service_cycle?: number;
  max_cycle?: number;
  parent_job?: number | null;
  notes?: string;
  extra_notes?: string;
  cancellation_reason?: string;
  removal_remarks?: string;
  reminder_date?: string | null;
  reminder_time?: string | null;
  reminder_note?: string | null;
  is_reminder_done?: boolean;
  is_complaint_call?: boolean;
  /** booking | service | complaint — from customer-history grouping */
  history_role?: 'booking' | 'service' | 'complaint' | string;
  /** Original booking this row belongs under (package root / complaint parent). */
  root_booking_id?: number;
  complaint_type?: string;
  complaint_note?: string;
  complaint_status?: string;
  complaint_parent_booking?: number;
  priority?: 'Low' | 'Medium' | 'High';
  created_by?: number;
  created_by_name?: string;
  on_process_by?: number;
  on_process_by_name?: string;
  done_by?: number;
  done_by_name?: string;
  created_at: string;
  updated_at: string;
  package_tier?: PackageTier | '';
  payment_model?: PaymentModel | '';
  technician_share_percent?: number | string;
  company_share_percent?: number | string;
  planned_visit_count?: number | null;
  discount_amount?: number | string;
  visit_revenue_amount?: number | string;
  technician_pool_amount?: number | string;
  company_share_amount?: number | string;
  visit_payout_amount?: number | string;
  payout_status?: PayoutStatus;
}

export interface TodayTechnicianJob {
  id: number;
  customer_name: string;
  customer_mobile: string;
  service_type: string;
  price_label: string;
  location: string;
  status: string;
  time_slot: string;
}

export interface TodayTechnicianGroup {
  id: number;
  name: string;
  mobile: string;
  booking_count: number;
  locations: string[];
  jobs: TodayTechnicianJob[];
}

export interface TodayTechnicianReport {
  date: string;
  technician_count: number;
  booking_count: number;
  technicians: TodayTechnicianGroup[];
}

export interface PartnerJobSelfie {
  id: number;
  code: string;
  client_name: string;
  partner_name: string;
  technician_name: string;
  started_at: string | null;
  schedule_datetime: string;
  selfie_url: string;
  status: string;
  partner_status: string;
}

export interface Renewal {
  id: number;
  jobcard: number;
  jobcard_code: string;
  client_name: string;
  is_paused: boolean;
  due_date: string;
  status: 'Due' | 'Completed';
  renewal_type: 'Contract' | 'Monthly';
  urgency_level: 'High' | 'Medium' | 'Normal';
  urgency_color: string;
  remarks?: string;
  created_by?: number;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_active: boolean;
  date_joined: string;
}

export interface StaffUser {
  id: number;
  name: string;
  mobile: string;
  role: 'Super Admin' | 'Admin' | 'Staff' | 'Technician' | 'Blog User';
  role_display: string;
  password?: string;
  is_active: boolean;
  date_joined: string;
  partner_app_ready?: boolean;
  partner_id?: number | null;
  technician_id?: number | null;
}

export interface StaffSummary {
  total: number;
  active: number;
  super_admins: number;
  technicians: number;
  blog_users: number;
}

export interface ActivityLog {
  id: number;
  user: number;
  staff_name: string;
  action: string;
  booking_id?: string;
  details?: string;
  created_at: string;
}

export interface Reminder {
  id: number;
  inquiry_type: 'crm' | 'website' | 'booking';
  inquiry_id: number;
  customer_name: string;
  mobile_number: string;
  reminder_date: string;
  reminder_time?: string;
  note: string;
  created_by?: number;
  created_by_name?: string;
  status: 'pending' | 'completed';
  created_at: string;
}

// API Response types
export interface InquiryStatusCounts {
  all: number;
  New: number;
  'Inspection Requested'?: number;
  Contacted: number;
  Converted: number;
  Closed: number;
}

export interface InquiryReadCounts {
  all: number;
  unread: number;
  read: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
  status_counts?: InquiryStatusCounts;
  read_counts?: InquiryReadCounts;
  summary?: StaffSummary;
}

export interface ApiErrorResponse {
  detail?: string;
  message?: string;
  errors?: Record<string, string[]>;
}

// Auth types
export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export type CRMRole = 'super_admin' | 'admin' | 'staff' | 'blog_user';

export interface AuthTokens {
  access: string;
  refresh: string;
  user_id?: number;
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  is_staff?: boolean;
  is_superuser?: boolean;
  role?: CRMRole;
  role_display?: string;
}

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  role?: CRMRole;
  role_display?: string;
}

// Form types
export interface ClientFormData {
  full_name: string;
  mobile: string;
  email?: string;
  state?: string;
  city?: string;
  flat_number?: string;
  building_name?: string;
  landmark?: string;
  area?: string;
  address?: string;
  notes?: string;
}

export interface InquiryFormData {
  name: string;
  mobile: string;
  email?: string;
  message: string;
  service_interest: string;
  state?: string;
  city?: string;
  flat_number?: string;
  building_name?: string;
  landmark?: string;
  area?: string;
  remark?: string;
  reminder_date?: string | null;
  reminder_time?: string | null;
  reminder_note?: string | null;
  is_reminder_done?: boolean;
}

export interface CRMInquiryFormData {
  name: string;
  mobile: string;
  location?: string;
  master_country?: number;
  master_state?: number;
  master_city?: number;
  master_location?: number;
  pest_type: PestType;
  remark?: string;
  service_frequency?: string;
  inquiry_date: string;
  inquiry_time: string;
  status?: CRMInquiryStatus;
  reminder_date?: string | null;
  reminder_time?: string | null;
  reminder_note?: string | null;
  is_reminder_done?: boolean;
}

export interface ReminderFormData {
  inquiry_type: 'crm' | 'website' | 'booking';
  inquiry_id: number;
  customer_name: string;
  mobile_number: string;
  reminder_date: string;
  reminder_time?: string;
  note: string;
  status?: 'pending' | 'completed';
}

export interface ServiceItemConfig {
  service: string;
  plan: string;
  area: string;
  /** Catalog / staff base before discount. */
  baseAmount?: number;
  /** Per-service discount (API may also send `discount`). */
  discount?: number;
  /** Net final amount used by ledger (API field `amount`). */
  amount: number;
  base_amount?: number;
}

export interface ServiceTimelineVisit {
  id: number;
  code: string;
  service_name?: string | null;
  visit_number?: number;
  total_visits?: number;
  visit_type?: string | null;
  scheduled_date?: string | null;
  next_scheduled_date?: string | null;
  status: string;
  technician_name?: string | null;
  completed_at?: string | null;
  is_auto_generated?: boolean;
}

export interface JobCardFormData {
  client?: number;
  client_name: string;
  client_mobile: string;
  client_email?: string;
  client_state?: string;
  client_city: string;
  client_address: string;
  client_notes?: string;
  job_type: 'Customer' | 'Society';
  commercial_type: 'home' | 'hotel' | 'society' | 'villa' | 'office' | 'other';
  is_price_estimated: boolean;
  service_category?: string;
  property_type?: string;
  bhk_size?: string;
  is_paused: boolean;
  service_type: string;
  service_items?: ServiceItemConfig[];
  schedule_datetime: string;
  time_slot?: string;
  state?: string;
  city?: string;
  master_country?: number;
  master_state?: number;
  master_city?: number;
  master_location?: number;
  full_address?: string;
  status: string;
  payment_status?: string;
  payment_mode?: 'Cash' | 'Online';
  payment_collection_type?: 'full' | 'half' | 'custom';
  completion_paid_amount?: number;
  completion_pending_amount?: number;
  payment_remarks?: string;
  gst_paid?: boolean | null;
  has_extra_amount?: boolean;
  extra_amount?: number | string;
  assigned_to?: string;
  technician?: number | null;
  price: number | string;
  next_service_date?: string;
  service_cycle?: number;
  max_cycle?: number;
  parent_job?: number | null;
  contract_duration?: string;
  society_billing_type?: 'Free' | 'Paid' | null;
  reference?: string;
  notes?: string;
  extra_notes?: string;
  cancellation_reason?: string;
  removal_remarks?: string;
  reminder_date?: string | null;
  reminder_time?: string | null;
  reminder_note?: string | null;
  is_reminder_done?: boolean;
  is_amc_main_booking?: boolean;
  is_followup_visit?: boolean;
  included_in_amc?: boolean;
  is_complaint_call?: boolean;
  package_tier?: PackageTier | '';
  payment_model?: PaymentModel | '';
  technician_share_percent?: number | string;
  company_share_percent?: number | string;
  planned_visit_count?: number | null;
  discount_amount?: number | string;
}

// Filter types
export interface ClientFilters {
  search?: string;
  city?: string;
  state?: string;
  is_active?: boolean;
  ordering?: string;
}

export interface InquiryFilters {
  search?: string;
  status?: string;
  state?: string;
  city?: string;
  is_read?: boolean;
  /** booked | not_booked */
  booking?: string;
  from?: string;
  to?: string;
  ordering?: string;
}

export interface CRMInquiryFilters {
  search?: string;
  status?: string;
  pest_type?: string;
  inquiry_date?: string;
  /** booked | not_booked */
  booking?: string;
  from?: string;
  to?: string;
  ordering?: string;
}

export interface ReminderFilters {
  search?: string;
  status?: string;
  inquiry_type?: string;
  ordering?: string;
}

export interface JobCardFilters {
  search?: string;
  status?: string;
  state?: string;
  city?: string;
  service_type?: string;
  service_category?: string;
  payment_status?: string;
  job_type?: string;
  assigned_to?: string;
  from?: string;
  to?: string;
  ordering?: string;
}

export interface RenewalFilters {
  search?: string;
  urgency?: string;
  status?: string;
  ordering?: string;
}

// Dashboard types
export interface DashboardStats {
  inquiries: {
    new: number;
    contacted: number;
    converted: number;
    closed: number;
  };
  jobcards: {
    total: number;
    enquiry: number;
    wip: number;
    done: number;
    hold: number;
    cancel: number;
    inactive: number;
  };
  renewals: {
    due: number;
    overdue: number;
    upcoming: number;
  };
  payments: {
    paid: number;
    unpaid: number;
  };
  clients?: {
    total: number;
    active: number;
    inactive: number;
  };
}

// Dashboard Statistics API Response
export interface DashboardStatisticsResponse {
  total_inquiries: number;
  total_web_inquiries?: number;
  total_crm_inquiries?: number;
  total_job_cards: number;
  selected_booking_amount?: number;
  total_clients: number;
  total_technicians?: number;
  total_quotations?: number;
  approved_quotations?: number;
  converted_quotations?: number;
   today_revenue?: number;
  yesterday_revenue?: number;
  month_revenue?: number;
  range_revenue?: number;
  revenue_target?: number;
  month_achievement_pct?: number;
  last_month_revenue?: number;
  revenue_growth_pct?: number;
  today_growth_pct?: number;
  jobs_done_month?: number;
  avg_ticket_month?: number;
  category_stats?: {
    one_time: number;
    amc: number;
  };
  status_stats?: {
    pending: number;
    on_process: number;
    done: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    hold: number;
  };
  job_type_stats?: {
    individual: number;
    society: number;
  };
  city_stats?: Array<{
    city: string;
    count: number;
  }>;
  range_booking_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  range_service_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  range_complaint_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  range_booking_count?: number;
  range_service_call_count?: number;
  range_complaint_call_count?: number;
  today_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  today_service_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  today_complaint_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  today_booking_count?: number;
  today_booking_amount?: number;
  today_service_call_count?: number;
  today_complaint_call_count?: number;
  tomorrow_booking_count?: number;
  tomorrow_city_stats?: Array<{
    city: string;
    count: number;
  }>;
  total_complaint_calls?: number;
  property_type_stats?: Array<{
    property_type: string;
    count: number;
  }>;
  sharing_breakdown?: RevenueSharingBreakdown;
  status: string;
  timestamp: string;
  cache_hit: boolean;
}

export interface RevenueSharingDayRow {
  date: string;
  bookings: number;
  revenue: number;
  technician_share: number;
  company_share: number;
}

export interface RevenueSharingMonthRow {
  year: number;
  month: number;
  month_label: string;
  bookings: number;
  revenue: number;
  technician_share: number;
  company_share: number;
}

export interface RevenueSharingBreakdown {
  from: string;
  to: string;
  technician_percent: number;
  company_percent: number;
  summary: {
    bookings: number;
    revenue: number;
    technician_share: number;
    company_share: number;
  };
  daily: RevenueSharingDayRow[];
  monthly: RevenueSharingMonthRow[];
}

export interface DashboardCounts {
  website_leads_unread: number;
  crm_inquiries_unread: number;
  complaint_calls: number;
  reminders: number;
  feedbacks: number;
  pending_quotations: number;
}

export interface StaffPerformance {
  staff_id: number;
  staff_name: string;
  total_inquiries_created: number;
  website_inquiries_converted: number;
  crm_inquiries_converted: number;
  total_bookings_created: number;
  total_on_process_updates: number;
  total_done_updates: number;
  total_complaint_calls_created: number;
  total_reminders_created: number;
  /** Remark-Based Call Activities in the selected period (CRM + Website). */
  remark_call_activities?: number;
  remark_call_activities_crm?: number;
  remark_call_activities_website?: number;
  conversion_rate: number;
}

export interface RemarkCallActivityTodayRow {
  staff_id: number;
  staff_name: string;
  count: number;
  crm_count: number;
  website_count: number;
}

export interface RemarkCallActivityStaffRow {
  staff_id: number;
  staff_name: string;
  today: number;
  today_crm: number;
  today_website: number;
  yesterday: number;
  last_7_days: number;
  this_month: number;
  total: number;
  total_crm: number;
  total_website: number;
  custom?: number;
  custom_crm?: number;
  custom_website?: number;
}

export interface RemarkCallActivityReport {
  label: string;
  timezone: string;
  as_of: string;
  filters: {
    staff_id: number | null;
    from: string | null;
    to: string | null;
  };
  today: RemarkCallActivityTodayRow[];
  /** Active date-filter board (today, or custom from/to range). */
  selected?: RemarkCallActivityTodayRow[];
  selected_label?: string;
  staff: RemarkCallActivityStaffRow[];
}

export interface Feedback {
  id: number;
  booking: number;
  booking_code: string;
  client_name: string;
  technician_name: string;
  service_name: string;
  service_date: string;
  rating: number;
  remark?: string;
  technician_behavior: 'excellent' | 'good' | 'average' | 'poor';
  feedback_type: string;
  token: string;
  created_at: string;
}


export interface TechnicianDailyServiceCount {
  service_type: string;
  count: number;
}

export interface TechnicianDailyCityEarning {
  city: string;
  completed_jobs: number;
  earnings: string;
  technician_count?: number;
}

export interface TechnicianDailyBookingBrief {
  id: number;
  code?: string;
  service_type?: string;
  status?: string;
  schedule_datetime?: string | null;
  time_slot?: string;
  locality?: string;
  city?: string;
  location?: string;
}

export interface TechnicianDailyTypeRow {
  id: number;
  name: string;
  mobile: string;
  technician_type: string;
  city: string;
  completed_count: number;
  process_count?: number;
  performance_status?: 'Performed' | 'Not Performed' | string;
  services: TechnicianDailyServiceCount[];
  services_summary: string;
  earnings: string;
  city_earnings: TechnicianDailyCityEarning[];
  bookings?: TechnicianDailyBookingBrief[];
}

export interface TechnicianDailyTypeReport {
  date?: string | null;
  from?: string;
  to?: string;
  city?: string | null;
  booking_status?: string;
  technician_type: string;
  technician_type_label: string;
  performing_rule: string;
  performance_rule?: string;
  summary: {
    total_technicians: number;
    performing_count: number;
    non_performing_count: number;
    performed_count?: number;
    not_performed_count?: number;
    total_completed_jobs: number;
    total_process_jobs?: number;
    total_earnings: string;
  };
  performing: TechnicianDailyTypeRow[];
  non_performing: TechnicianDailyTypeRow[];
  performed?: TechnicianDailyTypeRow[];
  not_performed?: TechnicianDailyTypeRow[];
  city_earnings: TechnicianDailyCityEarning[];
}

export interface TechnicianPerformance {
  id: number;
  name: string;
  mobile: string;
  is_active: boolean;
  technician_type?: string;
  service_area?: string;
  city?: string;
  last_active?: string;
  assigned_count: number;
  completed_count: number;
  pending_count: number;
  on_process_count: number;
  service_calls_count: number;
  total_revenue: number;
  /** Technician payout (≈40% share / visit payout snapshot). */
  technician_share: number;
  avg_rating: number;
  feedback_count: number;
  completion_rate: number;
}

export interface TechnicianLedgerRow {
  job_id: number;
  booking_id: string;
  booking_date: string;
  customer_name: string;
  /** Client mobile for the booking (API may send client_mobile and/or client_number). */
  client_mobile?: string;
  client_number?: string;
  is_complaint_call?: boolean;
  is_service_call?: boolean;
  service_call_fee?: string;
  property_type?: string;
  service_type: string;
  city: string;
  booking_type: 'one_time' | 'amc' | 'contract' | 'contract_amc';
  booking_type_label: string;
  status: string;
  is_completed_visit: boolean;
  service_cycle?: number | null;
  planned_visits?: number | null;
  service_number?: string | null;
  /** Deprecated in CRM ledger UI; still returned by API for compatibility. */
  assigned_technicians?: string;
  technician_share_percent?: string;
  booking_amount: string;
  visit_revenue: string;
  technician_share: string;
  company_share: string;
  bonus: string;
  penalty: string;
  paid_amount: string;
  pending_amount: string;
  net_payable: string;
  payout_status: string;
  payout_status_label?: string;
  settlement_status?: 'settled' | 'unsettled' | 'legacy' | 'n_a' | string;
  settlement_status_label?: string;
  settlement_date?: string | null;
  customer_rating: number | null;
}

export interface TechnicianLedgerSummary {
  total_jobs: number;
  completed_jobs: number;
  one_time_jobs: number;
  amc_jobs: number;
  contract_jobs: number;
  service_call_jobs?: number;
  service_call_earning?: string;
  total_revenue_generated: string;
  booking_amount: string;
  technician_share: string;
  company_share: string;
  bonus: string;
  penalty: string;
  paid_amount: string;
  pending_amount: string;
  net_payable: string;
  average_rating: string;
}

export interface TechnicianLedgerPayment {
  id: number;
  period_start: string;
  period_end: string;
  status: string;
  gross_amount: string;
  bonus: string;
  penalty: string;
  net_amount: string;
  paid_at: string | null;
  paid_by: string | null;
  notes: string;
}

export interface TechnicianLedgerResponse {
  technician: {
    id: number;
    name: string;
    mobile: string;
    technician_type: string;
  };
  summary: TechnicianLedgerSummary;
  unsettled_payable?: string;
  earnings: {
    daily: string;
    monthly: string;
    lifetime: string;
  };
  payment_history: TechnicianLedgerPayment[];
  options: {
    cities: string[];
    service_types: string[];
    booking_types: Array<{ value: string; label: string }>;
    statuses: Array<{ value: string; label: string }>;
  };
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  next: boolean;
  previous: boolean;
  results: TechnicianLedgerRow[];
}

export interface TechnicianLedgerSettleResponse {
  settlement_id: number;
  net_amount: string;
  status: string;
  paid_at: string | null;
  job_count: number;
}

export interface GlobalSearchResult {
  id: number;
  title: string;
  subtitle: string;
  type: 'Customer' | 'Booking' | 'CRM Inquiry' | 'Website Lead' | 'Reminder';
  link: string;
  client_id?: number;
}

export interface CustomerHistory {
  client: Client;
  stats: {
    total_bookings: number;
    total_revenue: number;
    amc_revenue: number;
    paid_services: number;
    first_booking: string | null;
    last_service: string | null;
  };
  bookings: JobCard[];
  feedbacks: Feedback[];
  reminders: {
    id: number;
    type: string;
    date: string;
    time: string | null;
    note: string | null;
    status: string;
  }[];
  technicians: string[];
  upcoming: JobCard[];
}

export interface Country {
  id: number;
  name: string;
  code?: string;
  is_active: boolean;
}

export interface State {
  id: number;
  country: number;
  country_name: string;
  name: string;
  is_active: boolean;
}

export interface City {
  id: number;
  state: number;
  state_name: string;
  name: string;
  is_active: boolean;
}

export interface Location {
  id: number;
  city: number;
  city_name: string;
  name: string;
  is_active: boolean;
}

// Quotation Types
export type QuotationStatus = 'Draft' | 'Sent' | 'Approved' | 'Rejected' | 'Converted' | 'Expired';
export type QuotationType = 'Residential' | 'Commercial' | 'Society' | 'Office' | 'Restaurant' | 'Clinic/Hospital' | 'AMC Package' | 'One Time Service';

export interface QuotationItem {
  id?: number;
  service_name: string;
  frequency: string;
  quantity: number;
  rate: number;
  total: number;
  description?: string;
}

export interface QuotationScope {
  id?: number;
  title: string;
  content: string;
}

export interface QuotationPaymentTerm {
  id?: number;
  term: string;
  description?: string;
}

export interface Quotation {
  id: number;
  quotation_no: string;
  invoice_no?: string;
  reference_no?: string;
  customer_name: string;
  mobile: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  master_country?: number;
  master_country_name?: string;
  master_state?: number;
  master_state_name?: string;
  master_city?: number;
  master_city_name?: string;
  master_location?: number;
  master_location_name?: string;
  pincode?: string;
  contact_person?: string;
  company_name?: string;
  quotation_type: QuotationType;
  property_type?: string;
  template_service_type?: string;
  status: QuotationStatus;
  total_amount: number;
  discount: number;
  tax_amount: number;
  grand_total: number;
  gst_percent?: number;
  price_includes_gst?: boolean;
  base_amount?: number | string;
  is_amc: boolean;
  visit_count: number;
  contract_amount: number;
  expiry_date?: string;
  created_by?: number;
  created_by_name?: string;
  license_number: string;
  notes?: string;
  /** ISO datetime of latest remark (Asia/Kolkata); null when no remark. */
  last_remark_at?: string | null;
  terms_and_conditions?: string;
  items: QuotationItem[];
  scopes: QuotationScope[];
  payment_terms: QuotationPaymentTerm[];
  created_at: string;
  updated_at: string;
}

export interface QuotationFilters {
  search?: string;
  status?: string;
  quotation_type?: string;
  is_amc?: boolean;
  ordering?: string;
}

export interface QuotationFormData extends Partial<Omit<Quotation, 'id' | 'quotation_no' | 'created_at' | 'updated_at' | 'created_by_name'>> {
  items: QuotationItem[];
}

// ─── CRM Invoices ────────────────────────────────────────────────────────────

export interface InvoiceItem {
  id?: number;
  service: string;
  schedule?: string;
  technician?: string;
  amount: number | string;
  quantity?: number | string;
  rate?: number | string;
  sac_code?: string;
}

export interface Invoice {
  id: number;
  invoice_no: string;
  invoice_date: string;
  billed_by_name?: string;
  billed_by_address?: string;
  /** Seller/company GSTIN snapshot; empty string omits GSTIN from the PDF. */
  billed_by_gst_number?: string;
  customer_name: string;
  customer_mobile?: string;
  customer_address?: string;
  /** GSTIN snapshot stored on the invoice at create/edit time. */
  customer_gst_number?: string;
  booking_code?: string;
  booking_created_at?: string | null;
  next_service_date?: string | null;
  reference?: string;
  tax_amount?: number | string;
  subtotal?: number | string;
  grand_total?: number | string;
  notes?: string;
  supply_category?: "" | "B2B" | "B2C";
  customer_state?: string;
  place_of_supply?: string;
  sac_code?: string;
  gst_rate?: number | string;
  cgst_amount?: number | string;
  sgst_amount?: number | string;
  igst_amount?: number | string;
  payment_received?: number | string;
  balance_due?: number | string;
  customer_email?: string;
  payment_terms?: string;
  due_date?: string | null;
  is_cancelled?: boolean;
  note_kind?: "" | "credit" | "debit";
  bank_ifsc?: string;
  created_by?: number;
  created_by_name?: string;
  items: InvoiceItem[];
  created_at: string;
  updated_at: string;
}

export interface PurchaseBill {
  id: number;
  supplier_name: string;
  supplier_gstin: string;
  bill_number: string;
  bill_date: string;
  taxable_amount: string;
  cgst_amount: string;
  sgst_amount: string;
  igst_amount: string;
  total_amount: string;
  attachment?: string | null;
  attachment_name?: string;
  input_eligibility: "pending" | "eligible" | "not_eligible";
  notes?: string;
}

export interface InvoiceFormData extends Partial<Omit<Invoice, 'id' | 'created_at' | 'updated_at' | 'created_by_name' | 'subtotal' | 'grand_total'>> {
  items: InvoiceItem[];
}

// ─── Blog CMS ────────────────────────────────────────────────────────────────

export type BlogStatus = 'draft' | 'published';
export type BlogSchemaType = 'Article' | 'BlogPosting' | 'NewsArticle' | 'FAQPage' | 'HowTo' | 'Service' | 'LocalBusiness' | 'Organization' | 'WebPage' | 'BreadcrumbList' | 'Review' | 'Product' | 'QAPage' | 'VideoObject' | 'ImageObject';

export interface BlogCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  meta_title?: string;
  meta_description?: string;
  is_active: boolean;
  blog_count?: number;
  created_at: string;
  updated_at: string;
}

export interface BlogTag {
  id: number;
  name: string;
  slug: string;
  blog_count?: number;
  created_at: string;
  updated_at: string;
}

export interface BlogListItem {
  id: number;
  title: string;
  slug: string;
  status: BlogStatus;
  publish_date: string | null;
  category_name: string | null;
  author_name: string | null;
  reading_time: number;
  views_count: number;
  featured_image: string | null;
  image_thumbnail: string | null;
  created_at: string;
  updated_at: string;
}

export interface Blog {
  id: number;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  featured_image: string | null;
  featured_image_alt: string;
  featured_image_title: string;
  image_thumbnail: string | null;
  image_medium: string | null;
  meta_title: string;
  meta_description: string;
  target_keywords: string;
  canonical_url: string;
  schema_type: BlogSchemaType;
  og_title: string;
  og_description: string;
  status: BlogStatus;
  publish_date: string | null;
  author: number | null;
  author_name: string | null;
  category_detail: { id: number; name: string; slug: string } | null;
  tags_detail: { id: number; name: string; slug: string }[];
  category_id?: number | null;
  tag_ids?: number[];
  reading_time: number;
  views_count: number;
  created_at: string;
  updated_at: string;
}

export interface BlogFormData {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  featured_image?: File | null;
  featured_image_alt: string;
  featured_image_title: string;
  meta_title: string;
  meta_description: string;
  target_keywords: string;
  canonical_url: string;
  schema_type: BlogSchemaType;
  og_title: string;
  og_description: string;
  status: BlogStatus;
  category_id?: number | null;
  tag_ids?: number[];
}

export interface BlogDashboardStats {
  total_blogs: number;
  published: number;
  drafts: number;
  total_views: number;
  top_blogs: BlogListItem[];
}

export interface BlogFilters {
  search?: string;
  status?: BlogStatus | '';
  category?: string;
  tag?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface PricingRegion {
  id: number;
  slug: string;
  name: string;
  city?: number | null;
  city_name?: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PricingPropertyCategory =
  | 'residential'
  | 'villa'
  | 'fogging'
  | 'rodent'
  | 'commercial'
  // Segments the 2026 master rate chart prices separately.
  | 'society'
  | 'hospital'
  | 'hotel'
  | 'corporate'
  | 'corporate_monthly'
  | 'multi_site'
  | 'addon';

export interface PricingRate {
  id: number;
  region: number;
  region_name: string;
  region_slug: string;
  service_package: string;
  plan_type: string;
  area_key: string;
  property_category: PricingPropertyCategory;
  amount: number | string;
  /** Internal lowest acceptable rate for negotiation. Never shown to customers. */
  floor_amount?: number | string | null;
  /** How the rate is billed, e.g. "Per month", "Per outlet/month". */
  billing_basis?: string;
  gst_percent?: number | string;
  price_includes_gst?: boolean;
  base_amount?: number | string;
  gst_amount?: number | string;
  total_with_gst?: number | string;
  is_active: boolean;
  notes?: string;
  updated_by?: number | null;
  updated_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PricingRateFormData {
  region: number;
  service_package: string;
  plan_type: string;
  area_key: string;
  property_category: PricingPropertyCategory;
  amount: number;
  /** Blank clears the floor; the API rejects a floor above the rate. */
  floor_amount: number | null;
  billing_basis: string;
  gst_percent: number;
  price_includes_gst: boolean;
  is_active: boolean;
  notes?: string;
}

/** Distinct values already stored, so the rate form's dropdowns match the data. */
export interface PricingRateOptions {
  service_packages: string[];
  plan_types: string[];
  billing_bases: string[];
  /** Curated + stored area keys (includes Kitchen Only for website booking). */
  area_keys?: string[];
  property_categories: { value: PricingPropertyCategory; label: string }[];
}

export interface PricingRateAuditLog {
  id: number;
  rate?: number | null;
  region_slug: string;
  service_package: string;
  plan_type: string;
  area_key: string;
  property_category?: string;
  old_amount?: number | string | null;
  new_amount?: number | string | null;
  action: 'create' | 'update' | 'activate' | 'deactivate' | 'delete';
  changed_by?: number | null;
  changed_by_name?: string | null;
  change_note?: string;
  created_at: string;
}

export interface PricingRateFilters {
  search?: string;
  region?: number;
  service_package?: string;
  plan_type?: string;
  /**
   * Comma-separated plan types, so one Pricing Master tab can cover a whole
   * plan family (e.g. all three AMC plans) in a single server-side query.
   */
  plan_type__in?: string;
  property_category?: string;
  is_active?: boolean;
  page?: number;
  page_size?: number;
  ordering?: string;
}

export interface BookingPaymentRecord {
  id: number;
  jobcard: number;
  jobcard_code: string;
  amount: string | number;
  payment_mode: 'Cash' | 'Online';
  collection_type: string;
  balance_after: string | number;
  remarks: string;
  collected_by?: number | null;
  collected_by_name?: string;
  created_at: string;
}

export interface PendingPaymentStats {
  total_outstanding_amount: number | string;
  total_collected_amount: number | string;
  lifetime_collected_amount?: number | string;
  total_pending_bookings: number;
  todays_collections: number | string;
}

export interface PendingPaymentFilters {
  search?: string;
  payment_status?: 'Fully Paid' | 'Partially Paid' | 'Pending' | '';
  master_city?: string | number;
  created_by?: string | number;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
  ordering?: string;
}

export interface CollectPaymentPayload {
  amount: number | string;
  payment_mode: 'Cash' | 'Online';
  remarks?: string;
}

export interface DeepCleaningRate {
  id: number;
  code: string;
  segment: 'Residential' | 'Commercial';
  service: string;
  package_name: string;
  billing_unit: string;
  example_qty: string | number;
  rate_per_unit: string | number;
  min_charge: string | number;
  job_amount: string | number;
  technicians: number;
  on_site_hours: string;
  scope_note: string;
  amc_visits: number;
  amc_discount: string | number;
  amc_per_visit: string | number;
  amc_annual: string | number;
  amc_interval: string;
  is_active: boolean;
  sort_order: number;
}
