import Link from "next/link";
import { CrmSectionHeading } from "@/components/crm/ui/CrmHeading";
import type { DashActivity } from "./types";

export function ActivityFeed({ items }: { items: DashActivity[] }) {
  return (
    <section id="dash-activity" className="kpi-dash-a-panel" aria-label="กิจกรรมสำคัญล่าสุด">
      <div className="kpi-dash-a-section-head">
        <CrmSectionHeading
          title={
            <>
              กิจกรรมสำคัญล่าสุด
              {items.length > 0 ? <span className="kpi-dash-a-count">{items.length}</span> : null}
            </>
          }
          description="อัปเดตล่าสุดจากลีดและโมดูลที่เกี่ยวข้อง"
          icon="history"
          tone="sky"
          href="/dashboard/activities"
        />
      </div>
      {items.length ? (
        <ul className="kpi-dash-a-activity">
          {items.map((item) => {
            const body = (
              <>
                <span className="kpi-dash-a-activity-dot" aria-hidden="true" />
                <div>
                  <p className="kpi-dash-a-activity-title">{item.title}</p>
                  <p className="kpi-dash-a-activity-meta">{item.meta}</p>
                </div>
              </>
            );
            return (
              <li key={item.id} className={`is-${item.tone}`}>
                {item.href ? (
                  <Link href={item.href} className="kpi-dash-a-activity-link">
                    {body}
                  </Link>
                ) : (
                  <div className="kpi-dash-a-activity-static">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="kpi-dash-a-empty">
          <strong>ยังไม่มีกิจกรรมล่าสุด</strong>
          <p>เมื่อมีลีด พาร์ตเนอร์ หรือเนื้อหาใหม่ จะแสดงที่นี่</p>
        </div>
      )}
    </section>
  );
}
