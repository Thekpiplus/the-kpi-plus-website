import Link from "next/link";
import type { ReactNode } from "react";
import { CrmSectionHeading } from "@/components/crm/ui/CrmHeading";
import type { DashTask } from "./types";

const PRIORITY_LABEL = {
  urgent: "ด่วน",
  medium: "ปานกลาง",
  low: "ทั่วไป",
} as const;

export function TaskQueue({
  tasks,
  totalCount,
  headerAction,
  emptyAction,
}: {
  tasks: DashTask[];
  /** Full open-task count (may be higher than tasks.length when truncated). */
  totalCount?: number;
  headerAction?: ReactNode;
  emptyAction?: ReactNode;
}) {
  const badgeCount = totalCount ?? tasks.length;
  const description =
    totalCount != null && totalCount > tasks.length
      ? `เรียงตามความเร่งด่วนจากคิวงานจริงในระบบ · แสดง ${tasks.length} จาก ${totalCount}`
      : "เรียงตามความเร่งด่วนจากคิวงานจริงในระบบ";

  return (
    <section id="dash-tasks" className="kpi-dash-a-panel" aria-label="งานที่ต้องดำเนินการ">
      <div className="kpi-dash-a-section-head">
        <CrmSectionHeading
          title={
            <>
              งานที่ต้องดำเนินการ
              {badgeCount > 0 ? <span className="kpi-dash-a-count">{badgeCount}</span> : null}
            </>
          }
          description={description}
          icon="list"
          tone="brand"
          href="/dashboard/work"
        />
        {headerAction}
      </div>

      {tasks.length ? (
        <ul className="kpi-dash-a-tasks">
          {tasks.map((task) => (
            <li key={task.id} className={`kpi-dash-a-task is-${task.priority}`}>
              <span>
                <strong>{task.title}</strong>
                <em>{task.meta}</em>
              </span>
              <div className="kpi-dash-a-task-aside">
                <b className={`kpi-dash-a-priority is-${task.priority}`}>
                  <span className="sr-only">ความสำคัญ: </span>
                  {PRIORITY_LABEL[task.priority]}
                </b>
                <Link href={task.href} className="kpi-dash-a-btn is-brand kpi-dash-a-btn-sm">
                  เปิด
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="kpi-dash-a-empty">
          <strong>ยังไม่มีงานค้างตอนนี้</strong>
          <p>เมื่องานถึงกำหนดหรือเกินกำหนด รายการจะมาแสดงที่นี่ตามความเร่งด่วน</p>
          {emptyAction}
        </div>
      )}
    </section>
  );
}
