import type { ReactNode } from "react";
import {
  CrmHeadingIcon,
  resolveHeadingIcon,
  type CrmHeadingIconName,
  type CrmHeadingTone,
} from "@/components/crm/ui/CrmHeading";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon,
  iconTone = "brand",
  iconHref = "/dashboard",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
  icon?: CrmHeadingIconName;
  iconTone?: CrmHeadingTone;
  iconHref?: string;
}) {
  const iconName = icon || resolveHeadingIcon(`${eyebrow ?? ""} ${title}`.trim(), iconHref);

  return (
    <header className="crm-page-header">
      <div className="crm-page-header-copy">
        {eyebrow ? <p className="crm-page-eyebrow">{eyebrow}</p> : null}
        <div className="crm-page-title-row">
          <CrmHeadingIcon name={iconName} tone={iconTone} size="lg" />
          <h1 className="crm-page-title">{title}</h1>
        </div>
        {description ? <p className="crm-page-desc">{description}</p> : null}
      </div>
      {actions ? <div className="crm-page-actions">{actions}</div> : null}
    </header>
  );
}
