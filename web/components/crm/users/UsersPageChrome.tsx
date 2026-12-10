import Link from "next/link";
import type { ReactNode } from "react";
import { CrmPageHeading } from "@/components/crm/ui/CrmHeading";
import "./users-a.css";

export function UsersPageChrome({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="kpi-users-a">
      <header className="kpi-users-hero">
        <nav className="kpi-users-breadcrumb" aria-label="เส้นทาง">
          <Link href="/dashboard">ตั้งค่าระบบ</Link>
          <span aria-hidden="true">/</span>
          <span>ผู้ใช้งาน</span>
        </nav>
        <div className="kpi-users-hero-row">
          <CrmPageHeading
            title={title}
            description={description}
            icon="users"
            href="/dashboard/users"
            titleClassName="kpi-users-title"
            descriptionClassName="kpi-users-desc"
          />
          {actions ? <div className="kpi-users-hero-actions">{actions}</div> : null}
        </div>
      </header>
      {children}
    </div>
  );
}
