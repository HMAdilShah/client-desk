export type ActivityJSON = {
  id: string;
  kind: string;
  body: string;
  createdAt: string;
  by: string | null;
};

export type LeadJSON = {
  id: string;
  dateAdded: string;
  dateAddedOn: string;
  platform: string;
  platformKey: string;
  postUrl: string | null;
  clientName: string;
  company: string;
  location: string;
  need: string;
  category: string;
  categoryKey: string;
  priority: "High" | "Med" | "Low" | string;
  priorityKey: string;
  budget: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedin: string;
  website: string;
  otherSocials: string;
  message: string;
  status: string;
  statusKey: string;
  assignee: { id: string; name: string } | null;
  contactedOn: string | null;
  lastActivityAt: string | null;
  nextFollowUp: string | null;
  notes: string;
  hasDirectContact: boolean;
  createdAt: string;
  updatedAt: string;
  activities: ActivityJSON[];
};

export type PersonJSON = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER" | "CLIENT";
  duty: "ALL" | "OUTREACH" | "DELIVERY";
  receivesNewLeads: boolean;
  monthlySalary: number;
  createdAt: string;
};

export type FollowUpJSON = {
  id: string;
  clientName: string;
  company: string;
  location: string;
  priority: string;
  status: string;
  nextFollowUp: string;
  hasDirectContact: boolean;
  assignee: string | null;
};

export type TodoCategoryKey = "TRADING" | "OUTREACH" | "TEAM" | "AGENCY" | "GENERAL";
export type TodoPriorityKey = "HIGH" | "MEDIUM" | "LOW";
export type TodoStatusKey = "PENDING" | "IN_PROGRESS" | "DONE";

export type FounderTodoJSON = {
  id: string;
  title: string;
  detail: string;
  category: TodoCategoryKey;
  categoryLabel: string;
  priority: TodoPriorityKey;
  priorityLabel: string;
  status: TodoStatusKey;
  statusLabel: string;
  dueDate: string | null;
  dueTime: string;
  activityLabel: string;
  linkedUser: { id: string; name: string } | null;
  routineKey: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  carriedOver: boolean;
  carriedFrom: string | null;
};

export type DemoOutreachJSON = {
  id: string;
  businessName: string;
  businessArea: string;
  category: string;
  demoUrl: string;
  contactPhone: string;
  contactEmail: string;
  outreachSubject: string;
  outreachMessage: string;
  followUpMessage: string;
  followUpCount: number;
  nextFollowUp: string | null;
  followUpClosed: boolean;
  contactStatus: "" | "FOUND" | "NOT_FOUND";
  contactNotFound: boolean;
  demoApproval: "NONE" | "NEEDS_APPROVAL" | "APPROVED" | "SKIPPED";
  bestTimeLabel: string;
  bestTimeStart: string;
  bestTimeEnd: string;
  status: TodoStatusKey;
  statusLabel: string;
  completedAt: string | null;
  todoId: string | null;
  whatsappHref: string | null;
  emailHref: string | null;
  phoneHref: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DailyTaskTemplateJSON = {
  id: string;
  key: string;
  title: string;
  detail: string;
  category: TodoCategoryKey;
  categoryLabel: string;
  priority: TodoPriorityKey;
  priorityLabel: string;
  dueTime: string;
  active: boolean;
  sortOrder: number;
};

export type LinkedInIdeaJSON = {
  title: string;
  prompt: string;
};

export type FounderWorkJSON = {
  id: string;
  key: string;
  title: string;
  detail: string;
  prompt: string;
  kind: string;
  status: "NEEDS_APPROVAL" | "APPROVED" | "SKIPPED" | "READY";
  resultUrl: string;
};

export type DailyLinkedInPostJSON = {
  id: string;
  dateKey: string;
  topic: string;
  competitorAngle: string | null;
  content: string;
  trendSource: string | null;
  imageUrl: string | null;
  hashtags: string | null;
  status: "draft" | "posted";
  postedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TradeSignalStatus = "pending" | "accepted" | "rejected" | "done";

export type TradeSignalJSON = {
  id: string;
  signalKey: string;
  symbol: string;
  category: string;
  direction: string;
  timeframe: string;
  orderType: string;
  entry: string;
  sl: string;
  tp1: string | null;
  tp2: string | null;
  tp3: string | null;
  risk: string;
  cancelIf: string | null;
  notes: string | null;
  status: TradeSignalStatus;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DayMetricsJSON = {
  date: string;
  dateLabel: string;
  leadsAdded: number;
  leadsAssigned: number;
  leadsContacted: number;
  statusUpdates: number;
  replies: number;
  proposals: number;
  won: number;
  overdueFollowUps: number;
  activityCount: number;
  checkedIn: boolean;
  checkInAt: string | null;
  checkOutAt: string | null;
  hoursLabel: string | null;
  reports: {
    id: string;
    projectName: string;
    body: string;
    hasVoice: boolean;
    updatedAt: string;
  }[];
  activities: {
    id: string;
    kind: string;
    body: string;
    createdAt: string;
    leadId: string;
    clientName: string;
  }[];
  reviewed: boolean;
  reviewedAt: string | null;
};

export type TeamPersonJSON = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER" | "CLIENT";
  duty: "ALL" | "OUTREACH" | "DELIVERY";
  reportKind: "outreach" | "developer";
  previous: DayMetricsJSON;
  today: DayMetricsJSON;
  actions: FounderTodoJSON[];
};

export type OutreachLeadJSON = {
  id: string;
  clientName: string;
  company: string;
  location: string;
  priority: string;
  status: string;
  nextFollowUp: string | null;
  email: string;
  phone: string;
  whatsapp: string;
  hasDirectContact: boolean;
  assignee: string | null;
  whatsappHref: string | null;
  emailHref: string | null;
  phoneHref: string | null;
};

export type OutreachChannelStatsJSON = {
  total: number;
  done: number;
  remaining: number;
};

export type OutreachStatsJSON = {
  total: number;
  done: number;
  remaining: number;
  email: OutreachChannelStatsJSON;
  directContact: OutreachChannelStatsJSON;
};

export type OutreachQueueLeadJSON = OutreachLeadJSON & {
  need: string;
  message: string;
  channel: "email" | "direct" | "both";
  reason: "to_contact" | "follow_up";
};

export type FounderDashboardJSON = {
  today: string;
  todayLabel: string;
  previousWorkingDay: string;
  previousWorkingDayLabel: string;
  greeting: string;
  dateLabel: string;
  todos: FounderTodoJSON[];
  people: { id: string; name: string; duty: "ALL" | "OUTREACH" | "DELIVERY" }[];
  azam: TeamPersonJSON | null;
  team: TeamPersonJSON[];
  outreach: {
    overdue: OutreachLeadJSON[];
    dueToday: OutreachLeadJSON[];
    highPriority: OutreachLeadJSON[];
  };
  outreachStats: OutreachStatsJSON;
  tradingTodos: FounderTodoJSON[];
  demoOutreach: DemoOutreachJSON[];
  workApprovals: FounderWorkJSON[];
  tradeSignalsOn: boolean;
  dailyProduct: {
    name: string;
    category: string;
    competitorNote: string;
    offer: string;
    why: string;
  };
  dailyTemplates: DailyTaskTemplateJSON[];
  linkedin: {
    profileUrl: string;
    ideas: LinkedInIdeaJSON[];
    post: DailyLinkedInPostJSON | null;
  };
  tradeSignals: TradeSignalJSON[];
  taskCounts: {
    today: number;
    carriedOver: number;
    open: number;
    doneToday: number;
  };
}

export type DashboardJSON = {
  today: string;
  greeting: string;
  dateLabel: string;
  counts: Record<string, number>;
  overdue: number;
  dueToday: number;
  newToday: number;
  replies: number;
  followUps: FollowUpJSON[];
  byPerson: {
    id: string;
    name: string;
    role: "ADMIN" | "MEMBER" | "CLIENT";
    count: number;
    latest: { body: string; at: string } | null;
  }[];
  weekActivity: number;
  outreachQueue: {
    email: OutreachQueueLeadJSON[];
    directContact: OutreachQueueLeadJSON[];
    followUps: OutreachQueueLeadJSON[];
  };
};
