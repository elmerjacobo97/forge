/** @type {import('react-doctor').Config} */
const config = {
  ignore: {
    // shadcn/ui primitives — generated patterns (variants exports, recharts shim, etc.)
    files: ["src/components/ui/**"],
    overrides: [
      // Loaded via next/dynamic in project-analytics.tsx; leaf module still imports recharts.
      {
        files: ["src/features/dev-board/components/analytics-charts.tsx"],
        rules: ["react-doctor/prefer-dynamic-import"],
      },
      // Loaded via next/dynamic in monitor-detail.tsx / monitor-table-row.tsx.
      {
        files: [
          "src/features/uptime-monitor/components/latency-chart.tsx",
          "src/features/uptime-monitor/components/monitor-sparkline.tsx",
        ],
        rules: ["react-doctor/prefer-dynamic-import"],
      },
      // Intentional per-site markup: the repeated trees differ in props and content,
      // so a shared component would add indirection without removing real duplication.
      {
        files: [
          "src/app/**/ideas/loading.tsx",
          "src/features/ideas/components/idea-row.tsx",
          "src/features/ideas/components/ideas-toolbar.tsx",
          "src/features/notes/components/delete-note-dialog.tsx",
        ],
        rules: ["react-doctor/duplicate-jsx-subtree"],
      },
      // False positive: the rule matches any update/insert object near a `userId` identifier.
      // The writes here carry no client-owned authz field: user_id defaults to auth.uid() and the
      // INSERT/UPDATE policies on uptime_monitors and uptime_notification_settings check auth.uid().
      {
        files: ["src/features/uptime-monitor/services/uptime-monitor-service.ts"],
        rules: ["react-doctor/supabase-client-owned-authz-field"],
      },
    ],
  },
};

export default config;
