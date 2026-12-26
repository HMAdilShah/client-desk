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
  linkedUser: { id: string; name: string } | null;
  routineKey: string | null;
  completedAt: string | null;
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
  tradingTodos: FounderTodoJSON[];
};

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
};
