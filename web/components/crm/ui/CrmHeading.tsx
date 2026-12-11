import type { ReactNode } from "react";
import {
  CrmSubNavIcon,
  resolveSubNavIcon,
  type CrmSubNavIconName,
} from "@/components/crm/CrmSubNavIcons";
import "./crm-heading.css";

export type CrmHeadingTone = "brand" | "sky" | "amber" | "rose" | "violet" | "neutral";
export type CrmHeadingIconName = CrmSubNavIconName;

export function CrmHeadingIcon({
  name,
  tone = "brand",
  size = "md",
}: {
  name: CrmHeadingIconName;
  tone?: CrmHeadingTone;
  size?: "md" | "lg";
}) {
  return (
    <span className={`crm-heading-icon is-${tone}${size === "lg" ? " is-lg" : ""}`} aria-hidden="true">
      <CrmSubNavIcon name={name} />
    </span>
  );
}

export function resolveHeadingIcon(label: string, href = "/dashboard"): CrmHeadingIconName {
  return resolveSubNavIcon(href, label);
}

export function CrmPageHeading({
  title,
  description,
  icon,
  href = "/dashboard",
  tone = "brand",
  titleAs: TitleTag = "h1",
  titleClassName,
  descriptionClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: CrmHeadingIconName;
  href?: string;
  tone?: CrmHeadingTone;
  titleAs?: "h1" | "h2";
  titleClassName?: string;
  descriptionClassName?: string;
}) {
  const label = typeof title === "string" ? title : "";
  const iconName = icon || (label ? resolveHeadingIcon(label, href) : "grid");

  return (
    <div className="crm-page-heading">
      <CrmHeadingIcon name={iconName} tone={tone} size="lg" />
      <div className="crm-page-heading-copy">
        <TitleTag className={titleClassName}>{title}</TitleTag>
        {description ? <p className={descriptionClassName}>{description}</p> : null}
      </div>
    </div>
  );
}

export function CrmSectionHeading({
  title,
  description,
  icon,
  href = "/dashboard",
  tone = "brand",
  titleId,
  titleAs: TitleTag = "h2",
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: CrmHeadingIconName;
  href?: string;
  tone?: CrmHeadingTone;
  titleId?: string;
  titleAs?: "h2" | "h3";
}) {
  const label = typeof title === "string" ? title : "";
  const iconName = icon || (label ? resolveHeadingIcon(label, href) : "list");

  return (
    <div className="crm-section-heading">
      <CrmHeadingIcon name={iconName} tone={tone} />
      <div className="crm-section-heading-copy">
        <TitleTag id={titleId}>{title}</TitleTag>
        {description ? <p>{description}</p> : null}
      </div>
    </div>
  );
}

/** Label + icon row for KPI / summary stat cards across CRM modules. */
export function CrmStatCardTop({
  label,
  icon,
  tone = "brand",
  labelClassName,
}: {
  label: ReactNode;
  icon: CrmHeadingIconName;
  tone?: CrmHeadingTone;
  labelClassName?: string;
}) {
  return (
    <span className="crm-stat-card-top">
      <span className={labelClassName ?? "crm-stat-card-label"}>{label}</span>
      <CrmHeadingIcon name={icon} tone={tone} />
    </span>
  );
}
