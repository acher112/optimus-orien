from django.urls import path, include
from rest_framework.routers import DefaultRouter

from . import (
    views, onboarding_views, reports, staff, finance, communication,
    fees, salaries, exams, platform_owner, imports, announcements, study_materials,
    permission_views, views_risk, exam_engine_views, principal_views, attendance_views,
    teacher_views, aqi_views, student_views, discussion_views, psychological_evaluation_views,
    parent_views, landing_views, subscription_views, record_views, teacher_performance_views,
    public_directory_views, network_views, communication_views, inbox_views,
    discussion_forum_views, independent_views, platform_independent_views
)

r = DefaultRouter()
for name, view in [
    ('schools', views.Schools),
    ('classes', views.Classes),
    ('students', views.Students),
    ('subjects', views.Subjects),
    ('years', views.Years),
    ('enrollments', views.Enrollments),
    ('assessments', views.Assessments),
    ('grades', views.Grades),
    ('attendance', views.AttendanceRecords),
    ('homework', views.HomeworkItems),
    ('submissions', views.Submissions),
    ('observations', views.Observations),
    ('cases', views.Cases),
    ('interventions', views.Interventions),
    ('notifications', views.Notifications),
    ('audit', views.AuditLog)
]:
    r.register(name, view, basename=name)

urlpatterns = [
    # Class-Subject Assignments
    path('classes/<int:class_id>/subjects/', views.class_subjects_api),

    # Attendance Registers (Class/Student & Staff)
    path('attendance/class-register/', attendance_views.class_attendance_register),
    path('attendance/history/', attendance_views.attendance_history),

    # Staff HR & Lifecycle
    path('staff/', staff.staff_list),
    path('staff/attendance/', staff.staff_attendance),
    path('staff/history/', staff.staff_history),
    path('staff/<int:pk>/', staff.staff_detail),
    path('staff/<int:pk>/promote/', staff.staff_promote),
    path('staff/<int:pk>/assign-role/', staff.staff_assign_role),
    path('staff/<int:pk>/terminate/', staff.staff_terminate),
    path('staff/<int:pk>/reinstate/', staff.staff_reinstate),
    path('staff/<int:pk>/assignments/', staff.staff_assignments),
    path('staff/<int:pk>/assignments/<int:assignment_id>/end/', staff.staff_end_assignment),
    path('staff/<int:pk>/assignments/transfer-class/', staff.staff_transfer_class),

    # Teacher Portal (Isolated)
    path('teacher/dashboard/', teacher_views.teacher_dashboard),
    path('teacher/my-class/', teacher_views.teacher_my_class),
    path('teacher/my-subjects/', teacher_views.teacher_my_subjects),
    path('teacher/scope/', teacher_views.teacher_scope_view),

    # Finance
    path('finance/summary/', finance.summary),
    path('finance/categories/', finance.categories),
    path('finance/categories/<int:pk>/', finance.category_detail),
    path('finance/entries/', finance.entries),
    path('finance/entries/<int:pk>/', finance.entry_detail),
    path('finance/entries/<int:pk>/void/', finance.entry_void),

    # Fees Management
    path('fees/heads/', fees.heads),
    path('fees/heads/<int:pk>/', fees.head_detail),
    path('fees/structures/', fees.structures),
    path('fees/structures/<int:pk>/', fees.structure_detail),
    path('fees/concessions/', fees.concessions),
    path('fees/concessions/<int:pk>/', fees.concession_detail),
    path('fees/vouchers/generate/', fees.generate_vouchers),
    path('fees/student-voucher/', fees.student_voucher_create),
    path('fees/vouchers/', fees.vouchers_list),
    path('fees/vouchers/<int:pk>/', fees.voucher_detail),
    path('fees/ledger/<int:student_id>/', fees.student_ledger),
    path('fees/payments/', fees.payments),
    path('fees/payments/<int:pk>/approve/', fees.payment_approve),
    path('fees/payments/bulk-approve/', fees.payments_bulk_approve),
    path('fees/payments/<int:pk>/void/', fees.payment_void),
    path('fees/defaulters/', fees.defaulters),
    path('fees/defaulters/<int:student_id>/remind/', fees.defaulter_send_reminder),
    path('fees/summary/', fees.fees_summary),

    # Staff Salaries
    path('salaries/structures/', salaries.salary_structures),
    path('salaries/adjustments/', salaries.salary_adjustments),
    path('salaries/generate/', salaries.salaries_generate),
    path('salaries/sheet/', salaries.salaries_sheet),
    path('salaries/sheet/<int:pk>/pay/', salaries.salary_pay),
    path('salaries/sheet/<int:pk>/status/', salaries.salary_status_update),
    path('salaries/sheet/<int:pk>/void/', salaries.salary_void),
    path('salaries/sheet/<int:pk>/payslip/', salaries.salary_payslip),
    path('salaries/my-payslips/', salaries.my_payslips),
    path('salaries/summary/', salaries.salaries_summary),

    # Examinations
    path('exams/sessions/', exams.exam_sessions),
    path('exams/sessions/<int:pk>/', exams.exam_session_detail),
    path('exams/sessions/<int:pk>/publish/', exams.exam_session_publish),
    path('exams/papers/', exams.exam_papers),
    path('exams/papers/<int:pk>/', exams.exam_paper_detail),
    path('exams/papers/<int:paper_id>/marks/', exams.exam_marks_grid),
    path('exams/corrections/', exams.exam_corrections),
    path('exams/results-sheet/', exams.exam_results_sheet),
    path('exams/report-card/', exams.student_report_card),
    path('exams/grading-scales/', exams.grading_scales),
    path('exams/grading-scales/<int:pk>/', exams.grading_scale_detail),
    path('exams/grading-scales/<int:pk>/set-default/', exams.grading_scale_set_default),
    path('exams/grading-scales/composite-evaluation/', exams.grading_scale_composite_evaluation),

    # Configurable Examination Engine & Academic Performance
    path('exams/engine/configurations/', exam_engine_views.engine_configurations),
    path('exams/engine/configurations/<int:pk>/', exam_engine_views.engine_configuration_detail),
    path('exams/engine/configurations/<int:pk>/publish/', exam_engine_views.engine_configuration_publish),
    path('exams/engine/configurations/<int:pk>/recalculate/', exam_engine_views.engine_configuration_recalculate),
    path('exams/engine/configurations/<int:config_id>/marks-grid/', exam_engine_views.engine_marks_grid),
    path('exams/engine/analytics/', exam_engine_views.engine_analytics),
    path('exams/engine/student-transcript/', exam_engine_views.engine_student_transcript),

    # Platform Owner & Governance
    path('platform/overview/', platform_owner.platform_overview),
    path('platform/plans/', platform_owner.platform_plans),
    path('platform/support-grants/', platform_owner.support_grants),
    path('platform/support-grants/<int:pk>/revoke/', platform_owner.support_grant_revoke),
    path('invitations/', platform_owner.invitations),
    path('invitations/accept/', platform_owner.accept_invitation),
    path('holidays/', platform_owner.holiday_calendar),
    path('holidays/<int:pk>/', platform_owner.holiday_calendar),
    path('timetables/', platform_owner.class_timetables),
    path('timetables/<int:pk>/', platform_owner.timetable_detail),
    path('imports/csv/', imports.csv_import),
    path('imports/template/', imports.download_import_template),
    path('imports/inspect-file/', imports.inspect_import_file),

    # Subscription, Invoicing & Entitlements
    path('public/pricing/', subscription_views.public_pricing_view),
    path('public/billing-info/', subscription_views.public_billing_info_view),
    path('subscription/current/', subscription_views.school_subscription_current_view),
    path('subscription/entitlements/', subscription_views.school_entitlements_view),
    path('subscription/invoice-estimate/', subscription_views.school_invoice_estimate_view),
    path('subscription/bank-details/', subscription_views.school_bank_details_view),
    path('subscription/orders/', subscription_views.school_subscription_orders_view),
    path('subscription/orders/<str:order_number>/verify/', subscription_views.school_order_verify_view),
    path('subscription/orders/<str:order_number>/status/', subscription_views.school_order_status_view),
    path('subscription/orders/<str:order_number>/cancel/', subscription_views.school_order_cancel_view),
    path('subscription/orders/<int:pk>/receipt/', subscription_views.school_order_receipt_view),
    path('subscription/downgrade/', subscription_views.school_subscription_downgrade_view),
    path('subscription/webhook/', subscription_views.subscription_payment_webhook_view),
    path('subscription/webhook/paddle/', subscription_views.paddle_webhook_view),
    path('subscription/refund-requests/', subscription_views.school_refund_requests_view),
    path('platform-admin/billing/refund-requests/', subscription_views.platform_admin_refund_requests_view),
    path('platform-admin/billing/refund-requests/<int:pk>/action/', subscription_views.platform_admin_refund_action_view),
    path('platform-admin/billing/settings/', subscription_views.platform_admin_billing_settings_view),
    path('platform-admin/billing/periods/', subscription_views.platform_admin_billing_periods_view),
    path('platform-admin/billing/plans/', subscription_views.platform_admin_plans_view),
    path('platform-admin/billing/plans/<int:pk>/', subscription_views.platform_admin_plan_detail_view),
    path('platform-admin/billing/features/', subscription_views.platform_admin_features_view),
    path('platform-admin/billing/schools/', subscription_views.platform_admin_schools_view),
    path('platform-admin/billing/schools/create/', subscription_views.platform_admin_create_school_view),
    path('platform-admin/billing/schools/<int:school_id>/', subscription_views.platform_admin_school_detail_view),
    path('platform-admin/billing/schools/<int:school_id>/update/', subscription_views.platform_admin_update_school_view),
    path('platform-admin/billing/schools/<int:school_id>/delete/', subscription_views.platform_admin_delete_school_view),
    path('platform-admin/billing/schools/<int:school_id>/alter/', subscription_views.platform_admin_alter_school_subscription_view),
    path('platform-admin/billing/finance-analytics/', subscription_views.platform_admin_finance_analytics_view),
    path('platform-admin/billing/orders/', subscription_views.platform_admin_orders_view),
    path('platform-admin/billing/orders/<int:order_id>/approve/', subscription_views.platform_admin_order_approve_view),
    path('platform-admin/billing/orders/<int:order_id>/reject/', subscription_views.platform_admin_order_reject_view),
    path('platform-admin/billing/schools/<int:school_id>/feature-override/', subscription_views.platform_admin_feature_overrides_view),
    path('platform-admin/billing/schools/<int:school_id>/feature-override/<int:override_id>/', subscription_views.platform_admin_feature_override_delete_view),

    # Platform Admin Independent Teachers & Tutors Ecosystem
    path('platform-admin/independent-teachers/', platform_independent_views.platform_admin_independent_teachers_list),
    path('platform-admin/independent-teachers/<int:teacher_id>/', platform_independent_views.platform_admin_independent_teacher_detail),
    path('platform-admin/independent-teachers/<int:teacher_id>/update/', platform_independent_views.platform_admin_independent_teacher_update),
    path('platform-admin/independent-teachers/<int:teacher_id>/delete/', platform_independent_views.platform_admin_independent_teacher_delete),
    path('platform-admin/independent-teachers/<int:teacher_id>/students/<int:enrollment_id>/action/', platform_independent_views.platform_admin_independent_student_action),
    path('platform-admin/independent-teachers/<int:teacher_id>/classrooms/<int:classroom_id>/action/', platform_independent_views.platform_admin_independent_classroom_action),

    # Role Permissions Management
    path('permissions/', permission_views.permissions_list),
    path('permissions/reset/', permission_views.permissions_reset),

    # Public landing page CMS and contact endpoints
    path('public/landing/', landing_views.public_landing_view),
    path('public/contact/', landing_views.public_contact_view),
    path('platform-admin/landing/features/', landing_views.admin_landing_features_view),
    path('platform-admin/landing/faqs/', landing_views.admin_landing_faqs_view),
    path('platform-admin/landing/plans/', landing_views.admin_landing_plans_view),
    path('platform-admin/landing/contacts/', landing_views.admin_landing_contacts_view),
    path('platform-admin/landing/settings/', landing_views.admin_landing_settings_view),

    # Public "Find a School" Directory & Campus Leaderboard
    path('public/schools/', public_directory_views.public_schools_list_view),
    path('public/schools/compare/', public_directory_views.public_schools_compare_view),
    path('public/schools/sitemap/', public_directory_views.public_schools_sitemap_view),
    path('public/schools/methodology/', public_directory_views.public_methodology_view),
    path('public/schools/<slug:slug>/', public_directory_views.public_school_detail_view),
    path('public/schools/<slug:slug>/reveal-contact/', public_directory_views.public_reveal_contact_view),
    path('public/schools/<slug:slug>/enquiry/', public_directory_views.public_submit_enquiry_view),

    # School-Side Public Profile & Enquiries Management
    path('schools/<int:school_id>/public-profile/', public_directory_views.school_public_profile_view),
    path('schools/<int:school_id>/public-profile/submit/', public_directory_views.school_public_profile_submit_view),
    path('schools/<int:school_id>/public-profile/unpublish/', public_directory_views.school_public_profile_unpublish_view),
    path('schools/<int:school_id>/public-enquiries/', public_directory_views.school_public_enquiries_view),
    path('schools/<int:school_id>/public-enquiries/<int:enquiry_id>/handle/', public_directory_views.school_public_enquiry_handle_view),
    path('principal/public-directory-consent/', public_directory_views.principal_public_consent_view),

    # Platform Admin Directory Moderation & Config
    path('platform-admin/public-directory/listings/', public_directory_views.admin_public_directory_listings_view),
    path('platform-admin/public-directory/listings/<int:listing_id>/approve/', public_directory_views.admin_public_directory_approve_view),
    path('platform-admin/public-directory/listings/<int:listing_id>/reject/', public_directory_views.admin_public_directory_reject_view),
    path('platform-admin/public-directory/listings/<int:listing_id>/unpublish/', public_directory_views.admin_public_directory_unpublish_view),
    path('platform-admin/public-directory/config/', public_directory_views.admin_public_directory_config_view),
    path('platform-admin/public-directory/trigger-snapshot/', public_directory_views.admin_public_directory_trigger_snapshot_view),

    # Admin aliases for public directory moderation
    path('admin/public-directory/listings/', public_directory_views.admin_public_directory_listings_view),
    path('admin/public-directory/listings/<int:listing_id>/approve/', public_directory_views.admin_public_directory_approve_view),
    path('admin/public-directory/listings/<int:listing_id>/reject/', public_directory_views.admin_public_directory_reject_view),
    path('admin/public-directory/listings/<int:listing_id>/unpublish/', public_directory_views.admin_public_directory_unpublish_view),
    path('admin/public-directory/config/', public_directory_views.admin_public_directory_config_view),
    path('admin/public-directory/trigger-snapshot/', public_directory_views.admin_public_directory_trigger_snapshot_view),

    # Existing core endpoints
    path('public/indicators/', onboarding_views.public_school_indicators),
    path('schools/<int:school_id>/setup/', onboarding_views.school_configuration),
    path('schools/<int:school_id>/setup/activate/', onboarding_views.activate_school_configuration),
    path('auth/csrf/', views.csrf),
    path('auth/login/', views.signin),
    path('auth/signin/', views.signin),
    path('auth/register/', views.register_account),
    path('auth/logout/', views.signout),
    path('auth/me/', views.me),
    path('avatars/presets/', views.avatar_presets),
    path('auth/password/', views.change_password),
    path('auth/forgot-password/', views.forgot_password),
    path('auth/reset-password/', views.reset_password_with_token),
    path('dashboard/', views.dashboard),
    path('students/<int:pk>/transfer/', views.transfer_student),
    path('reports/', reports.overview),
    path('reports/me/', reports.my_performance),
    path('reports/overview/', reports.overview),
    path('reports/campus/<int:school_id>/', reports.campus),
    path('reports/campuses/<int:school_id>/', reports.campus),
    path('reports/class/<int:class_id>/', reports.class_report),
    path('reports/campus/<int:school_id>/subject/<str:code>/', reports.subject_report),
    path('exports/students.csv', views.export_students),
    path('teachers/', views.teachers_list),
    path('accounts/', views.create_account),
    path('communication/channels/', communication.channels),
    path('communication/messages/', communication.messages),
    path('communication/messages/<int:pk>/', communication.message_detail),
    path('communication/assignments/', communication.assign_teacher),
    path('campuses/register/', views.register_campus),
    path('schools/<int:school_id>/users/', views.school_users),

    # Announcements
    path('announcements/', announcements.announcements_list),
    path('announcements/<int:pk>/', announcements.announcement_detail),

    # Universal Export
    path('export/', views.universal_export),

    # Study Materials
    path('materials/', study_materials.materials_list),
    path('materials/<int:pk>/', study_materials.material_detail),
    path('materials/<int:pk>/replace/', study_materials.material_replace),
    path('materials/<int:pk>/archive/', study_materials.material_archive),
    path('materials/<int:pk>/download/', study_materials.material_download),
    # Students at Risk (INT-001..INT-040)
    path('students/at-risk/', views_risk.students_at_risk),
    path('students/at-risk/criteria/', views_risk.risk_criteria_view),
    path('students/at-risk/criteria/activate/', views_risk.risk_criteria_activate),
    path('students/at-risk/<int:student_id>/case/', views_risk.risk_case_create),
    path('students/at-risk/<int:student_id>/dismiss/', views_risk.risk_dismiss),

    # Principal Portal Dashboard
    path('principal/dashboard/', principal_views.principal_dashboard),

    # Academic Quality Index (AQI) & Examination Engine (Levels 1 to 5)
    path('aqi/overview/', aqi_views.aqi_overview),
    path('aqi/campus/<int:school_id>/', aqi_views.aqi_campus),
    path('aqi/class/<int:class_id>/', aqi_views.aqi_class),
    path('aqi/class/<int:class_id>/subject/<int:subject_id>/', aqi_views.aqi_subject),
    path('aqi/student/<int:student_id>/', aqi_views.aqi_student),
    path('aqi/my-profile/', aqi_views.aqi_my_profile),
    path('aqi/explain/', aqi_views.aqi_explain),
    path('aqi/structures/', aqi_views.aqi_structures),
    path('aqi/structures/<int:pk>/', aqi_views.aqi_structure_detail),
    path('aqi/structures/<int:pk>/publish/', aqi_views.aqi_structure_publish),
    path('aqi/structures/<int:pk>/terms/', aqi_views.aqi_structure_terms),
    path('aqi/terms/<int:pk>/', aqi_views.aqi_term_detail),
    path('aqi/marks-grid/', aqi_views.aqi_marks_grid),
    path('aqi/export/', aqi_views.aqi_export),


    # Student Portal (Isolated)
    path('student/dashboard/', student_views.student_dashboard),
    path('student/attendance/', student_views.student_attendance),
    path('student/results/', student_views.student_results),
    path('student/profile/', student_views.student_profile),
    path('students/<int:pk>/reset-password/', student_views.reset_student_password),
    path('students/<int:pk>/credentials/', student_views.student_credentials_view),
    path('students/<int:pk>/inform-parent/', student_views.inform_parent_risk),
    path('users/<int:pk>/credentials/', student_views.user_credentials_view),
    path('users/lookup-credentials/', student_views.lookup_user_credentials),

    # Class Discussion (Moderated Subject Q&A)
    path('discussion/threads/', discussion_views.discussion_threads),
    path('discussion/threads/<int:pk>/', discussion_views.discussion_thread_detail),
    path('discussion/threads/<int:pk>/reply/', discussion_views.discussion_thread_reply),
    path('discussion/threads/<int:pk>/accept/', discussion_views.discussion_thread_accept),
    path('discussion/threads/<int:pk>/lock/', discussion_views.discussion_thread_lock),
    path('discussion/threads/<int:pk>/hide/', discussion_views.discussion_thread_hide),
    path('discussion/posts/<int:pk>/hide/', discussion_views.discussion_post_hide),
    path('discussion/reports/', discussion_views.discussion_reports),
    path('discussion/reports/<int:pk>/resolve/', discussion_views.discussion_report_resolve),
    path('discussion/students/<int:student_id>/mute/', discussion_views.discussion_student_mute),

    # Psychological Evaluation Module (School-Based Behavioural & Developmental Profile)
    path('psychological-evaluations/template/', psychological_evaluation_views.evaluation_template_view),
    path('psychological-evaluations/overview/', psychological_evaluation_views.hierarchical_overview),
    path('psychological-evaluations/class-summary/', psychological_evaluation_views.class_evaluation_summary),
    path('psychological-evaluations/student-profile/<int:student_id>/', psychological_evaluation_views.student_profile_view),
    path('psychological-evaluations/my-profile/', psychological_evaluation_views.student_my_profile_view),
    path('psychological-evaluations/workspace/', psychological_evaluation_views.teacher_workspace_view),
    path('psychological-evaluations/evaluations/find/', psychological_evaluation_views.get_evaluation_detail),
    path('psychological-evaluations/evaluations/save/', psychological_evaluation_views.save_evaluation_view),
    path('psychological-evaluations/evaluations/<int:pk>/revise/', psychological_evaluation_views.revise_evaluation_view),
    path('psychological-evaluations/publications/publish/', psychological_evaluation_views.publish_evaluation_view),
    path('psychological-evaluations/safeguarding/refer/', psychological_evaluation_views.create_safeguarding_referral),
    path('psychological-evaluations/safeguarding/list/', psychological_evaluation_views.list_safeguarding_referrals),
    path('psychological-evaluations/gender-analytics/', psychological_evaluation_views.gender_analytics_view),
    path('psychological-evaluations/audit-logs/', psychological_evaluation_views.evaluation_audit_logs_view),
    path('psychological-evaluations/export/', psychological_evaluation_views.export_evaluations_csv),

    
    # Parent Management (Principal & Org Admin)
    path('parents/', parent_views.parent_list),
    path('parents/check-duplicate/', parent_views.parent_check_duplicate),
    path('parents/register/', parent_views.parent_register),
    path('parents/export/', parent_views.parent_export),
    path('parents/<int:pk>/', parent_views.parent_detail),
    path('parents/<int:pk>/reveal-identity/', parent_views.parent_reveal_identity),
    path('parents/<int:pk>/link-child/', parent_views.parent_link_child),
    path('parents/<int:pk>/revoke-relationship/<int:rel_id>/', parent_views.parent_revoke_relationship),
    path('parents/<int:pk>/relationships/<int:rel_id>/', parent_views.parent_update_relationship),
    path('parents/<int:pk>/suspend/', parent_views.parent_suspend),
    path('parents/<int:pk>/reset-password/', parent_views.parent_reset_password),

    # Parent Portal (Self-Service for Parents)
    path('parent/home/', parent_views.parent_home),
    path('parent/children/<int:student_id>/overview/', parent_views.parent_child_overview),
    path('parent/children/<int:student_id>/results/', parent_views.parent_child_results),
    path('parent/children/<int:student_id>/attendance/', parent_views.parent_child_attendance),
    path('parent/children/<int:student_id>/risk-and-support/', parent_views.parent_child_risk_and_support),
    path('parent/alerts/<int:alert_id>/acknowledge/', parent_views.parent_acknowledge_alert),
    path('parent/children/<int:student_id>/teachers/', parent_views.parent_child_teachers),
    path('parent/children/<int:student_id>/callback-request/', parent_views.parent_create_callback),
    path('parent/children/<int:student_id>/homework/', parent_views.parent_child_homework),
    path('parent/children/<int:student_id>/fees/', parent_views.parent_child_fees),
    path('parent/children/<int:student_id>/report-card/', parent_views.parent_child_report_card),
    path('parent/notifications/', parent_views.parent_notifications_list),
    path('parent/notifications/<int:pk>/read/', parent_views.parent_notification_mark_read),
    path('parent/notification-preferences/', parent_views.parent_notification_preferences),

    # Record Module (Spec Part A)
    path('records/overview/', record_views.records_overview_view),
    path('records/staff/', record_views.records_staff_view),
    path('records/students/', record_views.records_students_view),
    path('records/fees/', record_views.records_fees_view),
    path('records/finance/', record_views.records_finance_view),
    path('records/salaries/', record_views.records_salaries_view),
    path('records/export/', record_views.records_export_view),
    path('records/events/<str:target_type>/', record_views.records_create_event_view),
    path('records/events/<str:target_type>/<int:event_id>/void/', record_views.records_void_event_view),

    # Teacher Performance Module (Spec Part B)
    path('teacher-performance/overview/', teacher_performance_views.teacher_performance_overview_view),
    path('teacher-performance/teachers/<int:teacher_id>/', teacher_performance_views.teacher_performance_detail_view),
    path('teacher-performance/me/', teacher_performance_views.teacher_performance_self_view),
    path('teacher-performance/criteria/', teacher_performance_views.teacher_performance_criteria_view),
    path('teacher-performance/criteria/preview/', teacher_performance_views.teacher_performance_preview_view),
    path('teacher-performance/alerts/', teacher_performance_views.teacher_performance_alerts_view),
    path('teacher-performance/alerts/<int:alert_id>/action/', teacher_performance_views.teacher_performance_alert_action_view),
    path('teacher-performance/notes/', teacher_performance_views.teacher_performance_notes_view),
    path('teacher-performance/export/', teacher_performance_views.teacher_performance_export_view),

    # Network Feature Endpoints
    path('network/profile/me/', network_views.MyNetworkProfileView.as_view()),
    path('network/profiles/<int:user_id>/', network_views.PublicNetworkProfileView.as_view()),
    path('network/consent/', network_views.NetworkConsentView.as_view()),
    path('network/consent/withdraw/', network_views.NetworkConsentWithdrawView.as_view()),
    path('network/school-settings/', network_views.SchoolNetworkSettingsView.as_view()),
    path('network/boards/principals/', network_views.PrincipalsBoardView.as_view()),
    path('network/boards/teachers/', network_views.TeachersBoardView.as_view()),
    path('network/boards/students/', network_views.StudentAchieversBoardView.as_view()),
    path('network/boards/meta/', network_views.BoardMetadataView.as_view()),
    path('network/requests/', network_views.ConnectionRequestsView.as_view()),
    path('network/requests/received/', network_views.ReceivedRequestsView.as_view()),
    path('network/requests/sent/', network_views.SentRequestsView.as_view()),
    path('network/requests/<int:pk>/accept/', network_views.AcceptRequestView.as_view()),
    path('network/requests/<int:pk>/decline/', network_views.DeclineRequestView.as_view()),
    path('network/requests/<int:pk>/withdraw/', network_views.WithdrawRequestView.as_view()),
    path('network/connections/', network_views.ConnectionsListView.as_view()),
    path('network/connections/<int:peer_id>/', network_views.ConnectionsListView.as_view()),
    path('network/connections/suggested/', network_views.SuggestedConnectionsView.as_view()),
    path('network/block/', network_views.BlockUserView.as_view()),
    path('network/block/<int:user_id>/', network_views.BlockUserView.as_view()),
    path('network/mute/', network_views.MuteUserView.as_view()),
    path('network/mute/<int:user_id>/', network_views.MuteUserView.as_view()),
    path('network/report/', network_views.FileReportView.as_view()),
    path('network/admin/moderation/', network_views.AdminModerationQueueView.as_view()),
    path('network/admin/moderation/<int:pk>/resolve/', network_views.AdminResolveReportView.as_view()),
    # E2EE Chat Endpoints (Stage 4)
    path('network/chat/keys/bundle/', network_views.UserKeyBundleView.as_view()),
    path('network/chat/keys/<int:user_id>/', network_views.PublicUserKeyBundleView.as_view()),
    path('network/chat/conversations/', network_views.ConversationsView.as_view()),
    path('network/chat/conversations/<int:conversation_id>/messages/', network_views.ConversationMessagesView.as_view()),

    # Communication Suite Endpoints (Leaderboard, Community, Online Assessments)
    path('communication/leaderboard/schools/', communication_views.LeaderboardSchoolsView.as_view()),
    path('communication/leaderboard/principals/', communication_views.LeaderboardPrincipalsView.as_view()),
    path('communication/leaderboard/teachers/', communication_views.LeaderboardTeachersView.as_view()),
    path('communication/leaderboard/students/', communication_views.LeaderboardStudentsView.as_view()),
    path('communication/leaderboard/schools/<int:pk>/', communication_views.SchoolDetailModalView.as_view()),
    path('communication/leaderboard/methodology/', communication_views.RankingMethodologyView.as_view()),
    path('communication/leaderboard/privacy/', communication_views.PrivacySettingsView.as_view()),

    path('communication/community/directory/', communication_views.CommunityDirectoryView.as_view()),
    path('communication/community/profile/<str:member_type>/<int:pk>/', communication_views.MemberProfileDetailView.as_view()),
    path('communication/community/connections/', communication_views.CommunityConnectionsView.as_view()),

    # Communication Inbox & E2EE Direct Messenger
    path('communication/inbox/conversations/', inbox_views.InboxConversationsView.as_view()),
    path('communication/inbox/conversations/<int:conversation_id>/messages/', inbox_views.InboxMessagesView.as_view()),
    path('communication/inbox/unread-count/', inbox_views.InboxUnreadCountView.as_view()),

    # Academic Q&A Discussion Forum (Multi-scope targeting)
    path('communication/discussions/', discussion_forum_views.QADiscussionListView.as_view()),
    path('communication/discussions/<int:pk>/', discussion_forum_views.QADiscussionDetailView.as_view()),
    path('communication/discussions/<int:pk>/answers/', discussion_forum_views.QADiscussionAnswerCreateView.as_view()),
    path('communication/discussions/<int:pk>/accept-solution/', discussion_forum_views.QADiscussionAcceptSolutionView.as_view()),
    path('communication/discussions/<int:pk>/helpful/', discussion_forum_views.QADiscussionHelpfulView.as_view()),

    path('communication/assessments/competitions/', communication_views.AssessmentsCompetitionsListView.as_view()),
    path('communication/assessments/competitions/<int:pk>/', communication_views.AssessmentsCompetitionDetailView.as_view()),
    path('communication/assessments/competitions/<int:pk>/attempt/', communication_views.AssessmentsAttemptSubmitView.as_view()),
    path('communication/assessments/generate-questions/', communication_views.AssessmentsGenerateQuestionsView.as_view()),
    path('communication/assessments/create-quiz/', communication_views.AssessmentsCreateQuizView.as_view()),
    path('communication/assessments/join/<str:code>/', communication_views.AssessmentsJoinByCodeView.as_view()),
    path('communication/assessments/leaderboard/', communication_views.AssessmentsLeaderboardView.as_view()),
    path('communication/assessments/peer-scores/<int:pk>/', communication_views.AssessmentsPeerScoresView.as_view()),
    path('communication/assessments/competitions/<int:pk>/standings/', communication_views.AssessmentsCompetitionStandingsView.as_view()),
    path('communication/assessments/analytics-badges/', communication_views.AssessmentsAnalyticsAndBadgesView.as_view()),

    # Independent Classroom Ecosystem (Teacher, Student & Parent)
    path('independent/register/', independent_views.independent_teacher_register),
    path('independent/verify-email/', independent_views.independent_teacher_verify_email),
    path('independent/resend-verification/', independent_views.independent_teacher_resend_verification),
    path('independent/class-groups/', independent_views.independent_class_groups_list_create),
    path('independent/class-groups/<int:group_id>/', independent_views.independent_class_group_detail),
    path('independent/class-groups/<int:group_id>/subjects/', independent_views.independent_class_group_add_subject),
    path('independent/class-groups/<int:group_id>/enroll-student/', independent_views.independent_class_group_enroll_student),
    path('independent/classrooms/', independent_views.independent_classrooms_list_create),
    path('independent/classrooms/<int:pk>/', independent_views.independent_classroom_detail),
    path('independent/classrooms/<int:classroom_id>/students/', independent_views.independent_classroom_students),
    path('independent/classrooms/<int:classroom_id>/importable-students/', independent_views.independent_importable_students),
    path('independent/enrollments/<int:enrollment_id>/credentials/', independent_views.independent_enrollment_credentials),
    path('independent/enrollments/<int:enrollment_id>/reset-credentials/', independent_views.independent_enrollment_reset_credentials),
    path('independent/enrollments/<int:enrollment_id>/credentials-pdf/', independent_views.independent_credentials_pdf),
    path('independent/enrollments/<int:enrollment_id>/', independent_views.independent_enrollment_detail),

    # Attendance
    path('independent/classrooms/<int:classroom_id>/attendance/', independent_views.independent_attendance_view),

    # Assessments & Marks Entry & Test Scheduler
    path('independent/classrooms/<int:classroom_id>/assessments/', independent_views.independent_assessments_list_create),
    path('independent/assessments/<int:assessment_id>/', independent_views.independent_assessment_detail),
    path('independent/assessments/<int:assessment_id>/grades/', independent_views.independent_assessment_grades_grid),
    path('independent/teacher/test-scheduler/', independent_views.independent_test_scheduler),

    # Analytics & Early Warnings
    path('independent/classrooms/<int:classroom_id>/analytics/', independent_views.independent_classroom_analytics),

    # Homework & Submissions
    path('independent/teacher/homework-dashboard/', independent_views.independent_teacher_homework_dashboard),
    path('independent/classrooms/<int:classroom_id>/homework/', independent_views.independent_homework_list_create),
    path('independent/homework/<int:homework_id>/', independent_views.independent_homework_detail),
    path('independent/homework/<int:homework_id>/submissions/', independent_views.independent_homework_submissions),
    path('independent/homework/<int:homework_id>/submit/', independent_views.independent_homework_submit),

    # Behaviour & Observation Records
    path('independent/behaviours/', independent_views.independent_teacher_behaviours_list),
    path('independent/classrooms/<int:classroom_id>/behaviours/', independent_views.independent_behaviour_views),
    path('independent/behaviours/<int:record_id>/', independent_views.independent_behaviour_detail),
    path('independent/teacher/behaviour-categories/', independent_views.independent_behaviour_categories),

    # Parent Meeting Manager
    path('independent/meetings/', independent_views.independent_meetings_list_create),
    path('independent/meetings/<int:slot_id>/', independent_views.independent_meeting_detail),
    path('independent/parent/meetings/', independent_views.independent_parent_meetings),
    path('independent/parent/meetings/<int:slot_id>/book/', independent_views.independent_parent_book_meeting),

    # Classroom Resource Library
    path('independent/resources/folders/', independent_views.independent_resource_folders),
    path('independent/resources/', independent_views.independent_resources_list_create),
    path('independent/resources/<int:resource_id>/', independent_views.independent_resource_detail),
    path('independent/resources/<int:resource_id>/clone/', independent_views.independent_resource_clone),

    # Class Announcements & Noticeboard
    path('independent/announcements/', independent_views.independent_announcements_list_create),
    path('independent/announcements/<int:announcement_id>/', independent_views.independent_announcement_detail),
    path('independent/announcements/<int:announcement_id>/mark-viewed/', independent_views.independent_announcement_mark_viewed),

    # Seating Arrangement Manager
    path('independent/classrooms/<int:classroom_id>/seating-plans/', independent_views.independent_seating_plans_list_create),
    path('independent/seating-plans/<int:plan_id>/', independent_views.independent_seating_plan_detail),

    # Classroom Group & Project Manager
    path('independent/classrooms/<int:classroom_id>/groups/', independent_views.independent_groups_list_create),
    path('independent/groups/<int:group_id>/', independent_views.independent_group_detail),
    path('independent/classrooms/<int:classroom_id>/projects/', independent_views.independent_projects_list_create),
    path('independent/projects/<int:project_id>/', independent_views.independent_project_detail),

    # Discussions & Doubts
    path('independent/classrooms/<int:classroom_id>/discussions/', independent_views.independent_discussion_list_create),
    path('independent/discussions/<int:post_id>/', independent_views.independent_discussion_detail),
    path('independent/discussions/<int:post_id>/reply/', independent_views.independent_discussion_reply),

    # Remedial Worksheets
    path('independent/classrooms/<int:classroom_id>/remedial-worksheets/', independent_views.independent_remedial_worksheets),
    path('independent/remedial-worksheets/<int:worksheet_id>/', independent_views.independent_remedial_worksheet_detail),

    # Tutoring Marketplace & Billing
    path('independent/tutors/', independent_views.independent_tutors_directory),
    path('independent/tutors/<int:teacher_user_id>/inquire/', independent_views.independent_tutor_trial_inquiry),
    path('independent/teacher/profile/', independent_views.independent_teacher_profile),
    path('independent/teacher/plan-subscription/', independent_views.independent_teacher_plan_subscription),
    path('independent/teacher/plan-subscription/verify/', independent_views.independent_teacher_plan_payment_verify),
    path('independent/teacher/plan-subscription/cancel/', independent_views.independent_teacher_plan_subscription_cancel),
    path('independent/teacher/enrolled-students/', independent_views.independent_teacher_all_enrolled_students),
    path('independent/teacher/performance/', independent_views.independent_teacher_performance_overview),
    path('independent/exam-criteria/', independent_views.independent_exam_criteria),
    path('independent/exam-criteria/composite-evaluation/', independent_views.independent_exam_criteria_composite),
    path('independent/exam-criteria/<int:scale_id>/', independent_views.independent_exam_criteria_detail),
    path('independent/exam-criteria/<int:scale_id>/set-default/', independent_views.independent_exam_criteria_set_default),
    path('independent/billing/invoices/', independent_views.independent_billing_invoices),
    path('independent/billing/invoices/<int:invoice_id>/', independent_views.independent_billing_invoice_detail),
    path('independent/billing/invoices/<int:invoice_id>/record-payment/', independent_views.independent_invoice_record_payment),

    # Student & Parent Portals
    path('independent/student/dashboard/', independent_views.independent_student_dashboard),
    path('independent/student/todos/', independent_views.independent_student_todos),
    path('independent/student/todos/<int:todo_id>/', independent_views.independent_student_todo_detail),
    path('independent/student/study-routine/', independent_views.independent_student_study_routine),
    path('independent/student/study-sessions/<int:session_id>/', independent_views.independent_student_study_session_detail),
    path('independent/student/study-goals/<int:goal_id>/', independent_views.independent_student_study_goal_detail),
    path('independent/parent/dashboard/', independent_views.independent_parent_dashboard),
    path('independent/parent/link-student/', independent_views.independent_parent_link_child),

    path('badges/', include('core.badge_urls')),

    path('', include(r.urls))

]
