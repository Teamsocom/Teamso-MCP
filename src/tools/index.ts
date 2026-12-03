import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { TeamsoClient } from '../client.js';
import { registerGetMe } from './account.js';
import {
  registerCallApiRead,
  registerCallApiWrite,
  registerDescribeApiEndpoint,
  registerFindApiEndpoints,
  registerListApiModules,
  registerRequestSmsCode,
} from './api.js';
import { registerApproveOrRejectLeave, registerListPendingApprovals } from './approvals.js';
import { registerAddReminder, registerCalendarEvents, registerCalendarLayers } from './calendar.js';
import { registerGiveBadge, registerListBadges, registerListMyBadges } from './badges.js';
import { registerListAnnouncements } from './communication.js';
import {
  registerGetCostForecastBreakdown,
  registerGetCostForecastSummary,
  registerListCostForecasts,
} from './costForecast.js';
import { registerGetEmployeeProfile, registerSearchEmployees } from './employees.js';
import {
  registerGetHelpArticle,
  registerListHelpModules,
  registerSearchHelpArticles,
} from './help.js';
import {
  registerCalculateLeaveDays,
  registerCancelLeaveRequest,
  registerChangeLeaveRequest,
  registerCreateLeaveRequest,
  registerGetMyLeaveBalance,
  registerListLeaveTypes,
  registerListMyLeaves,
  registerRequestLeaveOtp,
} from './leave.js';
import { registerListJobCandidates, registerListJobPostings } from './ats.js';
import { registerCreateExpense, registerListExpenseTypes, registerListMyExpenses } from './expense.js';
import { registerListOnboardingCandidates } from './onboarding.js';
import { registerExplainMyPayslip, registerGetPayslipPdf, registerListMyPayslips } from './payroll.js';
import {
  registerAddProvisioningTaskComment,
  registerCompleteProvisioningTask,
  registerGetProvisioningFlow,
  registerListMyProvisioningTasks,
  registerListProvisioningFlows,
  registerPreviewProvisioning,
} from './provisioning.js';
import {
  registerDecideMissedScanRequest,
  registerGetMyAttendanceToday,
  registerGetTeamAttendanceToday,
  registerListMissedScanRequests,
  registerListMyMissedScans,
  registerRequestMissedScan,
} from './pdks.js';
import { registerListMyShifts } from './shift.js';
import {
  registerApproveMyTimesheet,
  registerDisputeMyTimesheet,
  registerGetTimesheetApprovalStatus,
  registerListMyTimesheets,
} from './timesheet.js';
import {
  registerAddGoalProgress,
  registerApproveGoal,
  registerApproveGoalEvaluation,
  registerCreateUserGoal,
  registerListMyGoals,
  registerListPerformancePeriods,
  registerListTeamGoals,
  registerReviseAndApproveGoal,
  registerSendGoalsToApproval,
  registerUpdateGoalActualValue,
  registerUpdateManagerActualValue,
} from './performance.js';
import {
  registerGetSimulationResults,
  registerListSimulationAssignments,
  registerListSimulations,
} from './simulation.js';

type ToolRegistrar = (server: McpServer, client: TeamsoClient) => void;

/**
 * Every tool this package serves, in registration order. The names are a
 * contract: the hosted server routes any other tool name to the backend MCP,
 * and the documentation pages list exactly these.
 */
const REGISTRARS = {
  search_help_articles: registerSearchHelpArticles,
  get_help_article: registerGetHelpArticle,
  list_help_modules: registerListHelpModules,
  get_me: registerGetMe,
  list_leave_types: registerListLeaveTypes,
  get_my_leave_balance: registerGetMyLeaveBalance,
  calculate_leave_days: registerCalculateLeaveDays,
  request_leave_otp: registerRequestLeaveOtp,
  create_leave_request: registerCreateLeaveRequest,
  list_my_leaves: registerListMyLeaves,
  cancel_leave_request: registerCancelLeaveRequest,
  change_leave_request: registerChangeLeaveRequest,
  list_pending_approvals: registerListPendingApprovals,
  approve_or_reject_leave: registerApproveOrRejectLeave,
  search_employees: registerSearchEmployees,
  get_employee_profile: registerGetEmployeeProfile,
  list_performance_periods: registerListPerformancePeriods,
  list_my_goals: registerListMyGoals,
  list_team_goals: registerListTeamGoals,
  create_user_goal: registerCreateUserGoal,
  send_goals_to_approval: registerSendGoalsToApproval,
  approve_goal: registerApproveGoal,
  revise_and_approve_goal: registerReviseAndApproveGoal,
  update_goal_actual_value: registerUpdateGoalActualValue,
  update_manager_actual_value: registerUpdateManagerActualValue,
  approve_goal_evaluation: registerApproveGoalEvaluation,
  add_goal_progress: registerAddGoalProgress,
  list_badges: registerListBadges,
  give_badge: registerGiveBadge,
  list_my_badges: registerListMyBadges,
  list_simulation_assignments: registerListSimulationAssignments,
  get_simulation_results: registerGetSimulationResults,
  list_simulations: registerListSimulations,
  list_cost_forecasts: registerListCostForecasts,
  get_cost_forecast_summary: registerGetCostForecastSummary,
  get_cost_forecast_breakdown: registerGetCostForecastBreakdown,
  list_provisioning_flows: registerListProvisioningFlows,
  get_provisioning_flow: registerGetProvisioningFlow,
  list_my_provisioning_tasks: registerListMyProvisioningTasks,
  complete_provisioning_task: registerCompleteProvisioningTask,
  add_provisioning_task_comment: registerAddProvisioningTaskComment,
  preview_provisioning: registerPreviewProvisioning,
  list_announcements: registerListAnnouncements,
  list_my_payslips: registerListMyPayslips,
  explain_my_payslip: registerExplainMyPayslip,
  get_payslip_pdf: registerGetPayslipPdf,
  get_my_attendance_today: registerGetMyAttendanceToday,
  get_team_attendance_today: registerGetTeamAttendanceToday,
  list_my_missed_scans: registerListMyMissedScans,
  request_missed_scan: registerRequestMissedScan,
  list_missed_scan_requests: registerListMissedScanRequests,
  decide_missed_scan_request: registerDecideMissedScanRequest,
  list_my_timesheets: registerListMyTimesheets,
  approve_my_timesheet: registerApproveMyTimesheet,
  dispute_my_timesheet: registerDisputeMyTimesheet,
  get_timesheet_approval_status: registerGetTimesheetApprovalStatus,
  list_my_shifts: registerListMyShifts,
  list_expense_types: registerListExpenseTypes,
  list_my_expenses: registerListMyExpenses,
  create_expense: registerCreateExpense,
  list_job_postings: registerListJobPostings,
  list_job_candidates: registerListJobCandidates,
  list_onboarding_candidates: registerListOnboardingCandidates,
  calendar_layers: registerCalendarLayers,
  calendar_events: registerCalendarEvents,
  add_reminder: registerAddReminder,
  find_api_endpoints: registerFindApiEndpoints,
  list_api_modules: registerListApiModules,
  describe_api_endpoint: registerDescribeApiEndpoint,
  call_api_read: registerCallApiRead,
  call_api_write: registerCallApiWrite,
  request_sms_code: registerRequestSmsCode,
} as const satisfies Record<string, ToolRegistrar>;

export type ToolName = keyof typeof REGISTRARS;

export const TOOL_NAMES: readonly ToolName[] = Object.freeze(Object.keys(REGISTRARS) as ToolName[]);

/**
 * Tool groups for `TEAMSO_TOOLSETS` / the `toolsets` option. Every tool is in
 * exactly one group; `api` holds the generic tools that reach every module.
 */
export const TOOLSETS = Object.freeze({
  core: Object.freeze(['get_me']),
  help: Object.freeze(['search_help_articles', 'get_help_article', 'list_help_modules']),
  leave: Object.freeze([
    'list_leave_types',
    'get_my_leave_balance',
    'calculate_leave_days',
    'request_leave_otp',
    'create_leave_request',
    'list_my_leaves',
    'cancel_leave_request',
    'change_leave_request',
  ]),
  approvals: Object.freeze(['list_pending_approvals', 'approve_or_reject_leave']),
  employees: Object.freeze(['search_employees', 'get_employee_profile']),
  performance: Object.freeze([
    'list_performance_periods',
    'list_my_goals',
    'list_team_goals',
    'create_user_goal',
    'send_goals_to_approval',
    'approve_goal',
    'revise_and_approve_goal',
    'update_goal_actual_value',
    'update_manager_actual_value',
    'approve_goal_evaluation',
    'add_goal_progress',
  ]),
  badges: Object.freeze(['list_badges', 'give_badge', 'list_my_badges']),
  simulation: Object.freeze(['list_simulation_assignments', 'get_simulation_results', 'list_simulations']),
  cost_forecast: Object.freeze(['list_cost_forecasts', 'get_cost_forecast_summary', 'get_cost_forecast_breakdown']),
  provisioning: Object.freeze([
    'list_provisioning_flows',
    'get_provisioning_flow',
    'list_my_provisioning_tasks',
    'complete_provisioning_task',
    'add_provisioning_task_comment',
    'preview_provisioning',
  ]),
  communication: Object.freeze(['list_announcements']),
  payroll: Object.freeze(['list_my_payslips', 'explain_my_payslip', 'get_payslip_pdf']),
  pdks: Object.freeze([
    'get_my_attendance_today',
    'get_team_attendance_today',
    'list_my_missed_scans',
    'request_missed_scan',
    'list_missed_scan_requests',
    'decide_missed_scan_request',
  ]),
  timesheet: Object.freeze([
    'list_my_timesheets',
    'approve_my_timesheet',
    'dispute_my_timesheet',
    'get_timesheet_approval_status',
  ]),
  shift: Object.freeze(['list_my_shifts']),
  expense: Object.freeze(['list_expense_types', 'list_my_expenses', 'create_expense']),
  ats: Object.freeze(['list_job_postings', 'list_job_candidates']),
  onboarding: Object.freeze(['list_onboarding_candidates']),
  calendar: Object.freeze(['calendar_layers', 'calendar_events', 'add_reminder']),
  api: Object.freeze([
    'find_api_endpoints',
    'list_api_modules',
    'describe_api_endpoint',
    'call_api_read',
    'call_api_write',
    'request_sms_code',
  ]),
} as const satisfies Record<string, readonly ToolName[]>);

export type ToolsetName = keyof typeof TOOLSETS;

export const TOOLSET_NAMES: readonly ToolsetName[] = Object.freeze(Object.keys(TOOLSETS) as ToolsetName[]);

export interface RegisterToolsOptions {
  /**
   * Tool groups to serve (see TOOLSETS): an array or a comma-separated list such as
   * `"core,leave,api"`. `all`, an empty list or undefined serve every tool.
   */
  toolsets?: string | readonly string[];
}

/**
 * Tool names for a toolset selection, in TOOL_NAMES order. Throws on unknown
 * toolset names so a typo in `TEAMSO_TOOLSETS` is not silently ignored.
 */
export function resolveToolsets(toolsets?: string | readonly string[]): ToolName[] {
  const requested = (typeof toolsets === 'string' ? toolsets.split(',') : [...(toolsets ?? [])])
    .map(name => name.trim().toLowerCase())
    .filter(Boolean);
  if (requested.length === 0 || requested.includes('all')) return [...TOOL_NAMES];
  const unknown = requested.filter(name => !(TOOLSET_NAMES as readonly string[]).includes(name));
  if (unknown.length) {
    throw new Error(`Unknown Teamso toolset(s): ${unknown.join(', ')}. `
      + `Valid toolsets: ${TOOLSET_NAMES.join(', ')} (or all).`);
  }
  const selected = new Set<string>(requested.flatMap(name => TOOLSETS[name as ToolsetName]));
  return TOOL_NAMES.filter(name => selected.has(name));
}

export function registerTools(server: McpServer, client: TeamsoClient, options: RegisterToolsOptions = {}): void {
  const target = withAnnotationTitles(server);
  for (const name of resolveToolsets(options.toolsets)) {
    REGISTRARS[name](target, client);
  }
}

type ToolConfig = { title?: string; annotations?: Record<string, unknown> };

/**
 * MCP directories (Claude's Connectors Directory, the ChatGPT plugin review) read a tool's display name from
 * `annotations.title`; every tool here has a top-level `title`, so it is copied into the annotations too.
 */
function withAnnotationTitles(server: McpServer): McpServer {
  return new Proxy(server, {
    get(target, property, receiver) {
      if (property !== 'registerTool') return Reflect.get(target, property, receiver);
      const register = target.registerTool as (...args: unknown[]) => unknown;
      return (name: string, config: ToolConfig, callback: unknown) => register.call(
        target,
        name,
        config.title && !config.annotations?.['title']
          ? { ...config, annotations: { ...config.annotations, title: config.title } }
          : config,
        callback,
      );
    },
  });
}

export {
  registerSearchHelpArticles,
  registerGetHelpArticle,
  registerListHelpModules,
  registerGetMe,
  registerListLeaveTypes,
  registerGetMyLeaveBalance,
  registerCalculateLeaveDays,
  registerRequestLeaveOtp,
  registerCreateLeaveRequest,
  registerListMyLeaves,
  registerCancelLeaveRequest,
  registerChangeLeaveRequest,
  registerListPendingApprovals,
  registerApproveOrRejectLeave,
  registerSearchEmployees,
  registerGetEmployeeProfile,
  registerListPerformancePeriods,
  registerListMyGoals,
  registerListTeamGoals,
  registerCreateUserGoal,
  registerSendGoalsToApproval,
  registerApproveGoal,
  registerReviseAndApproveGoal,
  registerUpdateGoalActualValue,
  registerUpdateManagerActualValue,
  registerApproveGoalEvaluation,
  registerAddGoalProgress,
  registerListBadges,
  registerGiveBadge,
  registerListMyBadges,
  registerListSimulationAssignments,
  registerGetSimulationResults,
  registerListSimulations,
  registerListCostForecasts,
  registerGetCostForecastSummary,
  registerGetCostForecastBreakdown,
  registerListProvisioningFlows,
  registerGetProvisioningFlow,
  registerListMyProvisioningTasks,
  registerCompleteProvisioningTask,
  registerAddProvisioningTaskComment,
  registerPreviewProvisioning,
  registerListAnnouncements,
  registerListMyPayslips,
  registerExplainMyPayslip,
  registerGetPayslipPdf,
  registerGetMyAttendanceToday,
  registerGetTeamAttendanceToday,
  registerListMyMissedScans,
  registerRequestMissedScan,
  registerListMissedScanRequests,
  registerDecideMissedScanRequest,
  registerListMyTimesheets,
  registerApproveMyTimesheet,
  registerDisputeMyTimesheet,
  registerGetTimesheetApprovalStatus,
  registerListMyShifts,
  registerListExpenseTypes,
  registerListMyExpenses,
  registerCreateExpense,
  registerListJobPostings,
  registerListJobCandidates,
  registerListOnboardingCandidates,
  registerCalendarLayers,
  registerCalendarEvents,
  registerAddReminder,
  registerFindApiEndpoints,
  registerListApiModules,
  registerDescribeApiEndpoint,
  registerCallApiRead,
  registerCallApiWrite,
  registerRequestSmsCode,
};
