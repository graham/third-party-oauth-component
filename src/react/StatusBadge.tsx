import React from "react";

type BadgeStatus = "ok" | "warning" | "error" | "pass" | "warn" | "fail";

const STATUS_COLORS: Record<BadgeStatus, { bg: string; text: string; border: string }> = {
  ok: {
    bg: "var(--oauth-badge-ok-bg, #dcfce7)",
    text: "var(--oauth-badge-ok-text, #166534)",
    border: "var(--oauth-badge-ok-border, #bbf7d0)",
  },
  pass: {
    bg: "var(--oauth-badge-ok-bg, #dcfce7)",
    text: "var(--oauth-badge-ok-text, #166534)",
    border: "var(--oauth-badge-ok-border, #bbf7d0)",
  },
  warning: {
    bg: "var(--oauth-badge-warn-bg, #fef9c3)",
    text: "var(--oauth-badge-warn-text, #854d0e)",
    border: "var(--oauth-badge-warn-border, #fde68a)",
  },
  warn: {
    bg: "var(--oauth-badge-warn-bg, #fef9c3)",
    text: "var(--oauth-badge-warn-text, #854d0e)",
    border: "var(--oauth-badge-warn-border, #fde68a)",
  },
  error: {
    bg: "var(--oauth-badge-error-bg, #fee2e2)",
    text: "var(--oauth-badge-error-text, #991b1b)",
    border: "var(--oauth-badge-error-border, #fecaca)",
  },
  fail: {
    bg: "var(--oauth-badge-error-bg, #fee2e2)",
    text: "var(--oauth-badge-error-text, #991b1b)",
    border: "var(--oauth-badge-error-border, #fecaca)",
  },
};

const LABELS: Record<BadgeStatus, string> = {
  ok: "OK",
  pass: "Pass",
  warning: "Warning",
  warn: "Warn",
  error: "Error",
  fail: "Fail",
};

export function StatusBadge({ status }: { status: BadgeStatus }) {
  const colors = STATUS_COLORS[status];
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: "4px",
        fontSize: "12px",
        fontWeight: 600,
        lineHeight: "18px",
        backgroundColor: colors.bg,
        color: colors.text,
        border: `1px solid ${colors.border}`,
      }}
    >
      {LABELS[status]}
    </span>
  );
}
