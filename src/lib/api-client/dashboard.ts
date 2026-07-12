import { apiFetch } from './http';
import type { ProjectDto } from './projects';

export interface DashboardSummary {
  activeProjects: number;
  overdueProjects: number;
  completedProjects: number;
  totalBudget: number;
  totalBudgetUsed: number;
  hoursThisMonth: number;
  upcomingDeadlines: ProjectDto[];
  recentActivity: ProjectDto[];
}

export function getDashboardSummary(accessToken: string): Promise<DashboardSummary> {
  return apiFetch('/dashboard/summary', { accessToken });
}
