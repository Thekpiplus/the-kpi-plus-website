/** Compact icons for lead/report export actions. */

function iconProps(className?: string) {
  return {
    className,
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
}

export function IconExportCsv({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className)}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </svg>
  );
}

export function IconExportExcel({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className)}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6" />
      <path d="m9.5 13 2 2.5L14 13" />
      <path d="m9.5 18 2-2.5L14 18" />
    </svg>
  );
}

export function IconExportPdf({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className)}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6" />
      <path d="M9 13h1.2a1.4 1.4 0 0 1 0 2.8H9V18" />
      <path d="M13.5 13v5" />
      <path d="M13.5 13h1.1a1.5 1.5 0 0 1 0 3h-1.1" />
    </svg>
  );
}

export function IconMetricDefs({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6" />
      <path d="M12 7.5h.01" />
    </svg>
  );
}
