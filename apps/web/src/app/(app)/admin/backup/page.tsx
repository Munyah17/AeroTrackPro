"use client";

import { ExternalLink, DatabaseBackup, Info } from "lucide-react";
import { PageContainer, PageHeader, Panel } from "@/components/shared/page";

/**
 * Backups are managed by Supabase, not the app — there is no in-app backup
 * job, so this page documents where they live instead of simulating one.
 */
export default function BackupPage() {
  const projectRef = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([^.]+)\./)?.[1];
  const dashboardUrl = projectRef ? `https://supabase.com/dashboard/project/${projectRef}/database/backups` : "https://supabase.com/dashboard";

  return (
    <PageContainer className="max-w-[900px]">
      <PageHeader title="Backup & Restore" subtitle="Platform data protection and disaster recovery" />

      <Panel className="p-6">
        <div className="flex items-start gap-3">
          <DatabaseBackup className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <h3 className="text-[15px] font-semibold">Managed by Supabase</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              Database backups, point-in-time recovery and restores are handled by Supabase
              infrastructure — scheduled daily backups and WAL archiving depending on the
              project plan. There is no application-level backup job to configure here.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-accent/30 p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Info className="size-3.5" /> Where to look
            </div>
            <p className="mt-2 text-[13px] text-muted-foreground">
              Supabase Dashboard → your project → <span className="font-medium text-foreground">Database → Backups</span> shows
              scheduled backups, lets you download a backup, and offers point-in-time restore
              on supported plans.
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-accent/30 p-4">
            <div className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">What is covered</div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-muted-foreground">
              <li>All tenant data: vehicles, devices, positions, trips, alerts</li>
              <li>Users, tenants, plans, documents and configuration</li>
              <li>Storage objects (branding assets) per bucket policy</li>
            </ul>
          </div>
        </div>

        <a
          href={dashboardUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-xl border border-border/70 px-4 py-2.5 text-[13px] font-semibold transition-colors hover:bg-accent/60"
        >
          Open Supabase Backups <ExternalLink className="size-3.5" />
        </a>
      </Panel>
    </PageContainer>
  );
}
