import { z } from 'zod';

/**
 * Output schemas (zod raw shapes) for every tool. MCP clients validate
 * `structuredContent` against the JSON Schema generated from these, which
 * forbids unknown keys, so projections in `utils/structured.ts` must produce
 * exactly these fields.
 */

export const nextActionSchema = z.object({
  tool: z.string(),
  arguments: z.record(z.string(), z.unknown()),
  reason: z.string(),
});

const languageSchema = z.enum(['tr', 'en']);

// ------------------------------------------------------------------- help

export const helpArticleSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  module: z.string(),
  roles: z.array(z.string()),
  url: z.string(),
  resource: z.string(),
});

export const helpSearchOutputSchema = {
  lang: languageSchema,
  query: z.string(),
  results: z.array(helpArticleSummarySchema.extend({ score: z.number() })),
  nextAction: nextActionSchema.optional(),
};

export const helpArticleOutputSchema = {
  lang: languageSchema,
  article: helpArticleSummarySchema.extend({
    verified: z.string().optional(),
    routes: z.array(z.string()),
    related: z.array(z.string()),
  }),
};

export const helpModulesOutputSchema = {
  lang: languageSchema,
  modules: z.array(z.object({
    dir: z.string(),
    title: z.string(),
    description: z.string().optional(),
    articles: z.array(z.object({ id: z.string(), title: z.string() })),
  })),
};

// ---------------------------------------------------------------- account

const personRefSchema = z.object({
  id: z.string(),
  fullName: z.string(),
});

export const meOutputSchema = {
  user: z.object({
    id: z.string(),
    fullName: z.string(),
    name: z.string().optional(),
    surname: z.string().optional(),
    email: z.string().optional(),
    personnelId: z.string().optional(),
    company: z.object({ id: z.string().optional(), name: z.string().optional() }),
    department: z.string().optional(),
    position: z.string().optional(),
    branch: z.string().optional(),
    manager: personRefSchema.nullable(),
    roles: z.array(z.string()),
    permissions: z.array(z.string()),
    payrollManager: z.boolean(),
  }),
};

// ------------------------------------------------------------------ leave

const leavePolicySchema = z.object({
  leavePolicyUserId: z.string(),
  id: z.string().optional(),
  name: z.string().optional(),
});

export const leaveTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  remainingDays: z.number(),
  isDefault: z.boolean(),
  paid: z.boolean(),
  limitation: z.string().optional(),
  dayLimit: z.number().optional(),
  minDaysPerRequest: z.number().optional(),
  maxDaysPerRequest: z.number().optional(),
  documentRequired: z.boolean(),
  descriptionRequired: z.boolean(),
  birthdayLeave: z.boolean(),
  countsCalendarDays: z.boolean(),
});

export const leaveTypesOutputSchema = {
  policy: leavePolicySchema,
  leaveTypes: z.array(leaveTypeSchema),
};

export const leaveBalanceOutputSchema = {
  policy: leavePolicySchema,
  balances: z.array(z.object({
    leaveTypeId: z.string(),
    leaveTypeName: z.string(),
    remainingDays: z.number(),
    isDefault: z.boolean(),
  })),
};

const leaveRequestDraftSchema = z.object({
  leaveTypeId: z.string(),
  leaveTypeName: z.string(),
  start: z.string(),
  end: z.string(),
  workingDays: z.number(),
  returnToWorkDate: z.string().optional(),
});

export const leaveCalculationOutputSchema = {
  request: leaveRequestDraftSchema,
  remainingDays: z.number(),
  remainingAfterRequest: z.number(),
  canRequest: z.boolean(),
  problems: z.array(z.string()),
  nextAction: nextActionSchema.optional(),
};

export const otpOutputSchema = {
  sent: z.boolean(),
  validForSeconds: z.number(),
  message: z.string(),
  nextAction: nextActionSchema,
};

export const leaveSummarySchema = z.object({
  id: z.string(),
  leaveTypeId: z.string().optional(),
  leaveTypeName: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  workingDays: z.number().optional(),
  status: z.string(),
  statusCode: z.number().optional(),
  description: z.string().optional(),
  answer: z.string().optional(),
  createdAt: z.string().optional(),
});

export const leaveCreatedOutputSchema = {
  created: z.boolean(),
  request: leaveRequestDraftSchema,
  leave: leaveSummarySchema.nullable(),
  message: z.string(),
};

export const leaveListOutputSchema = {
  leaves: z.array(leaveSummarySchema),
  total: z.number(),
  truncated: z.boolean(),
};

export const leaveCancelledOutputSchema = {
  cancelled: z.boolean(),
  /** WITHDRAWN (request still undecided), CANCELLED (approved leave, applied at once) or SENT_FOR_APPROVAL. */
  outcome: z.enum(['WITHDRAWN', 'CANCELLED', 'SENT_FOR_APPROVAL']),
  changeId: z.string().optional(),
  leave: leaveSummarySchema,
  closedPayrollPeriods: z.array(z.string()),
  message: z.string(),
};

/** TMS-4990: change_leave_request (preview without otp_code, the request with it). */
export const leaveChangeOutputSchema = {
  submitted: z.boolean(),
  kind: z.enum(['RESCHEDULE', 'EARLY_RETURN']),
  leave: leaveSummarySchema,
  preview: z.object({
    newStart: z.string().optional(),
    newEnd: z.string().optional(),
    newReturnToWork: z.string().optional(),
    newWorkingDays: z.number().optional(),
    daysBackToBalance: z.number(),
    closedPayrollPeriods: z.array(z.string()),
    appliesAtOnce: z.boolean(),
  }),
  status: z.enum(['PREVIEW', 'PENDING', 'APPROVED']),
  changeId: z.string().optional(),
  message: z.string(),
  nextAction: z.object({ tool: z.string(), arguments: z.record(z.string(), z.unknown()), reason: z.string() }).optional(),
};

// -------------------------------------------------------------- approvals

export const pendingApprovalSchema = z.object({
  leaveId: z.string(),
  requester: personRefSchema.nullable(),
  leaveTypeName: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  workingDays: z.number().optional(),
  description: z.string().optional(),
  approvalStep: z.number().optional(),
  createdAt: z.string().optional(),
  team: z.object({
    summary: z.string(),
    clean: z.boolean(),
    balanceAfter: z.number().optional(),
    shiftDays: z.array(z.string()),
    overlaps: z.array(z.object({
      name: z.string(),
      start: z.string().optional(),
      end: z.string().optional(),
      pending: z.boolean(),
    })),
  }).optional(),
});

export const pendingApprovalsOutputSchema = {
  approvals: z.array(pendingApprovalSchema),
  total: z.number(),
  truncated: z.boolean(),
  nextAction: nextActionSchema.optional(),
};

export const leaveDecisionOutputSchema = {
  leaveId: z.string(),
  decision: z.enum(['approved', 'rejected']),
  status: z.string(),
  statusCode: z.number().optional(),
  reason: z.string().optional(),
  closedPayrollPeriods: z.array(z.string()),
  message: z.string(),
};

// -------------------------------------------------------------- employees

export const employeeSummarySchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string().optional(),
  personnelId: z.string().optional(),
  department: z.string().optional(),
  position: z.string().optional(),
  branch: z.string().optional(),
});

export const employeeSearchOutputSchema = {
  query: z.string(),
  source: z.enum(['directory', 'authorized_employees']),
  employees: z.array(employeeSummarySchema),
  total: z.number(),
  nextAction: nextActionSchema.optional(),
};

export const employeeProfileOutputSchema = {
  employee: z.object({
    id: z.string(),
    fullName: z.string(),
    email: z.string().optional(),
    phone: z.string().optional(),
    branch: z.string().optional(),
    department: z.string().optional(),
    position: z.string().optional(),
    manager: z.object({ id: z.string().optional(), fullName: z.string() }).nullable(),
    workLocation: z.string().optional(),
    workplace: z.string().optional(),
  }),
};

// ------------------------------------------------------------ performance

export const performancePeriodSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  targetEntryStartDate: z.string().optional(),
  targetEntryEndDate: z.string().optional(),
  targetEntryOpen: z.boolean(),
  targetEntryLocked: z.boolean(),
  goalEntryBy: z.string().optional(),
  successCriteriaEntryBy: z.string().optional(),
  minimumGoalCount: z.number().optional(),
  employeeCanSelectOther: z.boolean(),
  evaluationScale: z.array(z.object({
    label: z.string(),
    value: z.number().optional(),
    minPercentage: z.number().optional(),
    maxPercentage: z.number().optional(),
  })),
});

export const performancePeriodsOutputSchema = {
  periods: z.array(performancePeriodSchema),
};

export const goalSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  userFullName: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  type: z.string().optional(),
  period: z.string().optional(),
  status: z.string(),
  weight: z.number().optional(),
  scaleCriterion: z.string().optional(),
  currency: z.string().optional(),
  otherText: z.string().optional(),
  targetValue: z.number().optional(),
  actualValue: z.number().optional(),
  actualText: z.string().optional(),
  managerActualValue: z.number().optional(),
  managerActualText: z.string().optional(),
  achievementPercentage: z.number().optional(),
  score: z.number().optional(),
  weightedScore: z.number().optional(),
  finalScore: z.number().optional(),
  finalScoreText: z.string().optional(),
  canApproveGoal: z.boolean(),
  canReviseGoal: z.boolean(),
  canEnterActualValue: z.boolean(),
  canApproveEvaluation: z.boolean(),
});

export const goalListOutputSchema = {
  period: z.string(),
  canAddGoal: z.boolean(),
  goals: z.array(goalSchema),
  total: z.number(),
  nextAction: nextActionSchema.optional(),
};

const goalProgressStatusSchema = z.enum(['ON_TRACK', 'AT_RISK', 'LATE']);

/** TMS-5065: `add_goal_progress` (preview or saved check-in, and the goal's latest history). */
export const goalProgressOutputSchema = {
  saved: z.boolean(),
  goalId: z.string(),
  goalName: z.string().optional(),
  period: z.string().optional(),
  target: z.number().optional(),
  progress: z.object({
    value: z.number().optional(),
    percent: z.number().optional(),
    status: goalProgressStatusSchema,
    comment: z.string().optional(),
  }),
  history: z.array(z.object({
    value: z.number().optional(),
    percent: z.number().optional(),
    status: z.string().optional(),
    comment: z.string().optional(),
    createdAt: z.string().optional(),
    createdBy: z.string().optional(),
  })).optional(),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

export const goalOutputSchema = {
  goal: goalSchema,
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

export const goalsSentOutputSchema = {
  goals: z.array(goalSchema),
  message: z.string(),
};

export const evaluationApprovalOutputSchema = {
  period: z.string(),
  userId: z.string(),
  newStatus: z.string().optional(),
  finalScore: z.number().optional(),
  finalScoreText: z.string().optional(),
  goals: z.array(goalSchema),
  message: z.string(),
};

// ----------------------------------------------------------------- badges

export const peerQuotaSchema = z.object({
  monthlyQuota: z.number(),
  used: z.number(),
  remaining: z.number(),
  resetsOn: z.string().optional(),
});

export const badgeOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  category: z.string().optional(),
  tier: z.string().optional(),
  points: z.number().optional(),
  givers: z.array(z.string()),
  requiresApproval: z.boolean(),
  requireMessage: z.boolean(),
  defaultVisibility: z.string().optional(),
  maxPerRecipient: z.number().optional(),
  cooldownDays: z.number().optional(),
});

export const badgeListOutputSchema = {
  role: z.string(),
  canAward: z.boolean(),
  badges: z.array(badgeOptionSchema),
  total: z.number(),
  peerQuota: peerQuotaSchema.optional(),
  nextAction: nextActionSchema.optional(),
};

const badgeRecipientSchema = z.object({
  userId: z.string(),
  fullName: z.string().optional(),
  awardId: z.string().optional(),
  code: z.string().optional(),
  reason: z.string().optional(),
  availableOn: z.string().optional(),
});

export const badgeGivenOutputSchema = {
  badge: z.object({ id: z.string(), name: z.string().optional() }),
  status: z.string(),
  pendingApproval: z.boolean(),
  source: z.string(),
  awarded: z.array(badgeRecipientSchema),
  failed: z.array(badgeRecipientSchema),
  peerQuota: peerQuotaSchema.optional(),
  message: z.string(),
};

export const myBadgesOutputSchema = {
  totalAwards: z.number(),
  distinctBadges: z.number(),
  totalPoints: z.number().optional(),
  awards: z.array(z.object({
    id: z.string(),
    badge: z.object({
      id: z.string(),
      name: z.string(),
      category: z.string().optional(),
      tier: z.string().optional(),
    }),
    givenBy: z.object({ id: z.string(), fullName: z.string() }).nullable(),
    source: z.string().optional(),
    message: z.string().optional(),
    visibility: z.string().optional(),
    points: z.number().optional(),
    awardedAt: z.string().optional(),
  })),
  total: z.number(),
};

// ------------------------------------------------------------- simulation

export const simulationAssignmentSchema = z.object({
  assignmentUserId: z.string(),
  assignmentId: z.string().optional(),
  contentType: z.string().optional(),
  scenarioId: z.string().optional(),
  trackId: z.string().optional(),
  trackItemId: z.string().optional(),
  title: z.string(),
  dueDate: z.string().optional(),
  status: z.string(),
  overdue: z.boolean(),
  bestScore: z.number().optional(),
  attempts: z.number(),
  maxAttempts: z.number().optional(),
  attemptsLeft: z.number().optional(),
  passScore: z.number().optional(),
  examMode: z.boolean(),
  allowedModes: z.string().optional(),
  difficulty: z.string().optional(),
  note: z.string().optional(),
});

export const simulationAssignmentsOutputSchema = {
  assignments: z.array(simulationAssignmentSchema),
  total: z.number(),
  includeClosed: z.boolean(),
  practiceUrl: z.string(),
};

export const simulationAttemptSchema = z.object({
  id: z.string(),
  scenarioId: z.string().optional(),
  scenarioTitle: z.string().optional(),
  userId: z.string().optional(),
  userName: z.string().optional(),
  mode: z.string().optional(),
  difficulty: z.string().optional(),
  kind: z.string().optional(),
  status: z.string(),
  totalScore: z.number().optional(),
  passed: z.boolean().optional(),
  startedAt: z.string().optional(),
  durationSec: z.number().optional(),
  reviewState: z.string().optional(),
  overridden: z.boolean(),
});

export const simulationAttemptResultSchema = z.object({
  attemptId: z.string(),
  scenarioTitle: z.string().optional(),
  userName: z.string().optional(),
  mode: z.string().optional(),
  difficulty: z.string().optional(),
  startedAt: z.string().optional(),
  durationSec: z.number().optional(),
  totalScore: z.number().optional(),
  passScore: z.number().optional(),
  passed: z.boolean().optional(),
  outcome: z.string().optional(),
  criticalFailed: z.boolean(),
  criteria: z.array(z.object({
    key: z.string(),
    name: z.string(),
    skillTag: z.string().optional(),
    weight: z.number().optional(),
    level: z.number().optional(),
    score: z.number().optional(),
    rationale: z.string().optional(),
    evidence: z.array(z.object({ turn: z.number().optional(), quote: z.string() })),
    overridden: z.boolean(),
  })),
  strengths: z.array(z.string()),
  priorities: z.array(z.string()),
  betterReplies: z.array(z.object({ turn: z.number().optional(), text: z.string() })),
  nextPracticeSkill: z.string().optional(),
});

export const simulationResultsOutputSchema = {
  scope: z.enum(['mine', 'team', 'attempt']),
  attempts: z.array(simulationAttemptSchema).optional(),
  total: z.number().optional(),
  page: z.number().optional(),
  size: z.number().optional(),
  result: simulationAttemptResultSchema.optional(),
  nextAction: nextActionSchema.optional(),
};

export const simulationCatalogOutputSchema = {
  simulations: z.array(z.object({
    scenarioId: z.string(),
    title: z.string(),
    description: z.string().optional(),
    sector: z.string().optional(),
    language: z.string().optional(),
    direction: z.string().optional(),
    modes: z.array(z.string()),
    difficulties: z.array(z.string()),
    estMinutes: z.number().optional(),
    persona: z.object({
      name: z.string().optional(),
      age: z.number().optional(),
      occupation: z.string().optional(),
      city: z.string().optional(),
    }).optional(),
    myBestScore: z.number().optional(),
    myAttempts: z.number(),
    assignment: z.object({
      assignmentUserId: z.string().optional(),
      assignmentId: z.string().optional(),
      dueDate: z.string().optional(),
      status: z.string().optional(),
      overdue: z.boolean().optional(),
      passScore: z.number().optional(),
      examMode: z.boolean().optional(),
    }).nullable(),
    shelves: z.array(z.string()),
  })),
  total: z.number(),
  shelves: z.array(z.object({ key: z.string(), count: z.number() })),
  practiceUrl: z.string(),
};

// ---------------------------------------------------------- cost forecast

const costForecastStatusSchema = z.enum(['NOT_CALCULATED', 'CALCULATING', 'CURRENT', 'OUTDATED']);

export const costForecastStudySchema = z.object({
  id: z.string(),
  name: z.string(),
  startPeriod: z.string().optional(),
  endPeriod: z.string().optional(),
  monthCount: z.number().optional(),
  approvalStatus: z.string().optional(),
  headcount: z.boolean(),
});

export const costForecastRunSchema = z.object({
  id: z.string(),
  status: z.string(),
  startedAt: z.string().optional(),
  finishedAt: z.string().optional(),
  current: z.boolean(),
  failedEmployees: z.number(),
});

export const costForecastScopeSchema = z.object({
  limited: z.boolean(),
  employees: z.number(),
});

const costForecastAmountsShape = {
  employees: z.number(),
  gross: z.number(),
  net: z.number(),
  totalCost: z.number(),
  expenses: z.number().optional(),
  totalCostWithExpenses: z.number().optional(),
};

export const costForecastListOutputSchema = {
  studies: z.array(z.object({
    id: z.string(),
    name: z.string(),
    startPeriod: z.string().optional(),
    endPeriod: z.string().optional(),
    monthCount: z.number().optional(),
    status: costForecastStatusSchema,
    approvalStatus: z.string().optional(),
    activeBudget: z.boolean(),
    owned: z.boolean(),
    lastCalculatedAt: z.string().optional(),
    runStatus: z.string().optional(),
    employees: z.number().optional(),
    limited: z.boolean(),
    amountsHidden: z.boolean(),
    totalCost: z.number().optional(),
    totalCostWithExpenses: z.number().optional(),
    reportUrl: z.string(),
  })),
  total: z.number(),
  returned: z.number(),
  currency: z.literal('TRY'),
  appUrl: z.string(),
  nextAction: nextActionSchema.optional(),
};

const costForecastResultHeadShape = {
  study: costForecastStudySchema,
  status: costForecastStatusSchema,
  calculated: z.boolean(),
  run: costForecastRunSchema.optional(),
  scope: costForecastScopeSchema.optional(),
  amountsHidden: z.boolean(),
  hasExpenses: z.boolean(),
  currency: z.literal('TRY'),
  reportUrl: z.string(),
};

export const costForecastSummaryOutputSchema = {
  ...costForecastResultHeadShape,
  kpis: z.object({
    ...costForecastAmountsShape,
    payrolls: z.number().optional(),
    grossSalary: z.number().optional(),
    grossBenefits: z.number().optional(),
  }).optional(),
  months: z.array(z.object({ period: z.string(), ...costForecastAmountsShape })),
  rolling: z.object({
    actualsThrough: z.string().optional(),
    yearEnd: z.number().optional(),
    approvedName: z.string().optional(),
    approvedTotal: z.number().optional(),
    difference: z.number().optional(),
    differencePct: z.number().optional(),
  }).optional(),
  nextAction: nextActionSchema.optional(),
};

export const costForecastBreakdownOutputSchema = {
  ...costForecastResultHeadShape,
  by: z.enum(['branch', 'department', 'position']),
  groups: z.array(z.object({
    name: z.string(),
    unassigned: z.boolean(),
    ...costForecastAmountsShape,
    share: z.number(),
  })),
  groupCount: z.number(),
  truncated: z.boolean(),
  totals: z.object(costForecastAmountsShape).optional(),
};

// ----------------------------------------------------------- provisioning

const provisioningKindSchema = z.enum(['ONBOARDING', 'OFFBOARDING']);

export const provisioningFlowSchema = z.object({
  id: z.string(),
  kind: provisioningKindSchema,
  name: z.string(),
  pending: z.boolean(),
  position: z.string().optional(),
  department: z.string().optional(),
  date: z.string().optional(),
  daysLeft: z.number().optional(),
  done: z.number(),
  total: z.number(),
  late: z.number(),
  urgent: z.number(),
  critical: z.number(),
  returnsOpen: z.number(),
  status: z.string(),
  readiness: z.string().optional(),
  missing: z.array(z.string()),
  flowUrl: z.string(),
});

export const provisioningFlowsOutputSchema = {
  flows: z.array(provisioningFlowSchema),
  total: z.number(),
  returned: z.number(),
  page: z.number(),
  status: z.string(),
  counts: z.record(z.string(), z.number()),
  thisWeek: z.object({
    starting: z.number(),
    leaving: z.number(),
    withLateTasks: z.number(),
    unreturnedAfterLastDay: z.number(),
  }),
  teamOnly: z.boolean(),
  enabled: z.boolean(),
  appUrl: z.string(),
  nextAction: nextActionSchema.optional(),
};

const provisioningPersonSchema = z.object({
  type: z.string(),
  name: z.string(),
});

export const provisioningFlowTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  source: z.string(),
  category: z.string().optional(),
  status: z.string(),
  dueDate: z.string().optional(),
  late: z.boolean(),
  lateDays: z.number(),
  urgent: z.boolean(),
  critical: z.boolean(),
  escalated: z.boolean(),
  noAssignee: z.boolean(),
  people: z.array(provisioningPersonSchema),
  mine: z.boolean(),
  completedAt: z.string().optional(),
  completedBy: z.string().optional(),
});

export const provisioningFlowOutputSchema = {
  flow: provisioningFlowSchema.omit({ missing: true }).extend({
    managerName: z.string().optional(),
    immediate: z.boolean(),
  }),
  tasks: z.array(provisioningFlowTaskSchema),
  nextAction: nextActionSchema.optional(),
};

export const provisioningMyTaskSchema = z.object({
  id: z.string(),
  flowId: z.string().optional(),
  kind: provisioningKindSchema,
  title: z.string(),
  employeeName: z.string(),
  position: z.string().optional(),
  date: z.string().optional(),
  status: z.string(),
  dueDate: z.string().optional(),
  opensAt: z.string().optional(),
  group: z.string().optional(),
  late: z.boolean(),
  urgent: z.boolean(),
  critical: z.boolean(),
  needsValues: z.boolean(),
  formMissing: z.boolean(),
  claimedBy: z.string().optional(),
  completedAt: z.string().optional(),
});

export const provisioningMyTasksOutputSchema = {
  tasks: z.array(provisioningMyTaskSchema),
  upcoming: z.array(provisioningMyTaskSchema),
  done: z.array(provisioningMyTaskSchema),
  late: z.number(),
  enabled: z.boolean(),
  appUrl: z.string(),
  nextAction: nextActionSchema.optional(),
};

export const provisioningCompleteOutputSchema = {
  taskId: z.string(),
  title: z.string().optional(),
  status: z.string(),
  message: z.string(),
};

export const provisioningCommentOutputSchema = {
  taskId: z.string(),
  commented: z.boolean(),
  message: z.string(),
};

export const provisioningPreviewOutputSchema = {
  startDate: z.string().optional(),
  daysToStart: z.number().optional(),
  enabled: z.boolean(),
  setupDone: z.boolean(),
  wouldStart: z.boolean(),
  refusal: z.string().optional(),
  tasks: z.array(z.object({
    itemId: z.string().optional(),
    name: z.string(),
    category: z.string().optional(),
    quantity: z.number().optional(),
    status: z.string(),
    opensAt: z.string().optional(),
    dueDate: z.string().optional(),
    urgent: z.boolean(),
    waitsFor: z.string().optional(),
    people: z.array(provisioningPersonSchema),
    noAssignee: z.boolean(),
  })),
  excluded: z.array(z.object({
    name: z.string(),
    category: z.string().optional(),
    reason: z.string(),
  })),
  urgentCount: z.number(),
  noAssigneeCount: z.number(),
};

// ---------------------------------------------------------- communication

export const announcementsOutputSchema = {
  announcements: z.array(z.object({
    id: z.string(),
    type: z.string().optional(),
    text: z.string(),
    date: z.string().optional(),
    sharedBy: z.string().optional(),
    coverPhotoUrl: z.string().optional(),
  })),
  total: z.number(),
};

// ---------------------------------------------------------------- payroll

export const payslipSchema = z.object({
  id: z.string(),
  term: z.string().optional(),
  status: z.string().optional(),
  sentToEmployeeAt: z.string().optional(),
  createdAt: z.string().optional(),
  canAnswer: z.boolean(),
  userAnswer: z.string().optional(),
  managerAnswer: z.string().optional(),
});

export const payslipListOutputSchema = {
  payslips: z.array(payslipSchema),
  total: z.number(),
  nextAction: nextActionSchema.optional(),
};

export const payslipExplanationOutputSchema = {
  payslipId: z.string(),
  period: z.string(),
  previousPeriod: z.string().optional(),
  netPay: z.number(),
  previousNetPay: z.number().optional(),
  netChange: z.number().optional(),
  summary: z.string().optional(),
  reasons: z.array(z.object({
    category: z.string(),
    label: z.string(),
    amount: z.number(),
  })),
  changedLines: z.array(z.object({
    key: z.string(),
    label: z.string(),
    kind: z.string(),
    amount: z.number(),
    previous: z.number().optional(),
    change: z.number().optional(),
    status: z.string(),
    reason: z.string().optional(),
    reasonText: z.string().optional(),
  })),
  lines: z.array(z.object({
    key: z.string(),
    label: z.string(),
    kind: z.string(),
    amount: z.number(),
    explanation: z.string().optional(),
  })),
  yearToDate: z.object({
    year: z.number(),
    months: z.array(z.string()),
    gross: z.number(),
    net: z.number(),
    incomeTax: z.number(),
    stampTax: z.number(),
    socialSecurity: z.number(),
  }).optional(),
  taxBracket: z.object({
    band: z.number(),
    rate: z.number().optional(),
    state: z.string(),
    crossesNextMonth: z.boolean(),
    nextPeriod: z.string().optional(),
    remaining: z.number().optional(),
    text: z.string().optional(),
  }).optional(),
};

export const payslipPdfOutputSchema = {
  payslipId: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  resourceUri: z.string(),
};

// ---------------------------------------------------------------- API catalog

const sideEffectSchema = z.enum(['read', 'write', 'delete', 'read_with_writes']);
const smsModeSchema = z.enum(['always', 'conditional', 'never']);
const httpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

export const apiEndpointSummarySchema = z.object({
  id: z.string(),
  method: httpMethodSchema,
  path: z.string(),
  module: z.string().optional(),
  moduleTitle: z.string().optional(),
  summary: z.string().optional(),
  sideEffect: sideEffectSchema,
  smsCodeRequired: smsModeSchema,
  fileResponse: z.boolean(),
  multipart: z.boolean(),
  access: z.string().optional(),
  conditional: z.boolean().optional(),
});

const apiSmsSchema = z.object({
  mode: smsModeSchema,
  when: z.string().optional(),
  preVerify: z.boolean(),
  credits: z.string().optional(),
});

export const apiEndpointListOutputSchema = {
  query: z.string().optional(),
  module: z.string().optional(),
  method: httpMethodSchema.optional(),
  sideEffect: sideEffectSchema.optional(),
  page: z.number(),
  size: z.number(),
  total: z.number(),
  totalPages: z.number(),
  endpoints: z.array(apiEndpointSummarySchema),
  nextAction: nextActionSchema.optional(),
};

export const apiModulesOutputSchema = {
  modules: z.array(z.object({
    code: z.string(),
    title: z.string(),
    description: z.string().optional(),
    endpointCount: z.number(),
    allowedCount: z.number(),
  })),
  nextAction: nextActionSchema.optional(),
};

export const apiEndpointDescriptionOutputSchema = {
  endpoint: apiEndpointSummarySchema.extend({
    accessReason: z.string().optional(),
    permission: z.string().optional(),
    moduleDescription: z.string().optional(),
    responseKind: z.string().optional(),
    doc: z.string().optional(),
    webScreens: z.array(z.string()),
  }),
  sms: apiSmsSchema.nullable(),
  parameters: z.array(z.object({
    name: z.string(),
    in: z.string(),
    required: z.boolean(),
    schema: z.record(z.string(), z.unknown()),
  })),
  requestBody: z.object({
    required: z.boolean(),
    validated: z.boolean().optional(),
    contentType: z.string(),
    schema: z.record(z.string(), z.unknown()),
  }).nullable(),
  notes: z.array(z.string()),
  related: z.array(z.string()),
  example: z.object({
    tool: z.enum(['call_api_read', 'call_api_write']),
    arguments: z.record(z.string(), z.unknown()),
  }),
  nextAction: nextActionSchema,
};

const apiTruncationSchema = z.object({
  originalChars: z.number(),
  arrayPath: z.string().optional(),
  originalItems: z.number().optional(),
  returnedItems: z.number().optional(),
  hint: z.string(),
});

const apiFileSchema = z.object({
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  resourceUri: z.string(),
});

const apiResponseFields = {
  responseType: z.enum(['json', 'file']),
  status: z.number(),
  messageCode: z.string().optional(),
  message: z.string().optional(),
  result: z.unknown().optional(),
  truncated: z.boolean(),
  truncation: apiTruncationSchema.optional(),
  resultPreview: z.string().optional(),
  file: apiFileSchema.optional(),
};

const apiRequestSchema = z.object({
  method: httpMethodSchema,
  path: z.string(),
});

export const apiReadOutputSchema = {
  endpoint: apiEndpointSummarySchema,
  request: apiRequestSchema,
  ...apiResponseFields,
  warnings: z.array(z.string()),
};

export const apiWriteOutputSchema = {
  mode: z.enum(['preview', 'executed']),
  endpoint: apiEndpointSummarySchema,
  request: apiRequestSchema,
  summary: z.string(),
  validation: z.object({
    checked: z.boolean(),
    valid: z.boolean(),
    errors: z.array(z.string()),
  }),
  sms: apiSmsSchema.nullable(),
  smsVerified: z.boolean().optional(),
  body: z.unknown().optional(),
  files: z.array(z.object({
    field: z.string(),
    filename: z.string(),
    contentType: z.string(),
    sizeBytes: z.number(),
  })),
  warnings: z.array(z.string()),
  ...Object.fromEntries(Object.entries(apiResponseFields).map(([key, schema]) => [key, schema.optional()])) as {
    [K in keyof typeof apiResponseFields]: z.ZodOptional<typeof apiResponseFields[K]>
  },
  nextAction: nextActionSchema.optional(),
};

// ------------------------------------------------- TMS-5154: PDKS (attendance)

const scanTypeSchema = z.enum(['CHECK_IN', 'CHECK_OUT']);

export const myAttendanceOutputSchema = {
  moduleActive: z.boolean(),
  serverTime: z.string().optional(),
  timezone: z.string().optional(),
  shift: z.object({ planned: z.boolean(), start: z.string().optional(), end: z.string().optional() }),
  today: z.object({
    checkedInAt: z.string().optional(),
    checkedOutAt: z.string().optional(),
    onBreak: z.boolean(),
    breakStartedAt: z.string().optional(),
    late: z.boolean(),
    nextScan: z.string().optional(),
  }),
  excusesToSend: z.array(z.object({
    anomalyId: z.string(),
    type: z.string(),
    date: z.string().optional(),
    minutes: z.number().optional(),
  })),
  nextAction: nextActionSchema.optional(),
};

export const teamAttendanceOutputSchema = {
  counts: z.object({
    cameToday: z.number(),
    atWork: z.number(),
    late: z.number(),
    noShow: z.number(),
    notStarted: z.number(),
    earlyLeave: z.number(),
    onBreak: z.number(),
    openDiscrepancies: z.number(),
    pendingExcuses: z.number(),
  }),
  locationCount: z.number(),
  list: z.string(),
  people: z.array(z.object({
    userId: z.string().optional(),
    name: z.string(),
    at: z.string().optional(),
    minutes: z.number().optional(),
    location: z.string().optional(),
    plannedWindow: z.string().optional(),
    detail: z.string().optional(),
  })),
  total: z.number(),
  truncated: z.boolean(),
};

const scanCorrectionSchema = z.object({
  id: z.string(),
  employee: z.object({ id: z.string().optional(), fullName: z.string() }).optional(),
  day: z.string().optional(),
  type: z.string(),
  requestedAt: z.string().optional(),
  reason: z.string().optional(),
  note: z.string().optional(),
  status: z.string(),
  canDecide: z.boolean().optional(),
  decisionNote: z.string().optional(),
  decidedAt: z.string().optional(),
});

export const myMissedScansOutputSchema = {
  missing: z.array(z.object({
    day: z.string(),
    type: z.string(),
    suggestedAt: z.string().optional(),
    otherMovementAt: z.string().optional(),
  })),
  requests: z.array(scanCorrectionSchema),
  limits: z.object({
    maxDaysBack: z.number().optional(),
    monthlyLimit: z.number().optional(),
    usedThisMonth: z.number().optional(),
  }),
  reasons: z.array(z.string()),
  nextAction: nextActionSchema.optional(),
};

export const missedScanRequestOutputSchema = {
  submitted: z.boolean(),
  request: z.object({
    day: z.string(),
    type: scanTypeSchema,
    time: z.string(),
    reason: z.string(),
    note: z.string().optional(),
  }),
  correction: scanCorrectionSchema.optional(),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

export const missedScanListOutputSchema = {
  status: z.enum(['PENDING', 'ALL']),
  requests: z.array(scanCorrectionSchema),
  total: z.number(),
  truncated: z.boolean(),
  nextAction: nextActionSchema.optional(),
};

export const missedScanDecisionOutputSchema = {
  decided: z.boolean(),
  requestId: z.string(),
  decision: z.enum(['approved', 'rejected']),
  request: scanCorrectionSchema.optional(),
  note: z.string().optional(),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

// ---------------------------------------------- TMS-5154: timesheet approval

const timesheetTotalsSchema = z.object({
  workedDays: z.number().optional(),
  missingDays: z.number().optional(),
  leaveDays: z.number().optional(),
  unpaidLeaveDays: z.number().optional(),
  sickLeaveDays: z.number().optional(),
  restDays: z.number().optional(),
  holidayDays: z.number().optional(),
  workedHours: z.number().optional(),
  plannedHours: z.number().optional(),
  overtimeHours: z.number().optional(),
  waitingOvertimeHours: z.number().optional(),
});

const timesheetMonthSchema = z.object({
  id: z.string(),
  period: z.string(),
  status: z.string(),
  reapproval: z.boolean(),
  version: z.number().optional(),
  sentAt: z.string().optional(),
  respondedAt: z.string().optional(),
  openDisputes: z.number(),
  disputedDays: z.array(z.string()),
  totals: timesheetTotalsSchema,
});

export const myTimesheetsOutputSchema = {
  months: z.array(timesheetMonthSchema),
  total: z.number(),
  nextAction: nextActionSchema.optional(),
};

export const timesheetApprovalOutputSchema = {
  approved: z.boolean(),
  timesheetId: z.string(),
  month: timesheetMonthSchema.optional(),
  status: z.string(),
  smsSent: z.boolean(),
  newTimesheetId: z.string().optional(),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

export const timesheetDisputeOutputSchema = {
  disputed: z.boolean(),
  timesheetId: z.string(),
  month: timesheetMonthSchema.optional(),
  days: z.array(z.object({ day: z.string(), note: z.string() })),
  note: z.string().optional(),
  status: z.string(),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

export const timesheetRoundsOutputSchema = {
  period: z.string(),
  counts: z.object({ total: z.number(), approved: z.number(), pending: z.number(), disputed: z.number() }),
  notSent: z.number(),
  monthOver: z.boolean(),
  canSend: z.boolean(),
  employees: z.array(z.object({
    timesheetId: z.string(),
    userId: z.string().optional(),
    name: z.string(),
    personnelId: z.string().optional(),
    branchName: z.string().optional(),
    departmentName: z.string().optional(),
    status: z.string(),
    reapproval: z.boolean(),
    sentAt: z.string().optional(),
    respondedAt: z.string().optional(),
    openDisputes: z.number(),
    disputedDays: z.array(z.string()),
    missingDays: z.number().optional(),
  })),
  total: z.number(),
  truncated: z.boolean(),
};

// ----------------------------------------------------------- TMS-5154: shift

export const myShiftsOutputSchema = {
  from: z.string(),
  to: z.string(),
  shifts: z.array(z.object({
    id: z.string(),
    date: z.string(),
    dayName: z.string().optional(),
    working: z.boolean(),
    start: z.string().optional(),
    end: z.string().optional(),
    overnight: z.boolean(),
    workingType: z.string().optional(),
    branchName: z.string().optional(),
    note: z.string().optional(),
    breaks: z.array(z.object({ start: z.string().optional(), end: z.string().optional() })),
  })),
  total: z.number(),
};

// --------------------------------------------------------- TMS-5154: expense

export const expenseStatusSchema = z.enum(['draft', 'in_approval', 'waiting_payment', 'paid', 'rejected', 'in_revision', 'other']);

export const expenseTypesOutputSchema = {
  expenseTypes: z.array(z.object({
    id: z.string(),
    name: z.string(),
    currency: z.string().optional(),
    maxAmount: z.number().optional(),
    description: z.string().optional(),
    allowLimitOverrun: z.boolean().optional(),
    receiptRequired: z.boolean().optional(),
  })),
};

const moneySchema = z.object({ currency: z.string(), amount: z.number(), payable: z.number().optional() });

export const expenseGroupsOutputSchema = {
  scope: z.enum(['mine', 'approval']),
  groups: z.array(z.object({
    id: z.string(),
    title: z.string(),
    status: expenseStatusSchema,
    statusCode: z.string(),
    owner: z.string().optional(),
    receiptCount: z.number(),
    totals: z.array(moneySchema),
    createdAt: z.string().optional(),
    submittedAt: z.string().optional(),
    step: z.string().optional(),
    revisionNo: z.number().optional(),
    limitOverrun: z.boolean(),
    answer: z.string().optional(),
  })),
  total: z.number(),
};

export const expenseCreatedOutputSchema = {
  submitted: z.boolean(),
  smsSent: z.boolean(),
  groupId: z.string().optional(),
  title: z.string(),
  receipts: z.array(z.object({
    expenseTypeId: z.string(),
    expenseTypeName: z.string().optional(),
    amount: z.number(),
    currency: z.string(),
    date: z.string(),
    description: z.string(),
    taxRate: z.number(),
    paidBy: z.enum(['employee', 'company_card']),
    file: z.string().optional(),
  })),
  totals: z.array(moneySchema),
  problems: z.array(z.string()),
  limitWarnings: z.number().optional(),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};

// ------------------------------------------------------------- TMS-5154: ATS

export const jobPostingsOutputSchema = {
  postings: z.array(z.object({
    id: z.string(),
    position: z.string(),
    status: z.string(),
    applicants: z.number(),
    location: z.string().optional(),
    workModel: z.string().optional(),
    workingType: z.string().optional(),
    departments: z.array(z.string()),
    publishedOn: z.string().optional(),
    daysOpen: z.number().optional(),
  })),
  allCandidates: z.number().optional(),
  total: z.number(),
  nextAction: nextActionSchema.optional(),
};

export const jobCandidatesOutputSchema = {
  jobPostingId: z.string(),
  candidates: z.array(z.object({
    id: z.string(),
    fullName: z.string(),
    status: z.string().optional(),
    subStatus: z.string().optional(),
    cvScore: z.number().optional(),
    criteriaFit: z.number().optional(),
    location: z.string().optional(),
    experience: z.string().optional(),
    favorite: z.boolean(),
    appliedAt: z.string().optional(),
  })),
  stageCounts: z.record(z.string(), z.number()),
  total: z.number(),
  truncated: z.boolean(),
};

// ------------------------------------------------------ TMS-5154: onboarding

export const onboardingCandidatesOutputSchema = {
  candidates: z.array(z.object({
    id: z.string(),
    fullName: z.string(),
    branchName: z.string().optional(),
    status: z.string(),
    stage: z.string(),
    waitingOn: z.enum(['candidate', 'hr', 'approver', 'system', 'nobody']),
    startDate: z.string().optional(),
    emailConfirmed: z.boolean(),
    phoneConfirmed: z.boolean(),
    approvalStep: z.number().optional(),
    rejectReason: z.string().optional(),
    transferFailed: z.boolean(),
  })),
  total: z.number(),
  truncated: z.boolean(),
};

// ------------------------------------------------------- TMS-5601: calendar

const calendarScopeSchema = z.enum(['me', 'team', 'all']);

export const calendarLayersOutputSchema = {
  layers: z.array(z.object({
    code: z.string(),
    name: z.string(),
    scopes: z.array(calendarScopeSchema),
    defaultOn: z.boolean(),
  })),
  scopes: z.array(calendarScopeSchema),
  canCreate: z.object({
    reminder: z.boolean(),
    event: z.boolean(),
    eventDepartment: z.boolean(),
    eventCompany: z.boolean(),
  }),
  zone: z.string(),
};

const calendarEntrySchema = z.object({
  id: z.string(),
  layer: z.string(),
  title: z.string(),
  allDay: z.boolean(),
  startDate: z.string(),
  endDate: z.string(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  days: z.number(),
  continued: z.boolean(),
  person: z.object({ id: z.string(), name: z.string() }).optional(),
  status: z.string(),
  masked: z.boolean(),
  location: z.string().optional(),
  description: z.string().optional(),
  details: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const calendarEventsOutputSchema = {
  start: z.string(),
  end: z.string(),
  scope: calendarScopeSchema,
  requestedScope: calendarScopeSchema,
  layers: z.array(z.string()),
  unknownLayers: z.array(z.string()),
  person: z.string().optional(),
  matchedPeople: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  days: z.array(z.object({
    date: z.string(),
    entries: z.array(calendarEntrySchema),
  })),
  total: z.number(),
  shown: z.number(),
  truncated: z.boolean(),
  failedLayers: z.array(z.string()),
  message: z.string().optional(),
};

export const reminderOutputSchema = {
  submitted: z.boolean(),
  reminder: z.object({
    id: z.string().optional(),
    itemId: z.string().optional(),
    title: z.string(),
    date: z.string(),
    time: z.string().optional(),
    allDay: z.boolean(),
    reminderMinutes: z.number(),
    remindAt: z.string(),
  }),
  warnings: z.array(z.string()),
  message: z.string(),
  nextAction: nextActionSchema.optional(),
};
