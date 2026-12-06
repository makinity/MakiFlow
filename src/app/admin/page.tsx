import { AlertTriangle, CheckCircle2, Coins, Layers } from "lucide-react";
import { getAdminUsageDashboardService } from "@/services/admin.service";
import { formatProjectTimestamp } from "@/utils/formatters";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const data = await getAdminUsageDashboardService();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Studio Usage &amp; Error Logs
        </h1>
        <p className="mt-1 text-xs text-muted">
          Track Kie.ai generation volume, credit spend, and troubleshoot failed tasks.
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Shots Queued"
          value={String(data.summary.totalGenerations)}
          icon={Layers}
        />
        <StatCard
          label="Completed"
          value={String(data.summary.completedCount)}
          icon={CheckCircle2}
        />
        <StatCard
          label="Failed"
          value={String(data.summary.failedCount)}
          icon={AlertTriangle}
        />
        <StatCard
          label="Credits Logged"
          value={String(data.summary.totalCreditsUsed)}
          icon={Coins}
        />
      </div>

      {/* Usage by Project & Editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold">Usage by Project</h2>
          {data.byProject.length === 0 ? (
            <p className="text-xs text-muted">No generations recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.byProject.slice(0, 12).map((p) => (
                <div
                  key={p.projectId}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-surface-elevated px-3.5 py-2 text-xs"
                >
                  <span className="truncate font-medium">{p.projectTitle}</span>
                  <span className="shrink-0 text-muted">
                    {p.totalJobs} jobs · {p.creditsUsed} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold">Usage by Editor</h2>
          {data.byUser.length === 0 ? (
            <p className="text-xs text-muted">No editor activity yet.</p>
          ) : (
            <div className="space-y-2">
              {data.byUser.map((u) => (
                <div
                  key={u.userId}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-surface-elevated px-3.5 py-2 text-xs"
                >
                  <span className="truncate font-medium">{u.userLabel}</span>
                  <span className="shrink-0 text-muted">
                    {u.totalJobs} jobs · {u.creditsUsed} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Failed Jobs Log */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-sm font-semibold">Recent Failed Kie.ai Jobs</h2>
        {data.failedLogs.length === 0 ? (
          <p className="text-xs text-muted">No failed jobs recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="py-2 pr-4 font-medium">Time</th>
                  <th className="py-2 pr-4 font-medium">Project</th>
                  <th className="py-2 pr-4 font-medium">Model</th>
                  <th className="py-2 font-medium">Kie.ai Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.failedLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-muted">
                      {formatProjectTimestamp(log.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium">
                      {log.projectTitle}
                    </td>
                    <td className="py-2.5 pr-4">{log.modelName}</td>
                    <td className="py-2.5 text-red-400">{log.errorMessage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Layers;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{label}</span>
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
