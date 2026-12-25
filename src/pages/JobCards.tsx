import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Edit,
  Search,
  CheckCircle,
  Ban,
  ChevronDown,
  UserMinus,
  CheckSquare,
  Star,
  MessageCircle,
  Send,
  UserCheck,
  ArrowRight,
  Smartphone,
  RotateCw,
  Download,
} from 'lucide-react';
import { formatCustomerPricePlusGst, formatWhatsAppAmountParam } from '../utils/customerPrice';
import { openWhatsApp, whatsAppTemplates } from '../utils/whatsapp';
import {
  fireAndForget,
  sendBookingCancelledApi,
} from '../services/whatsappPc99Send';
import CopyablePhone from '../components/crm/CopyablePhone';
import TodayTechnicianReport from '../components/crm/TodayTechnicianReport';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);
import {
  Button,
  Pagination,
  ConfirmationModal
} from '../components/ui';
import { enhancedApiService, ApiError } from '../services/api.enhanced';
import { shouldRunVisibleRefetch } from '../utils/latestRequest';
import { cn } from '../utils/cn';
import { useDashboardCounts } from '../hooks/useDashboardCounts';
import AssignTechnicianModal from '../components/crm/AssignTechnicianModal';
import FeedbackModal from '../components/crm/FeedbackModal';
import CompleteJobModal, { type CompleteJobPaymentPayload } from '../components/crm/CompleteJobModal';
import { requiresPaymentOnCompletion } from '../utils/bookingPayment';
import ReminderModal from '../components/crm/ReminderModal';
import type { JobCard, PaginatedResponse, Reminder } from '../types';
import { downloadInvoicePdf } from '../utils/invoicePdf';
import { isBedBugService, isSocietyBooking } from '../constants/bookingPropertyTypes';
import { showAlert } from '../utils/notify';

function bookingCategoryLabel(job: JobCard): string {
  const type = job.service_type || '';
  if (isBedBugService(type) && !type.includes(',')) return '2-Service Package';
  return job.service_category || '';
}

/** How each reminder source is labelled on the Reminders tab. */
const REMINDER_SOURCE: Record<Reminder['inquiry_type'], { label: string; tone: string }> = {
  crm: { label: 'CRM Inquiry', tone: 'bg-purple-50 text-purple-700 border-purple-200' },
  website: { label: 'Website', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  booking: { label: 'Booking', tone: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const TableSkeleton: React.FC = () => (
  <>
    {[...Array(5)].map((_, i) => (
      <tr key={i} className="animate-pulse divide-x divide-gray-50">
        {[...Array(11)].map((_, j) => (
          <td key={j} className="px-4 py-4">
            <div className="h-4 bg-gray-200 rounded w-full"></div>
          </td>
        ))}
      </tr>
    ))}
  </>
);

const JobCards: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { counts, refreshCounts } = useDashboardCounts();
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    count: 0,
    next: null as string | null,
    previous: null as string | null,
    current: 1,
    pageSize: 10,
    totalPages: 0
  });

  // Filter state — city / date can arrive from the dashboard booking filter links.
  const cityFromUrl = (searchParams.get('city') || '').trim();
  const dateFromUrl = (searchParams.get('date') || '').trim();
  const initialDatePreset =
    dateFromUrl === 'today' || dateFromUrl === 'tomorrow' ? dateFromUrl : '';
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    service_category: '',
    assigned_to: '',
    date_preset: initialDatePreset, // today, tomorrow, custom
    from: '',
    to: '',
    commercial_type: '',
    city: cityFromUrl,
  });
  const [cityOptions, setCityOptions] = useState<string[]>([
    'Mumbai', 'Pune', 'Lonavala', 'Thane', 'Navi Mumbai', 'Kalyan',
  ]);
  const [searchInput, setSearchInput] = useState('');
  const tabFromUrl = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    tabFromUrl && ['pending', 'on_process', 'done', 'today_technician_report', 'upcoming_renewals', 'upcoming_services', 'reminders', 'complaint_calls', 'cancelled'].includes(tabFromUrl)
      ? tabFromUrl
      : 'pending',
  );

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['pending', 'on_process', 'done', 'today_technician_report', 'upcoming_renewals', 'upcoming_services', 'reminders', 'complaint_calls', 'cancelled'].includes(tab)) {
      setActiveTab(tab);
    }
    const city = (searchParams.get('city') || '').trim();
    const date = (searchParams.get('date') || '').trim();
    setFilters((prev) => {
      const nextDate =
        date === 'today' || date === 'tomorrow' ? date : prev.date_preset;
      if (prev.city === city && prev.date_preset === nextDate) return prev;
      return {
        ...prev,
        city,
        date_preset: nextDate,
        from: '',
        to: '',
      };
    });
  }, [searchParams]);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [selectedJobCard, setSelectedJobCard] = useState<JobCard | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [partnerAppAction, setPartnerAppAction] = useState<{
    job: JobCard;
    mode: 'send' | 'refloat';
  } | null>(null);
  const [partnerAppError, setPartnerAppError] = useState<string | null>(null);
  const [partnerAppLoading, setPartnerAppLoading] = useState(false);
  const [doneId, setDoneId] = useState<number | null>(null);
  const [removeTechId, setRemoveTechId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelErrors, setCancelErrors] = useState<string[]>([]);
  const [removeRemarks, setRemoveRemarks] = useState('');
  const [removeErrors, setRemoveErrors] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState<number | null>(null);
  
  // Unified Reminders state
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [reminderTotal, setReminderTotal] = useState(0);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [showEditReminderModal, setShowEditReminderModal] = useState(false);
  const [editReminderData, setEditReminderData] = useState<Reminder | null>(null);
  
  // Abort controller for request cancellation
  const abortControllerRef = useRef<AbortController | null>(null);

  // Status options for dropdown
  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'Upcoming', label: 'Upcoming' },
    { value: 'Pending', label: 'Pending' },
    { value: 'On Process', label: 'On Process' },
    { value: 'Done', label: 'Done' },
    { value: 'Cancelled', label: 'Cancelled' }
  ];

  // Service category options
  const serviceCategoryOptions = [
    { value: '', label: 'All Service Types' },
    { value: 'One-Time Service', label: 'One-Time Service' },
    { value: 'AMC', label: 'AMC' }
  ];

  // Load job cards
  const loadJobCards = useCallback(async (page = 1, currentFilters = filters) => {
    // 1. Cancel previous request if exists
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // 2. Create new controller
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setLoading(true);

      const params: any = {
        page,
        page_size: pagination.pageSize,
        booking_type: activeTab
      };

      // Add search filter if provided
      if (currentFilters.search.trim()) {
        params.q = currentFilters.search.trim();
      }

      // Add status filter if provided
      if (currentFilters.status) {
        params.status = currentFilters.status;
      }

      // Add service category filter
      if (currentFilters.service_category) {
        params.service_category = currentFilters.service_category;
      }

      // Add technician filter
      if (currentFilters.assigned_to) {
        params.assigned_to = currentFilters.assigned_to;
      }
      
      // Add commercial type filter
      if (currentFilters.commercial_type) {
        params.commercial_type = currentFilters.commercial_type;
      }

      // City filter (Done / all tabs)
      if (currentFilters.city) {
        params.city = currentFilters.city;
      }

      // Add date filters using dayjs for IST accuracy
      if (currentFilters.date_preset === 'today') {
        const today = dayjs().tz("Asia/Kolkata").format("YYYY-MM-DD");
        params.from = today;
        params.to = today;
      } else if (currentFilters.date_preset === 'tomorrow') {
        const tomorrow = dayjs().tz("Asia/Kolkata").add(1, 'day').format("YYYY-MM-DD");
        params.from = tomorrow;
        params.to = tomorrow;
      } else if (currentFilters.date_preset === 'week') {
        const today = dayjs().tz("Asia/Kolkata").format("YYYY-MM-DD");
        const nextWeek = dayjs().tz("Asia/Kolkata").add(7, 'day').format("YYYY-MM-DD");
        params.from = today;
        params.to = nextWeek;
      } else if (currentFilters.date_preset === 'custom' && currentFilters.from && currentFilters.to) {
        params.from = currentFilters.from;
        params.to = currentFilters.to;
      }

      const response: PaginatedResponse<JobCard> = await enhancedApiService.getJobCards(params, controller.signal);

      setJobCards(response.results);
      setPagination(prev => ({
        ...prev,
        count: response.count,
        next: response.next,
        previous: response.previous,
        current: page,
        totalPages: Math.max(1, Math.ceil(response.count / prev.pageSize))
      }));
    } catch (err: any) {
      // Properly identify and ignore canceled requests
      const isCanceled = 
        err.name === 'CanceledError' || 
        err.name === 'AbortError' || 
        axios.isCancel(err) || 
        err.message === 'canceled' ||
        (err.details && err.details.message === 'canceled');

      if (isCanceled) {
        console.log('Fetch cancelled');
        return;
      }
      console.error('Error loading job cards:', err);
    } finally {
      // Only set loading to false if this is still the active request
      if (abortControllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, [activeTab, filters, pagination.pageSize]);

  // Load unified reminders
  const loadReminders = useCallback(async (currentFilters = filters) => {
    try {
      setRemindersLoading(true);
      const params: any = {
        ordering: 'reminder_date,reminder_time',
        status: 'pending', // Only show pending reminders by default
        page_size: 100,
      };
      
      if (currentFilters.search.trim()) {
        params.search = currentFilters.search.trim();
      }

      const response = await enhancedApiService.getReminders(params);
      setReminders(response.results);
      setReminderTotal(response.count ?? response.results.length);
    } catch (err) {
      console.error('Failed to load reminders:', err);
    } finally {
      setRemindersLoading(false);
    }
  }, [filters]);

  // Initial load
  useEffect(() => {
    if (activeTab === 'reminders') {
      loadReminders();
    } else if (activeTab !== 'today_technician_report') {
      loadJobCards(1);
    }
  }, [activeTab, loadReminders, loadJobCards]);

  // Load master cities for City filter (Pune / Mumbai / …)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await enhancedApiService.getCities({ page_size: 100, is_active: true });
        const names = (res.results || [])
          .map((c) => c.name)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));
        if (!cancelled && names.length) {
          setCityOptions((prev) => Array.from(new Set([...prev, ...names])).sort((a, b) => a.localeCompare(b)));
        }
      } catch {
        // Keep default city list if master cities API fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Refetch data when page becomes visible.
  // Chrome fires both visibilitychange and focus when a tab returns, which loaded the list twice.
  const isInitialMount = useRef(true);
  const lastVisibleRefetchAt = useRef(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      isInitialMount.current = false;
    }, 1000);

    const refetchVisibleList = () => {
      if (document.hidden || isInitialMount.current) return;
      const now = Date.now();
      if (!shouldRunVisibleRefetch(now, lastVisibleRefetchAt.current)) return;
      lastVisibleRefetchAt.current = now;
      if (activeTab === 'reminders') {
        loadReminders(filters);
      } else if (activeTab !== 'today_technician_report') {
        loadJobCards(pagination.current, filters);
      }
    };

    document.addEventListener('visibilitychange', refetchVisibleList);
    window.addEventListener('focus', refetchVisibleList);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refetchVisibleList);
      window.removeEventListener('focus', refetchVisibleList);
    };
  }, [pagination.current, filters, loadJobCards, activeTab, loadReminders]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Handle search input change with debouncing
  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
    
    const newTimeout = setTimeout(() => {
      // Only trigger search if 2+ characters or empty (reset)
      if (value.length > 0 && value.length < 2) return;
      
      const newFilters = { ...filters, search: value };
      setFilters(newFilters);
      setPagination(prev => ({ ...prev, current: 1 }));
      if (activeTab === 'reminders') {
        loadReminders(newFilters);
      } else {
        loadJobCards(1, newFilters);
      }
    }, 300);
    
    setSearchTimeout(newTimeout);
  };

  const handleSearchSubmit = () => {
    const newFilters = { ...filters, search: searchInput };
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    if (activeTab === 'reminders') {
      loadReminders(newFilters);
    } else {
      loadJobCards(1, newFilters);
    }
  };

  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearchSubmit();
    }
  };

  const handleFilterChange = (field: string, value: string) => {
    let newFilters = { ...filters, [field]: value };
    
    if ((field === 'from' || field === 'to') && value) {
      newFilters.date_preset = 'custom';
    }

    if (field === 'date_preset' && value !== 'custom') {
      newFilters.from = '';
      newFilters.to = '';
    }

    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    if (activeTab === 'reminders') {
      loadReminders(newFilters);
    } else {
      loadJobCards(1, newFilters);
    }
  };

  const clearFilters = () => {
    const newFilters = { 
      search: '', 
      status: '', 
      service_category: '', 
      assigned_to: '',
      date_preset: '',
      from: '',
      to: '',
      commercial_type: '',
      city: '',
    };
    setFilters(newFilters);
    setSearchInput('');
    setPagination(prev => ({ ...prev, current: 1 }));
    if (activeTab === 'reminders') {
      loadReminders(newFilters);
    } else {
      loadJobCards(1, newFilters);
    }
  };

  const handlePageChange = (page: number) => {
    if (activeTab === 'reminders') {
      loadReminders(filters);
    } else {
      loadJobCards(page, filters);
    }
  };

  const handlePageSizeChange = (pageSize: number) => {
    setPagination(prev => ({ ...prev, pageSize, current: 1 }));
    if (activeTab === 'reminders') {
      loadReminders(filters);
    } else {
      loadJobCards(1, filters);
    }
  };

  const handleMarkReminderDone = async (id: number) => {
    try {
      setLoading(true);
      await enhancedApiService.markReminderComplete(id);
      loadReminders(filters);
      refreshCounts();
    } catch (error) {
      console.error('Failed to mark reminder done:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAssign = (job: JobCard) => {
    setSelectedJobCard(job);
    setShowAssignModal(true);
  };

  const isInPartnerAppQueue = (job: JobCard) =>
    Boolean(job.sent_to_app_at) &&
    job.status === 'Pending' &&
    (!job.partner || job.partner_status === 'pending');

  const openPartnerAppConfirm = (job: JobCard, mode: 'send' | 'refloat') => {
    setPartnerAppError(null);
    setPartnerAppAction({ job, mode });
  };

  const handleConfirmPartnerApp = async () => {
    if (!partnerAppAction) return;
    setPartnerAppLoading(true);
    setPartnerAppError(null);
    try {
      const { message } = await enhancedApiService.sendJobToPartnerApp(partnerAppAction.job.id);
      setPartnerAppAction(null);
      showAlert(message);
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } catch (err: unknown) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not send booking to partner app';
      setPartnerAppError(msg);
    } finally {
      setPartnerAppLoading(false);
    }
  };

  const isScheduledServiceVisit = (job: JobCard) =>
    job.booking_category === 'service_call' ||
    job.booking_category === 'amc_followup' ||
    job.included_in_amc ||
    job.is_followup_visit;

  const handleUpcomingStatusChange = async (
    jobId: number,
    newStatus: 'Pending' | 'On Process' | 'Done',
    paymentMode?: 'Cash' | 'Online'
  ) => {
    try {
      setLoading(true);
      const payload: {
        status: string;
        payment_status?: string;
        payment_mode?: 'Cash' | 'Online';
      } = { status: newStatus };
      if (newStatus === 'Done') {
        payload.payment_status = 'Paid';
        payload.payment_mode = paymentMode || 'Cash';
      }
      await enhancedApiService.updateJobCard(jobId, payload);
      if (newStatus === 'Done') {
        const job = jobCards.find((row) => row.id === jobId);
        if (job) {
          setSelectedJobCard({ ...job, status: 'Done' });
          setShowFeedbackModal(true);
        }
      }
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } catch (err) {
      console.error('Failed to update booking status:', err);
      showAlert('Failed to update booking status. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsDone = async (payload: CompleteJobPaymentPayload) => {
    if (!doneId) return;
    try {
      setLoading(true);
      const job =
        jobCards.find((row) => row.id === doneId) || selectedJobCard;
      await enhancedApiService.updateJobCard(doneId, {
        status: 'Done',
        payment_mode: payload.paymentMode,
        payment_collection_type: payload.paymentCollectionType,
        completion_paid_amount: payload.completionPaidAmount,
        completion_pending_amount: payload.completionPendingAmount,
        gst_paid: payload.gstPaid,
        has_extra_amount: payload.hasExtraAmount,
        extra_amount: payload.extraAmount,
      });
      if (job) {
        setSelectedJobCard({ ...job, status: 'Done' });
        setShowFeedbackModal(true);
      }
      setDoneId(null);
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } catch (error) {
      console.error('Failed to mark as done:', error);
      const message =
        error instanceof ApiError
          ? error.message
          : 'Failed to complete booking. Please check payment details and try again.';
      showAlert(message);
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } finally {
      setLoading(false);
    }
  };

  const completeBookingWithoutPayment = async (jobId: number) => {
    try {
      setLoading(true);
      const job = jobCards.find((row) => row.id === jobId) || selectedJobCard;
      await enhancedApiService.updateJobCard(jobId, { status: 'Done' });
      if (job) {
        setSelectedJobCard({ ...job, status: 'Done' });
        setShowFeedbackModal(true);
      }
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } catch (error) {
      console.error('Failed to complete booking:', error);
      const message =
        error instanceof ApiError
          ? error.message
          : 'Failed to complete booking. Please try again.';
      showAlert(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteBookingClick = async (job: JobCard) => {
    try {
      setLoading(true);
      const freshJob = await enhancedApiService.getJobCard(job.id, { fresh: true });
      setSelectedJobCard(freshJob);
      if (requiresPaymentOnCompletion(freshJob)) {
        setDoneId(freshJob.id);
        return;
      }
      await completeBookingWithoutPayment(freshJob.id);
    } catch (error) {
      console.error('Failed to prepare booking completion:', error);
      showAlert('Could not load booking details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadInvoice = async (job: JobCard) => {
    try {
      setInvoiceLoadingId(job.id);
      await downloadInvoicePdf(job);
    } catch (error) {
      console.error('Failed to download invoice:', error);
      showAlert('Invoice download failed. Try again.');
    } finally {
      setInvoiceLoadingId(null);
    }
  };

  const validateRemoveRemarks = (remarks: string) => {
    const errors: string[] = [];
    if (!remarks.trim()) {
      errors.push("Remarks are required");
    } else {
      if (remarks.trim().length < 4) {
        errors.push("Remarks must be at least 4 characters");
      }
      if (!/^[a-zA-Z0-9\s]*$/.test(remarks)) {
        errors.push("Special characters are not allowed");
      }
    }
    return errors;
  };

  const handleRemoveRemarksChange = (value: string) => {
    setRemoveRemarks(value);
    setRemoveErrors(validateRemoveRemarks(value));
  };

  const handleRemoveTechnician = async () => {
    if (!removeTechId) return;
    
    const errors = validateRemoveRemarks(removeRemarks);
    if (errors.length > 0) {
      setRemoveErrors(errors);
      return;
    }

    try {
      setLoading(true);
      const jobToUpdate = jobCards.find(j => j.id === removeTechId);
      const statusAfterRemoval =
        jobToUpdate && isScheduledServiceVisit(jobToUpdate) ? 'Upcoming' : 'Pending';

      await enhancedApiService.updateJobCard(removeTechId, { 
        technician: null,
        assigned_to: '',
        status: statusAfterRemoval,
        removal_remarks: removeRemarks.trim()
      });
      setRemoveTechId(null);
      setRemoveRemarks('');
      setRemoveErrors([]);
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } catch (error) {
      console.error('Failed to remove technician:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateCancelReason = (reason: string) => {
    const errors: string[] = [];
    if (!reason.trim()) {
      errors.push("Reason is required");
    } else {
      if (reason.trim().length < 4) {
        errors.push("Reason must be at least 4 characters");
      }
      if (!/^[a-zA-Z0-9\s]*$/.test(reason)) {
        errors.push("Special characters are not allowed");
      }
    }
    return errors;
  };

  const handleCancelReasonChange = (value: string) => {
    setCancelReason(value);
    setCancelErrors(validateCancelReason(value));
  };

  const handleCancelBooking = async (id: number) => {
    const errors = validateCancelReason(cancelReason);
    if (errors.length > 0) {
      setCancelErrors(errors);
      return;
    }

    try {
      setLoading(true);
      const job = jobCards.find((row) => row.id === id);
      await enhancedApiService.updateJobCard(id, { 
        status: 'Cancelled',
        cancellation_reason: cancelReason.trim()
      });
      if (job) fireAndForget(sendBookingCancelledApi(job));
      setCancellingId(null);
      setCancelReason('');
      setCancelErrors([]);
      loadJobCards(pagination.current, filters);
      refreshCounts();
    } catch (error) {
      console.error('Failed to cancel booking:', error);
    } finally {
      setLoading(false);
    }
  };

  const getPriorityForDate = (rawDate?: string | null) => {
    if (!rawDate) return 3;
    const today = dayjs().tz("Asia/Kolkata").startOf("day");
    const tomorrow = today.add(1, "day");
    const date = dayjs(rawDate).tz("Asia/Kolkata");
    if (!date.isValid()) return 3;
    if (date.isSame(today, "day")) return 1;
    if (date.isSame(tomorrow, "day")) return 2;
    return 3;
  };

  const getTabDateForPriority = (job: JobCard) => {
    if (activeTab === "upcoming_services") {
      return job.next_service_date || job.schedule_datetime || null;
    }
    if (activeTab === "upcoming_renewals") {
      return job.next_service_date || job.schedule_datetime || null;
    }
    if (activeTab === "cancelled") {
      return job.updated_at || job.schedule_datetime || null;
    }
    return job.schedule_datetime || null;
  };

  const bookingTableColSpan =
    activeTab === 'upcoming_services' ? 13 : activeTab === 'upcoming_renewals' ? 12 : 11;

  return (
    <div className="space-y-4 px-1 sm:px-0 bg-gray-50/10 h-full">
      {/* 1. Header Area */}
      <div className="bg-white p-3 border border-gray-200 shadow-xs rounded-sm space-y-3 animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-extrabold text-gray-800 tracking-tight italic uppercase">View Bookings</h1>
            <span className="text-[10px] font-bold text-gray-400 border border-gray-100 px-2 py-0.5 rounded tracking-widest uppercase">
              {activeTab === 'today_technician_report'
                ? "Today's assignments"
                : `Total ${activeTab === 'reminders' ? reminderTotal : pagination.count} Records`}
            </span>
            {activeTab === 'done' && filters.city && (
              <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded tracking-widest uppercase">
                Done in {filters.city}: {pagination.count}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => navigate('/jobcards/create')} className="bg-blue-700 hover:bg-blue-800 h-8 font-bold shadow-sm">
              <Plus className="h-4 w-4 mr-1" /> Create Booking
            </Button>
          </div>
        </div>

        {/* Tab Selection Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar select-none border-b border-gray-100">
          {[
            { id: 'pending', label: 'Pending' },
            { id: 'on_process', label: 'On Process' },
            { id: 'done', label: 'Done' },
            { id: 'today_technician_report', label: "Today's Technician Report" },
            { id: 'upcoming_renewals', label: 'Upcoming Renewals' },
            { id: 'upcoming_services', label: 'Upcoming Services' },
            { id: 'reminders', label: 'Reminders', badge: counts.reminders },
            { id: 'complaint_calls', label: 'Complaint Calls' },
            { id: 'cancelled', label: 'Cancelled' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap px-4 py-1 text-[11px] font-bold rounded shadow-sm transition-all duration-200 border flex items-center gap-1.5 ${
                  isActive 
                    ? 'bg-red-500 text-white border-red-600' 
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                {tab.label}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className={cn(
                    "px-1.5 py-0.5 rounded-full text-[9px] font-black min-w-[18px] text-center",
                    isActive ? "bg-white text-red-600" : "bg-red-600 text-white"
                  )}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Filter Bar */}
      {activeTab !== 'today_technician_report' && (
      <div className="bg-white p-3 border border-gray-200 shadow-xs flex flex-wrap lg:flex-nowrap items-end gap-3 rounded animate-fade-up delay-100">
        <div className="flex-1 min-w-[200px]">
          <label className="text-[10px] font-extrabold text-gray-500 mb-1 block uppercase tracking-tight">Search By Mobile / Name</label>
          <div className="relative group">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
            <input
              type="text"
              placeholder="Search ID, Name, Mobile..."
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onKeyDown={handleSearchKeyPress}
              className="w-full pl-8 pr-8 py-1.5 text-[11px] font-black border border-gray-200 rounded outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all bg-white shadow-sm hover:border-gray-300 h-8"
            />
          </div>
        </div>

        <div className="w-32">
          <label className="text-[10px] font-extrabold text-gray-500 mb-1 block uppercase tracking-tight">Status</label>
          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            className="w-full px-2 py-1 text-xs border border-gray-300 rounded h-8 outline-none bg-white cursor-pointer font-bold text-gray-700"
          >
            {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label === 'All Statuses' ? 'Status' : opt.label}</option>)}
          </select>
        </div>

        <div className="w-40">
          <label className="text-[10px] font-extrabold text-gray-500 mb-1 block uppercase tracking-tight">Service Type</label>
          <select
            value={filters.service_category}
            onChange={(e) => handleFilterChange('service_category', e.target.value)}
            className="w-full px-2 py-1 text-xs border border-gray-300 rounded h-8 outline-none bg-white cursor-pointer font-bold text-gray-700"
          >
            {serviceCategoryOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label === 'All Service Types' ? 'Booking For' : opt.label}</option>)}
          </select>
        </div>

        <div className="w-36">
          <label className="text-[10px] font-extrabold text-gray-500 mb-1 block uppercase tracking-tight">Category</label>
          <select
            value={filters.commercial_type}
            onChange={(e) => handleFilterChange('commercial_type', e.target.value)}
            className="w-full px-2 py-1 text-xs border border-gray-300 rounded h-8 outline-none bg-white cursor-pointer font-bold text-gray-700"
          >
            <option value="">All Categories</option>
            <option value="home">Home</option>
            <option value="hotel">Hotel</option>
            <option value="society">Society</option>
            <option value="villa">Villa</option>
            <option value="office">Office</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="w-36">
          <label className="text-[10px] font-extrabold text-gray-500 mb-1 block uppercase tracking-tight">City</label>
          <select
            value={filters.city}
            onChange={(e) => handleFilterChange('city', e.target.value)}
            className="w-full px-2 py-1 text-xs border border-gray-300 rounded h-8 outline-none bg-white cursor-pointer font-bold text-gray-700"
          >
            <option value="">All Cities</option>
            {cityOptions.map((city) => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-1 h-8">
           <button onClick={clearFilters} className="px-3 bg-red-600 hover:bg-red-700 text-white text-[11px] font-black rounded transition-colors uppercase shadow-sm">Clear</button>
           <button onClick={handleSearchSubmit} className="px-3 bg-blue-800 hover:bg-blue-900 text-white text-[11px] font-black rounded transition-colors uppercase shadow-sm flex items-center gap-1">
             <Search className="h-3 w-3" /> Search
           </button>
        </div>
      </div>
      )}

      {activeTab === 'today_technician_report' ? (
        <TodayTechnicianReport />
      ) : (
      <>
      {/* 3. Table Results */}
      <div className="bg-white border-x border-t border-gray-200 shadow-xs overflow-hidden animate-fade-up delay-200">
        <div className="overflow-x-auto overflow-y-auto max-h-[600px]">
          <table className="w-full table-auto border-collapse text-[11px]">
            <thead className="bg-[#f8f9fa] sticky top-0 z-10 border-b border-gray-200 text-gray-500 uppercase">
              <tr className="divide-x divide-gray-100">
                {activeTab === 'reminders' ? (
                  <>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Booking Date & Time</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Customer Name</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Mobile Number</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Inquiry Source</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Note</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Created By</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Status</th>
                    <th className="px-4 py-3 text-center font-extrabold tracking-tighter w-10">Action</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">ID</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Client Info</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Service Area</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Service Details</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Technician</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Booking Date & Time</th>
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Created By</th>
                    {activeTab === 'upcoming_services' && (
                      <>
                        <th className="px-4 py-3 text-left font-extrabold tracking-tighter text-violet-700">Visit Type</th>
                        <th className="px-4 py-3 text-left font-extrabold tracking-tighter text-blue-700">Scheduled / Next</th>
                      </>
                    )}
                    {activeTab === 'upcoming_renewals' && (
                      <th className="px-4 py-3 text-left font-extrabold tracking-tighter text-amber-700">Renewal Due</th>
                    )}
                    <th className="px-4 py-3 text-left font-extrabold tracking-tighter">Status</th>
                    <th className="px-4 py-3 text-center font-extrabold tracking-tighter w-10">Action</th>
                    <th className="px-4 py-3 text-center font-extrabold tracking-tighter w-8"></th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading || remindersLoading ? (
                 <TableSkeleton />
              ) : (activeTab === 'reminders' ? reminders : (jobCards || [])).length === 0 ? (
                 <tr>
                    <td colSpan={activeTab === 'reminders' ? 8 : bookingTableColSpan} className="py-20 text-center text-gray-400 font-bold uppercase italic">
                       No {activeTab === 'reminders' ? 'Reminders' : 'Bookings'} Found In This Category
                    </td>
                 </tr>
              ) : activeTab === 'reminders' ? (
                reminders.map((reminder) => {
                  const today = dayjs().tz("Asia/Kolkata").startOf('day');
                  const reminderDate = dayjs(reminder.reminder_date).tz("Asia/Kolkata");
                  const isToday = reminderDate.isSame(today, 'day');
                  const currentPriority = getPriorityForDate(reminder.reminder_date);
                  const showPriorityHeader = false;
                  
                  return (
                    <React.Fragment key={`rem-${reminder.id}`}>
                    {showPriorityHeader && (
                      <tr>
                        <td colSpan={8} className={cn(
                          "py-1.5 px-4 text-[11px] font-black text-white uppercase tracking-[0.2em] text-center italic",
                          currentPriority === 1 ? "bg-emerald-600" : "bg-amber-500"
                        )}>
                          --- {currentPriority === 1 ? 'TODAY WORK' : 'TOMORROW WORK'} ---
                        </td>
                      </tr>
                    )}
                    <tr className={cn(
                      "hover:bg-blue-50/50 transition-colors divide-x divide-gray-50 group",
                      isToday ? "bg-red-50/50" : "bg-white"
                    )}>
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <span className={cn(
                            "text-[11px] font-black px-2 py-0.5 rounded shadow-xs border w-fit",
                            isToday ? "bg-red-500 text-white border-red-600 animate-pulse" : "bg-orange-50 text-orange-700 border-orange-200"
                          )}>
                            {dayjs(reminder.reminder_date).format('DD/MM/YYYY')}
                            {reminder.reminder_time && ` @ ${reminder.reminder_time}`}
                          </span>
                          {isToday && (
                            <span className="text-[9px] font-black text-red-600 uppercase mt-1">FOLLOW-UP TODAY</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-[13px] font-black text-gray-900 uppercase leading-none">
                          {reminder.customer_name}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-blue-600">
                            {reminder.mobile_number}
                          </span>
                          <a 
                            href={`https://wa.me/91${reminder.mobile_number}`} 
                            target="_blank" 
                            rel="noreferrer"
                            className="text-[9px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded border border-green-200 hover:bg-green-600 hover:text-white transition-all uppercase"
                          >
                            WhatsApp
                          </a>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={cn(
                          "text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-widest border",
                          REMINDER_SOURCE[reminder.inquiry_type]?.tone ?? REMINDER_SOURCE.website.tone
                        )}>
                          {REMINDER_SOURCE[reminder.inquiry_type]?.label ?? reminder.inquiry_type}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-[11px] font-bold text-gray-600 italic line-clamp-2 max-w-[200px]">
                          {reminder.note}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <span className="font-black text-gray-700 text-[11px] uppercase">
                            {reminder.created_by_name || 'System'}
                          </span>
                          <span className="text-[9px] text-gray-400 font-bold italic">
                            {reminder.created_at}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded text-[10px] font-black uppercase shadow-xs border",
                          reminder.status === 'completed' ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-orange-50 text-orange-700 border-orange-200"
                        )}>
                          {reminder.status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-1.5">
                          {reminder.status === 'pending' && (
                            <button 
                              onClick={() => handleMarkReminderDone(reminder.id)}
                              className="p-2 bg-emerald-50 hover:bg-emerald-600 text-emerald-600 hover:text-white rounded shadow-xs border border-emerald-100 transition-all group/reminder-done"
                              title="Mark Reminder Done"
                            >
                              <CheckSquare className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button 
                            onClick={() => {
                              if (reminder.inquiry_type === 'booking') {
                                navigate(`/jobcards/edit/${reminder.inquiry_id}`);
                              } else if (reminder.inquiry_type === 'crm') {
                                navigate(`/crm-inquiries`);
                              } else {
                                navigate(`/inquiries`);
                              }
                            }}
                            className="p-2 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white rounded shadow-xs border border-blue-100 transition-all group/convert"
                            title={reminder.inquiry_type === 'booking' ? 'Open Booking' : 'Go to Inquiry to Convert'}
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button 
                            onClick={() => {
                              setEditReminderData(reminder);
                              setShowEditReminderModal(true);
                            }}
                            className="p-2 bg-gray-50 hover:bg-blue-600 text-gray-400 hover:text-white rounded shadow-xs border border-gray-100 transition-all group/edit"
                            title="Edit Reminder"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    </React.Fragment>
                  );
                })
              ) : (jobCards || []).map((job: JobCard) => {
                const today = dayjs().tz("Asia/Kolkata").startOf('day');
                const tomorrow = today.add(1, 'day');
                const tabDate = getTabDateForPriority(job);
                const jobDate = dayjs(tabDate || job.schedule_datetime).tz("Asia/Kolkata");

                const isToday = jobDate.isSame(today, 'day');
                const isTomorrow = jobDate.isSame(tomorrow, 'day');
                
                const currentPriority = getPriorityForDate(tabDate);
                const showPriorityHeader = false;

                const rowBg = currentPriority === 1 
                  ? 'bg-emerald-50 text-gray-900 hover:bg-emerald-100/80 transition-colors' 
                  : currentPriority === 2 
                    ? 'bg-amber-50 text-gray-900 hover:bg-amber-100/80 transition-colors' 
                    : job.is_complaint_call 
                      ? 'bg-red-50/50' 
                      : '';
                
                return (
                  <React.Fragment key={`jc-${job.id}`}>
                    {showPriorityHeader && (
                      <tr>
                        <td colSpan={bookingTableColSpan} className={cn(
                          "py-1.5 px-4 text-[11px] font-black text-white uppercase tracking-[0.2em] text-center italic",
                          currentPriority === 1 ? "bg-emerald-600" : "bg-amber-500"
                        )}>
                          --- {currentPriority === 1 ? 'TODAY WORK' : 'TOMORROW WORK'} ---
                        </td>
                      </tr>
                    )}
                    <tr className={cn(
                      rowBg, 
                      "hover:bg-blue-50/50 transition-colors divide-x divide-gray-50 group",
                      !(currentPriority === 1 || currentPriority === 2) && "hover:bg-blue-50/50"
                    )}>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1.5 relative">
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => {
                              if (activeTab !== 'on_process') {
                                handleOpenAssign(job);
                              }
                            }}
                            className={`text-[10px] font-bold ${
                              activeTab === 'on_process' 
                                ? 'text-gray-500 bg-gray-100 cursor-default' 
                                : 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                            } px-1.5 py-0.5 rounded border border-blue-100 w-fit transition-colors shadow-xs`}
                          >
                            {job.id}
                          </button>
                          {job.is_complaint_call && (
                             <span className="text-[9px] bg-red-600 text-white px-1.5 py-0.5 rounded-sm font-black uppercase tracking-tighter">Complaint</span>
                          )}
                        </div>
                        {job.commercial_type && job.commercial_type !== 'home' && (
                          <span className={`text-[8px] font-black px-1.5 py-0.5 rounded w-fit tracking-tighter ${
                            job.commercial_type === 'hotel' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                            job.commercial_type === 'society' ? 'bg-purple-100 text-purple-700 border border-purple-200' :
                            job.commercial_type === 'villa' ? 'bg-green-100 text-green-700 border border-green-200' :
                            job.commercial_type === 'office' ? 'bg-orange-100 text-orange-700 border border-orange-200' :
                            'bg-indigo-100 text-indigo-700 border border-indigo-200'
                          }`}>
                            {job.commercial_type.toUpperCase()}
                          </span>
                        )}
                        {(activeTab === 'upcoming_services' || activeTab === 'upcoming_renewals') &&
                          isSocietyBooking(job) && (
                          <span
                            className={`text-[8px] font-black px-1.5 py-0.5 rounded w-fit tracking-tighter border ${
                              (job.society_billing_type || 'Paid') === 'Free'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-sky-100 text-sky-800 border-sky-200'
                            }`}
                          >
                            {job.society_billing_type || 'Paid'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className={cn(
                          "text-[13px] font-black uppercase leading-none mb-1",
                          (currentPriority === 1 || currentPriority === 2) ? "text-inherit" : "text-gray-900"
                        )}>
                          {job.client_name || '---'}
                        </span>
                        <div className="flex items-center gap-2">
                          <CopyablePhone
                            phone={job.client_mobile}
                            className={cn(
                              'text-[11px] font-bold',
                              currentPriority === 1 || currentPriority === 2
                                ? 'text-inherit opacity-90'
                                : 'text-blue-600',
                            )}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col group/address relative">
                        <div className={cn(
                          "max-w-[150px] leading-tight font-medium",
                          (currentPriority === 1 || currentPriority === 2) ? "text-inherit" : "text-gray-600"
                        )}>
                          {job.client_address ? (
                            job.client_address.split(' ').length > 10 
                              ? job.client_address.split(' ').slice(0, 10).join(' ') + '...'
                              : job.client_address
                          ) : '---'}
                        </div>
                        <div className="text-[9px] font-bold text-gray-400 uppercase mt-1">
                          {job.master_location_name ? (
                            <span className="text-blue-600/80">{job.master_location_name}, </span>
                          ) : null}
                          {job.city || job.master_city_name}, {job.state || job.master_state_name}
                        </div>
                        
                        {/* Address Tooltip */}
                        {job.client_address && (
                          <div className="absolute left-0 bottom-full mb-2 hidden group-hover/address:block z-50 bg-white text-gray-800 text-[11px] px-3 py-2 rounded shadow-xl border border-gray-200 pointer-events-none whitespace-nowrap leading-none ring-1 ring-black/5">
                            <span className="font-bold">{job.client_address}</span>
                            <div className="absolute -bottom-1.5 left-4 w-2.5 h-2.5 bg-white rotate-45 border-r border-b border-gray-200"></div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col group/service relative">
                        <div className={cn(
                          "font-extrabold leading-tight max-w-[140px] truncate flex items-center gap-1",
                          (currentPriority === 1 || currentPriority === 2) ? "text-inherit" : "text-gray-800"
                        )} title={job.service_type}>
                          {job.service_type?.split(',')[0]}
                          {(job.service_type?.split(',').length ?? 0) > 1 && (
                            <span className="text-[9px] bg-blue-50 text-blue-600 px-1 rounded font-black">
                              +{job.service_type!.split(',').length - 1}
                            </span>
                          )}
                        </div>
                        <div className={cn(
                          "text-[9px] font-black uppercase mt-0.5 tracking-tighter opacity-80",
                          (currentPriority === 1 || currentPriority === 2) ? "text-inherit" : "text-blue-600"
                        )}>{bookingCategoryLabel(job)}</div>
                        
                        <div className="mt-1 flex flex-col gap-0.5">
                          <span className={cn(
                            "text-[10px] font-black px-1.5 py-0.5 rounded w-fit shadow-xs border",
                            job.included_in_amc || job.price === "0" || job.price === 0
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          )}>
                            {job.price_display || formatCustomerPricePlusGst(job)}
                          </span>
                        </div>

                        {(job.is_service_call || job.is_followup_visit || job.included_in_amc || ((job.status === 'On Process' || job.status === 'Done') && job.next_service_date)) && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {job.visit_type && (
                              <span className="bg-violet-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm tracking-tighter uppercase">
                                {job.visit_type}
                              </span>
                            )}
                            {job.included_in_amc && (
                              <span className="bg-purple-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm tracking-tighter uppercase italic">
                                AMC FOLLOW-UP
                              </span>
                            )}
                            {!job.included_in_amc && (job.is_service_call || job.is_followup_visit) && (
                              <span className="bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm tracking-tighter uppercase italic">
                                SERVICE CALL
                              </span>
                            )}
                            {job.is_complaint_call && (
                              <span className="bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm tracking-tighter uppercase italic">
                                COMPLAINT
                              </span>
                            )}
                          </div>
                        )}
                        
                        {/* Service Tooltip */}
                        {(job.service_type?.split(',').length ?? 0) > 1 && (
                          <div className="absolute left-0 bottom-full mb-2 hidden group-hover/service:block z-50 bg-white text-gray-800 text-[11px] px-3 py-2 rounded shadow-xl border border-gray-200 pointer-events-none whitespace-nowrap leading-none ring-1 ring-black/5">
                            <span className="font-bold text-blue-600">All Pests: </span>
                            <span className="font-bold">{job.service_type}</span>
                            <div className="absolute -bottom-1.5 left-4 w-2.5 h-2.5 bg-white rotate-45 border-r border-b border-gray-200"></div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {job.technician_name || job.assigned_to ? (
                        activeTab === 'on_process' ? (
                          <span className="block">
                            <span className="font-bold text-indigo-700 uppercase italic tracking-tighter text-[11px]">
                              {job.technician_name || job.assigned_to}
                            </span>
                            {job.technician_mobile ? (
                              <span className="mt-0.5 block text-[10px] font-bold normal-case not-italic tracking-normal text-gray-600">
                                {job.technician_mobile}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <button 
                            onClick={() => handleOpenAssign(job)}
                            className="font-bold text-indigo-700 hover:text-blue-600 uppercase italic tracking-tighter text-[11px] text-left hover:underline transition-all"
                          >
                            {job.technician_name || job.assigned_to}
                          </button>
                        )
                      ) : (
                        <button 
                          onClick={() => handleOpenAssign(job)}
                          className="text-[9px] font-black text-red-500 bg-red-50 px-2 py-0.5 rounded border border-red-100 hover:bg-red-500 hover:text-white transition-all uppercase"
                        >
                          Not Assigned
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className={cn(
                          "font-bold text-[11px]",
                          (currentPriority === 1 || currentPriority === 2) ? "text-inherit" : "text-gray-700"
                        )}>
                          {job.schedule_datetime ? dayjs(job.schedule_datetime).tz("Asia/Kolkata").format('DD/MM/YYYY') : '---'}
                        </span>
                        <span className={cn(
                          "text-[10px] font-medium",
                          (currentPriority === 1 || currentPriority === 2) ? "text-inherit opacity-80" : "text-gray-500"
                        )}>
                          {job.time_slot || (job.schedule_datetime ? dayjs(job.schedule_datetime).tz("Asia/Kolkata").format('hh:mm A') : '')}
                        </span>
                        {isToday && (
                          <span className="text-[9px] font-black text-emerald-700 uppercase tracking-tighter">Today</span>
                        )}
                        {isTomorrow && (
                          <span className="text-[9px] font-black text-yellow-700 uppercase tracking-tighter">Tomorrow</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-black text-gray-700 text-[11px] uppercase">
                          {job.created_by_name || 'System'}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-[9px] text-gray-400 font-bold italic">
                            {job.created_at || '---'}
                          </span>
                          <span className="text-[9px] font-black text-blue-600 uppercase tracking-tighter mt-0.5">
                            {job.reference || 'Other'}
                          </span>
                        </div>
                      </div>
                    </td>
                    {activeTab === 'upcoming_services' && (
                      <>
                        <td className="px-4 py-4">
                          <span className="inline-block text-[9px] font-black uppercase tracking-wider bg-violet-600 text-white px-2 py-1 rounded">
                            {job.visit_type || (job.included_in_amc ? 'AMC VISIT' : 'SERVICE VISIT')}
                          </span>
                          {(job.service_cycle && job.max_cycle && job.max_cycle > 1) && (
                            <p className="text-[9px] font-black text-violet-700 uppercase tracking-tighter mt-1">
                              Visit {job.service_cycle} of {job.max_cycle}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4 bg-blue-50/30">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-black text-blue-700 text-[11px]">
                              {job.schedule_datetime
                                ? dayjs(job.schedule_datetime).tz('Asia/Kolkata').format('DD/MM/YYYY')
                                : '---'}
                            </span>
                            {job.next_service_date && (
                              <span className="text-[9px] font-bold text-blue-500">
                                Next: {dayjs(job.next_service_date).format('DD/MM/YYYY')}
                              </span>
                            )}
                            {job.parent_job && (
                              <span className="text-[9px] font-bold text-gray-500 uppercase tracking-tighter">
                                Booking #{job.parent_job}
                              </span>
                            )}
                            {job.source_service && (
                              <span className="text-[9px] font-semibold text-gray-600">{job.source_service}</span>
                            )}
                          </div>
                        </td>
                      </>
                    )}
                    {activeTab === 'upcoming_renewals' && (
                      <td className="px-4 py-4 bg-amber-50/30">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-black text-amber-800 text-[11px]">
                            {job.next_service_date
                              ? dayjs(job.next_service_date).format('DD/MM/YYYY')
                              : '---'}
                          </span>
                          <span className="text-[9px] font-black text-amber-600 uppercase tracking-tighter italic">
                            Contract renewal reminder
                          </span>
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-4 text-center">
                      <div className="flex flex-col gap-1.5 items-center">
                        <span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase shadow-xs border ${
                          job.status === 'Done' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 
                          job.status === 'Upcoming' ? 'bg-violet-50 text-violet-700 border-violet-200' :
                          job.status === 'Pending' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                          job.status === 'Cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                          'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {job.status}
                        </span>
                        {isInPartnerAppQueue(job) && (
                          <span className="text-[9px] font-bold text-[#2d8a2f] bg-[#f0faf0] px-1.5 py-0.5 rounded border border-[#c8e6c9]">
                            In partner app
                          </span>
                        )}
                        {job.partner_status === 'completed' && activeTab === 'on_process' && (
                          <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                            Technician finished
                          </span>
                        )}
                        {job.partner_status && job.partner_status !== 'completed' && activeTab === 'on_process' && (
                          <span className="text-[9px] font-bold text-indigo-600 capitalize">
                            App: {job.partner_status.replace('_', ' ')}
                          </span>
                        )}
                        {job.status === 'Done' && job.payment_mode && (
                          <span className="text-[9px] font-bold text-emerald-700">
                            Paid · {job.payment_mode}
                          </span>
                        )}
                        {job.status === 'Cancelled' && job.cancellation_reason && (
                          <div className="max-w-[120px] text-[9px] font-bold text-red-600 bg-red-50/50 px-2 py-0.5 rounded border border-red-100 leading-tight">
                            {job.cancellation_reason}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-center gap-1.5">
                        {cancellingId === job.id ? (
                          <div className="flex flex-col gap-2 min-w-[200px] animate-fade-in">
                            <div className="relative">
                              <input
                                type="text"
                                placeholder="Enter reason (min 4 letters)..."
                                value={cancelReason}
                                onChange={(e) => handleCancelReasonChange(e.target.value)}
                                className={`w-full px-2 py-1.5 text-[10px] border rounded outline-none font-bold ${
                                  cancelErrors.length > 0 ? 'border-red-500 bg-red-50' : 'border-gray-300'
                                }`}
                                autoFocus
                              />
                              {cancelErrors.length > 0 && (
                                <div className="absolute left-0 top-full mt-1 bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded shadow-lg z-50 animate-bounce-subtle">
                                  {cancelErrors[0]}
                                </div>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <button 
                                onClick={() => handleCancelBooking(job.id)}
                                disabled={cancelErrors.length > 0 || !cancelReason.trim()}
                                className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white text-[9px] font-black py-1.5 rounded uppercase transition-colors shadow-sm"
                              >
                                Confirm Cancel
                              </button>
                              <button 
                                onClick={() => {
                                  setCancellingId(null);
                                  setCancelReason('');
                                  setCancelErrors([]);
                                }}
                                className="px-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-[9px] font-bold py-1.5 rounded uppercase"
                              >
                                X
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {activeTab === 'upcoming_services' && (
                              <div className="flex flex-col gap-1.5 min-w-[140px]">
                                <button
                                  type="button"
                                  onClick={() => handleUpcomingStatusChange(job.id, 'Pending')}
                                  className="px-2 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-[9px] font-black uppercase rounded shadow-sm transition-all"
                                  title="Move to Pending queue"
                                >
                                  Move to Pending
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpcomingStatusChange(job.id, 'On Process')}
                                  className="px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-black uppercase rounded shadow-sm transition-all"
                                  title="Start service (On Process)"
                                >
                                  Start Service
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCompleteBookingClick(job)}
                                  className="px-2 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black uppercase rounded shadow-sm transition-all"
                                  title="Mark service complete"
                                >
                                  Complete Service
                                </button>
                              </div>
                            )}

                            {(activeTab === 'pending' || activeTab === 'on_process') && (
                              <>
                                <button
                                  onClick={() => handleDownloadInvoice(job)}
                                  disabled={invoiceLoadingId === job.id}
                                  className="p-2 bg-cyan-50 hover:bg-cyan-600 text-cyan-600 hover:text-white rounded shadow-xs border border-cyan-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Download Invoice PDF"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                                {activeTab === 'pending' && job.status === 'Pending' && (
                                  isInPartnerAppQueue(job) ? (
                                    <button
                                      type="button"
                                      onClick={() => openPartnerAppConfirm(job, 'refloat')}
                                      className="p-2 bg-[#1e5a9e]/10 hover:bg-[#1e5a9e] text-[#1e5a9e] hover:text-white rounded shadow-xs border border-[#1e5a9e]/30 transition-all"
                                      title="Refloat to Partner App (resend to all approved technicians)"
                                    >
                                      <RotateCw className="h-3.5 w-3.5" />
                                    </button>
                                  ) : job.partner_status === 'completed' ? null : (
                                    <button
                                      type="button"
                                      onClick={() => openPartnerAppConfirm(job, 'send')}
                                      className="p-2 bg-[#2d8a2f]/10 hover:bg-[#2d8a2f] text-[#2d8a2f] hover:text-white rounded shadow-xs border border-[#2d8a2f]/30 transition-all"
                                      title="Send to Partner App (all approved technicians)"
                                    >
                                      <Smartphone className="h-3.5 w-3.5" />
                                    </button>
                                  )
                                )}
                                <button 
                                  onClick={() => {
                                    setCancellingId(job.id);
                                    setCancelReason('');
                                    setCancelErrors([]);
                                  }} 
                                  className="p-2 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white rounded shadow-xs border border-red-100 transition-all group/cancel"
                                  title="Cancel Booking"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                </button>
                                
                                <button 
                                  onClick={() => handleCompleteBookingClick(job)} 
                                  className="p-2 bg-emerald-50 hover:bg-emerald-600 text-emerald-600 hover:text-white rounded shadow-xs border border-emerald-100 transition-all group/done"
                                  title={job.partner_status === 'completed' ? 'Move to Done' : 'Mark as Done'}
                                >
                                  <CheckCircle className="h-3.5 w-3.5" />
                                </button>
                                
                                {activeTab === 'on_process' && (
                                  <button 
                                    onClick={() => setRemoveTechId(job.id)} 
                                    className="p-2 bg-amber-50 hover:bg-amber-600 text-amber-600 hover:text-white rounded shadow-xs border border-amber-100 transition-all group/remove"
                                    title="Remove Technician (Back to Pending)"
                                  >
                                    <UserMinus className="h-3.5 w-3.5" />
                                  </button>
                                )}

                                {/* WhatsApp Actions */}
                                <div className="flex items-center gap-1 ml-2 pl-2 border-l border-gray-200">
                                  {/* 1. Confirmation to Client */}
                                  <button
                                    onClick={() => openWhatsApp(job.client_mobile, whatsAppTemplates.bookingConfirmation({
                                      clientName: job.client_name,
                                      bookingId: job.code || job.id.toString(),
                                      serviceType: job.service_type,
                                      area: job.bhk_size || job.property_type || '',
                                      date: dayjs(job.schedule_datetime).format('DD/MM/YYYY'),
                                      time: job.time_slot || dayjs(job.schedule_datetime).format('hh:mm A'),
                                      amount: formatWhatsAppAmountParam(job),
                                      address: job.client_address || ''
                                    }))}
                                    className="p-2 bg-green-50 hover:bg-green-600 text-green-600 hover:text-white rounded shadow-xs border border-green-100 transition-all"
                                    title="Send Confirmation to Client"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </button>

                                  {/* 2. Job Details to Technician (only if assigned) */}
                                  {job.technician_mobile && (
                                    <>
                                      <button
                                        onClick={() => {
                                          openWhatsApp(job.technician_mobile!, whatsAppTemplates.technicianJobDetails({
                                            techName: job.technician_name || job.assigned_to || '',
                                            bookingId: job.code || job.id.toString(),
                                            clientName: job.client_name,
                                            clientMobile: job.client_mobile,
                                            serviceType: job.service_type,
                                            area: job.bhk_size || job.property_type || '',
                                            amount: formatWhatsAppAmountParam(job),
                                            address: job.client_address || '',
                                            dateTime: `${dayjs(job.schedule_datetime).format('DD/MM/YYYY')} @ ${job.time_slot || dayjs(job.schedule_datetime).format('hh:mm A')}`,
                                            instructions: job.notes || ''
                                          }));
                                        }}
                                        className="p-2 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white rounded shadow-xs border border-blue-100 transition-all"
                                        title="Send Details to Technician"
                                      >
                                        <Send className="h-3.5 w-3.5" />
                                      </button>

                                      <button
                                        onClick={() => openWhatsApp(job.client_mobile, whatsAppTemplates.technicianAssigned({
                                          clientName: job.client_name,
                                          bookingId: job.code || job.id.toString(),
                                          techName: job.technician_name || job.assigned_to || '',
                                          techContact: job.technician_mobile || '',
                                          serviceType: job.service_type,
                                          area: job.bhk_size || job.property_type || '',
                                          dateTime: `${dayjs(job.schedule_datetime).format('DD/MM/YYYY')} @ ${job.time_slot || dayjs(job.schedule_datetime).format('hh:mm A')}`,
                                          amount: formatWhatsAppAmountParam(job)
                                        }))}
                                        className="p-2 bg-indigo-50 hover:bg-indigo-600 text-indigo-600 hover:text-white rounded shadow-xs border border-indigo-100 transition-all"
                                        title="Notify Client about Technician"
                                      >
                                        <UserCheck className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </>
                            )}

                            {job.status === 'Done' && (
                              <button 
                                onClick={() => {
                                  setSelectedJobCard(job);
                                  setShowFeedbackModal(true);
                                }} 
                                className="p-2 bg-purple-50 hover:bg-purple-600 text-purple-600 hover:text-white rounded shadow-xs border border-purple-100 transition-all group/feedback"
                                title="Feedback"
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>
                            )}
                            
                            <button 
                              onClick={() => navigate(`/jobcards/edit/${job.id}`)} 
                              className="p-2 bg-gray-50 hover:bg-blue-600 text-gray-400 hover:text-white rounded shadow-xs border border-gray-100 transition-all group/edit"
                              title="Edit Booking"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-4">
                      {(job.cancellation_reason || job.removal_remarks) && (
                        <button
                          onClick={() => setExpandedId(expandedId === job.id ? null : job.id)}
                          className="p-1 hover:bg-gray-100 text-gray-400 rounded transition-all"
                        >
                          <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${expandedId === job.id ? 'rotate-180 text-blue-600' : ''}`} />
                        </button>
                      )}
                    </td>
                  </tr>
                  {expandedId === job.id && (
                    <tr className="animate-fade-in bg-[#fcfdfe]">
                      <td colSpan={bookingTableColSpan} className="p-0">
                        <div className="px-12 py-6 border-b border-gray-100">
                          <div className="max-w-4xl border border-[#e2e8f0] rounded-sm overflow-hidden shadow-sm">
                            {job.cancellation_reason && (
                              <div className="grid grid-cols-[180px_1fr] border-b border-[#e2e8f0] last:border-b-0 group/row">
                                <div className="bg-[#f8fafc] px-6 py-3 text-[11px] font-black text-gray-500 border-r border-[#e2e8f0] uppercase tracking-wider">
                                  Cancelled Reason
                                </div>
                                <div className="px-6 py-3 text-[12px] font-bold text-gray-700 bg-white italic">
                                  "{job.cancellation_reason}"
                                </div>
                              </div>
                            )}
                            {job.removal_remarks && (
                              <div className="grid grid-cols-[180px_1fr] border-b border-[#e2e8f0] last:border-b-0 group/row">
                                <div className="bg-[#f8fafc] px-6 py-3 text-[11px] font-black text-gray-500 border-r border-[#e2e8f0] uppercase tracking-wider">
                                  Removal Remarks
                                </div>
                                <div className="px-6 py-3 text-[12px] font-bold text-gray-700 bg-white italic text-amber-700">
                                  "{job.removal_remarks}"
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-2 bg-[#f8f9fa] border border-gray-200 animate-fade-up delay-300">
        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
           Viewing {activeTab === 'reminders' ? reminders.length : jobCards.length} of {activeTab === 'reminders' ? reminderTotal : pagination.count} Total {activeTab === 'reminders' ? 'Reminders' : 'Bookings'}
        </span>
        {activeTab !== 'reminders' && (
          <div className="flex items-center gap-1">
             <Pagination
               currentPage={pagination.current}
               totalPages={Math.max(1, pagination.totalPages)}
               totalItems={pagination.count}
               itemsPerPage={pagination.pageSize}
               onPageChange={handlePageChange}
               onPageSizeChange={handlePageSizeChange}
               showPageSizeSelector={false}
               showGoToPage={true}
             />
          </div>
        )}
      </div>
      </>
      )}

      <AssignTechnicianModal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        jobCard={selectedJobCard}
        onSuccess={() => {
           loadJobCards(pagination.current, filters);
        }}
      />
      <ConfirmationModal
        isOpen={!!partnerAppAction}
        onClose={() => {
          if (!partnerAppLoading) {
            setPartnerAppAction(null);
            setPartnerAppError(null);
          }
        }}
        onConfirm={handleConfirmPartnerApp}
        title={
          partnerAppAction?.mode === 'refloat'
            ? 'Refloat to Partner App?'
            : 'Send to Partner App?'
        }
        message={
          partnerAppAction?.mode === 'refloat'
            ? `Resend booking #${partnerAppAction.job.id} (${partnerAppAction.job.client_name}) to the partner app? All approved and verified technicians will get the alert again.`
            : `Send booking #${partnerAppAction?.job.id} (${partnerAppAction?.job.client_name}) to the partner app? All approved and verified technicians in the system will be notified.`
        }
        confirmText={partnerAppAction?.mode === 'refloat' ? 'Yes, Refloat' : 'Yes, Send'}
        cancelText="No, Cancel"
        type="info"
        isLoading={partnerAppLoading}
      >
        {partnerAppError && (
          <p className="mt-3 text-sm font-medium text-red-600">{partnerAppError}</p>
        )}
      </ConfirmationModal>
      <ConfirmationModal
        isOpen={!!removeTechId}
        onClose={() => {
          setRemoveTechId(null);
          setRemoveRemarks('');
          setRemoveErrors([]);
        }}
        onConfirm={handleRemoveTechnician}
        title="Remove Technician"
        message="Are you sure you want to remove the technician from this booking? It will be moved back to the Pending tab."
        confirmText="Yes, Remove"
        type="danger"
        isConfirmDisabled={!removeRemarks.trim() || removeErrors.length > 0}
      >
        <div className="mt-4 space-y-2">
          <label className="text-[11px] font-black text-gray-700 uppercase tracking-widest block">
            Removal Remarks *
          </label>
          <textarea
            value={removeRemarks}
            onChange={(e) => handleRemoveRemarksChange(e.target.value)}
            placeholder="Why are you removing the technician? (min 4 chars)"
            className={`w-full p-3 text-sm border rounded-lg outline-none transition-all ${
              removeErrors.length > 0 
                ? 'border-red-500 bg-red-50 focus:ring-1 focus:ring-red-200' 
                : 'border-gray-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-100'
            }`}
            rows={3}
            autoFocus
          />
          {removeErrors.length > 0 && (
            <p className="text-[10px] font-black text-red-500 uppercase animate-fade-in">
              {removeErrors[0]}
            </p>
          )}
        </div>
      </ConfirmationModal>
      <CompleteJobModal
        isOpen={!!doneId}
        onClose={() => setDoneId(null)}
        onConfirm={handleMarkAsDone}
        jobCard={selectedJobCard}
        isLoading={loading}
      />
      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        jobCard={selectedJobCard}
        onSuccess={() => {
          loadJobCards(pagination.current, filters);
        }}
      />

      <ReminderModal
        isOpen={showEditReminderModal}
        onClose={() => {
          setShowEditReminderModal(false);
          setEditReminderData(null);
        }}
        onSuccess={() => {
          loadReminders(filters);
        }}
        editData={editReminderData}
      />
    </div>
  );
};

export default JobCards;
