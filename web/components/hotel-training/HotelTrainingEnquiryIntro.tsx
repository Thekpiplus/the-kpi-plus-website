import type { Locale } from "@/lib/seo";

export function HotelTrainingEnquiryIntro({
  locale,
  kicker,
  heading,
  lead,
  note,
  directTitle,
}: {
  locale: Locale;
  kicker: string;
  heading: string;
  lead: string;
  note: string;
  directTitle?: string;
}) {
  const thai = locale === "th";
  return (
    <div className="kpi-website-enquiry-intro ht-enq-intro">
      <p className="kpi-website-enquiry-kicker kpi-latin">{kicker}</p>
      <h2 className="kpi-h2 kpi-website-enquiry-heading">{heading}</h2>
      <p className="kpi-website-enquiry-lead">{lead}</p>

      <aside className="ht-enq-direct">
        <h3>{directTitle || (thai ? "คุยกับคุณเนตรโดยตรง" : "Talk with Khun Nate directly")}</h3>
        <p>
          {thai ? "โทร" : "Call"}{" "}
          <a className="kpi-latin" href="tel:+66626356646">
            +66 62 635 6646
          </a>
          <br />
          {thai ? "อีเมล" : "Email"}{" "}
          <a className="kpi-latin" href="mailto:nate@thekpiplus.com">
            nate@thekpiplus.com
          </a>
        </p>
        <div className="ht-enq-direct-actions">
          <a className="kpi-button bg-[#a2dc25] text-[#0b1f33]" href="https://lin.ee/TQibLMD" target="_blank" rel="noreferrer">
            LINE
          </a>
          <a className="ht-enq-wa" href="https://wa.me/66826356266" target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          <a className="ht-enq-call" href="tel:+66626356646">
            {thai ? "โทร" : "Call"}
          </a>
        </div>
      </aside>

      <p className="kpi-website-enquiry-note ht-enq-note">{note}</p>
    </div>
  );
}
