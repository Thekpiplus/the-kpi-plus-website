import Link from "next/link";
import "@/app/page-training.css";
import { PageFaqs } from "@/components/PageFaqs";
import { SiteShell } from "@/components/SiteShell";
import { TrainingEnquiry } from "@/components/TrainingEnquiry";
import { TrainingStickyCta } from "@/components/TrainingStickyCta";
import type { CmsHotelTrainingPage } from "@/lib/cms/hotel-training-page";
import {
  HOTEL_TRAINING_ACADEMY_DISCOVER,
  HOTEL_TRAINING_ACADEMY_HOME,
  hotelTrainingEnquiryCopy,
} from "@/lib/hotel-training";
import {
  HOTEL_TRAINING_MARKETING_REVIEWS,
  HT_MEDIA,
  hotelTrainingMarketingCopy,
  hotelTrainingMarketingFaqs,
} from "@/lib/hotel-training-marketing";
import { existingHref, localizePath, type Locale } from "@/lib/seo";

export async function TrainingView({
  locale,
  previewContent: _previewContent,
  embedded = false,
}: {
  locale: Locale;
  previewContent?: CmsHotelTrainingPage;
  embedded?: boolean;
}) {
  const thai = locale === "th";
  const t = hotelTrainingMarketingCopy(locale === "th" || locale === "en" ? locale : "en");
  const enquiry = hotelTrainingEnquiryCopy(locale);
  const solutions = localizePath("/solutions", locale);
  const mapsHref = "https://maps.app.goo.gl/NH9nL4gnbEPNDrKHA";
  const faqItems = hotelTrainingMarketingFaqs(locale === "th" ? "th" : "en");

  const inner = (
    <div className="kpi-train ht-mkt">
      <section className="kpi-hero kpi-home-hero-section kpi-train-hero ht-mkt-hero">
        <div className="kpi-wrap">
          <nav aria-label="Breadcrumb" className="kpi-train-hero-crumb">
            <ol>
              <li>
                <Link href={solutions}>{thai ? "โซลูชัน" : "Solutions"}</Link>
              </li>
              <li>
                <span aria-hidden="true">/</span>
                <span>{t.crumbCurrent}</span>
              </li>
            </ol>
          </nav>

          <div className="ht-mkt-hero-grid">
            <div className="ht-mkt-hero-copy">
              <p className="ht-mkt-eyebrow kpi-latin">{t.eyebrow}</p>
              <h1 className="ht-mkt-h1">
                <span className="ht-mkt-h1-accent">{t.titleAccent}</span>
                {t.titleRest}
                <span className="ht-mkt-h1-sub">{t.titleSub}</span>
              </h1>
              <p className="ht-mkt-lead">{t.lead}</p>
              <div className="kpi-actions ht-mkt-actions">
                <a href="#training-enquiry" className="kpi-button bg-[#a2dc25] text-[#0b1f33]">
                  {t.cta}
                </a>
                <a href="#programmes" className="kpi-button-ghost">
                  {t.secondary}
                </a>
              </div>
              <div className="ht-mkt-stats" aria-label={thai ? "ตัวเลขสำคัญ" : "Key figures"}>
                {t.stats.map((stat) => (
                  <div key={stat.value + stat.label} className="ht-mkt-stat">
                    <b className={stat.latin ? "kpi-latin" : "kpi-latin"}>{stat.value}</b>
                    <span>{stat.label}</span>
                  </div>
                ))}
              </div>
              <a className="ht-mkt-partner" href="#academy">
                <span className="ht-mkt-partner-mark" aria-hidden="true">
                  +
                </span>
                <span>
                  {t.partnerBadge} <b className="kpi-latin">{t.partnerName}</b>
                </span>
              </a>
            </div>

            <div className="ht-mkt-hero-visual">
              <div className="ht-mkt-hero-photo">
                <img src={HT_MEDIA.hero} alt={t.heroAlt} width={960} height={744} fetchPriority="high" decoding="async" />
              </div>
              <div className="ht-mkt-nate-chip">
                <img src={HT_MEDIA.nateChip} alt="" width={112} height={112} decoding="async" />
                <div>
                  <b>{t.nateChipName}</b>
                  <span>{t.nateChipRole}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-grey" id="training-needs">
        <div className="kpi-wrap">
          <div className="ht-mkt-sec-head">
            <p className="ht-mkt-kicker kpi-latin">{t.whyKicker}</p>
            <h2>{t.whyTitle}</h2>
            <p className="ht-mkt-answer">{t.whyAnswer}</p>
          </div>
          <div className="ht-mkt-grid-4">
            {t.whyCards.map((card, index) => (
              <article key={card.title} className="ht-mkt-card">
                <div className="ht-mkt-num kpi-latin">{String(index + 1).padStart(2, "0")}</div>
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-white" id="training-trainer">
        <div className="kpi-wrap ht-mkt-trainer">
          <div className="ht-mkt-trainer-photo">
            <img src={HT_MEDIA.trainer} alt={t.trainerName} width={640} height={800} loading="lazy" decoding="async" />
          </div>
          <div>
            <p className="ht-mkt-kicker kpi-latin">{t.trainerKicker}</p>
            <p className="ht-mkt-trainer-name">
              {t.trainerName}
              <small className="kpi-latin">{t.trainerNameEn}</small>
            </p>
            <div className="ht-mkt-tags">
              {t.trainerTags.map((tag) => (
                <span key={tag} className="ht-mkt-tag kpi-latin">
                  {tag}
                </span>
              ))}
            </div>
            <p className="ht-mkt-trainer-bio">{t.trainerBio}</p>
            <div className="ht-mkt-timeline">
              {t.timeline.map((row) => (
                <div key={row.when + row.title} className={`ht-mkt-tl${row.highlight ? " is-hl" : ""}`}>
                  <small className="kpi-latin">{row.when}</small>
                  <b>{row.title}</b>
                  <span>{row.detail}</span>
                </div>
              ))}
            </div>
            <div className="ht-mkt-philo" aria-label={thai ? "แนวคิดการโค้ช" : "Coaching philosophy"}>
              {t.philo.map((item) => (
                <div key={item.title}>
                  <b className="kpi-latin">{item.title}</b>
                  <span>{item.detail}</span>
                </div>
              ))}
            </div>
            <div className="ht-mkt-awards">
              {t.awards.map((award) => (
                <div key={award.title} className="ht-mkt-award">
                  <i aria-hidden="true">{award.icon}</i>
                  <div>
                    <b>{award.title}</b>
                    <span>{award.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-grey" id="programmes">
        <div className="kpi-wrap">
          <div className="ht-mkt-sec-head">
            <p className="ht-mkt-kicker kpi-latin">{t.progKicker}</p>
            <h2>{t.progTitle}</h2>
            <p>{t.progLead}</p>
          </div>

          <p className="ht-mkt-prog-group kpi-latin">{t.progGroupHospitality}</p>
          <div className="ht-mkt-grid-2">
            {t.programmes.map((prog, index) => (
              <article key={prog.cat} className="ht-mkt-prog">
                <div className="ht-mkt-prog-img">
                  <img src={HT_MEDIA.prog[index]} alt="" width={800} height={450} loading="lazy" decoding="async" />
                </div>
                <div className="ht-mkt-prog-body">
                  <p className="ht-mkt-prog-cat kpi-latin">{prog.cat}</p>
                  <h3>{prog.title}</h3>
                  <p>{prog.body}</p>
                  <ul className="ht-mkt-mods">
                    {prog.mods.map((mod) => (
                      <li key={mod}>{mod}</li>
                    ))}
                  </ul>
                  <p className="ht-mkt-meta">{prog.meta}</p>
                </div>
              </article>
            ))}
          </div>

          <p className="ht-mkt-prog-group kpi-latin">{t.progGroupEducation}</p>
          <div className="ht-mkt-grid-2">
            {t.progMini.map((prog, index) => (
              <div key={prog.cat} className="ht-mkt-prog-mini">
                <img src={HT_MEDIA.prog[index + 4]} alt="" width={184} height={184} loading="lazy" decoding="async" />
                <div>
                  <p className="ht-mkt-prog-cat kpi-latin">{prog.cat}</p>
                  <h3>{prog.title}</h3>
                  <p>{prog.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-academy-dark" id="commercial-training">
        <div className="kpi-wrap">
          <div className="ht-mkt-sec-head">
            <p className="ht-mkt-kicker kpi-latin">{t.commercialKicker}</p>
            <h2>{t.commercialTitle}</h2>
            <p>{t.commercialLead}</p>
          </div>
          <div className="ht-mkt-grid-4">
            {t.commercialTracks.map((track) => {
              const href = existingHref(track.href, locale) || localizePath(track.href, locale);
              return (
                <article key={track.title} className="ht-mkt-track">
                  <p className="ht-mkt-track-who kpi-latin">{track.who}</p>
                  <h3 className="kpi-latin">{track.title}</h3>
                  <ul>
                    {track.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <Link href={href}>{track.link}</Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-white" id="academy">
        <div className="kpi-wrap ht-mkt-acad">
          <div>
            <p className="ht-mkt-kicker kpi-latin">{t.academyKicker}</p>
            <div className="ht-mkt-acad-logo">
              <span className="ht-mkt-partner-mark" aria-hidden="true">
                +
              </span>
              <span className="ht-mkt-acad-logo-txt kpi-latin">
                THE KPI PLUS
                <small>ACADEMY</small>
              </span>
            </div>
            <h2>{t.academyTitle}</h2>
            <p className="ht-mkt-acad-body">{t.academyBody}</p>
            <div className="ht-mkt-acad-pills">
              {t.academyPills.map((pill) => (
                <span key={pill} className="kpi-latin">
                  {pill}
                </span>
              ))}
            </div>
            <div className="kpi-actions ht-mkt-actions">
              <a href={HOTEL_TRAINING_ACADEMY_HOME} target="_blank" rel="noreferrer" className="kpi-button bg-[#a2dc25] text-[#0b1f33]">
                {t.academyCta}
              </a>
              <a href={HOTEL_TRAINING_ACADEMY_DISCOVER} target="_blank" rel="noreferrer" className="kpi-button-ghost ht-mkt-btn-light">
                {t.academySecondary}
              </a>
            </div>
          </div>
          <div>
            <p className="ht-mkt-prog-group kpi-latin" style={{ marginTop: 0 }}>
              {t.academyModsTitle}
            </p>
            <div className="ht-mkt-acad-mods">
              {t.academyMods.map((mod, index) => (
                <article key={mod.title} className="ht-mkt-card ht-mkt-acad-mod">
                  <div className="ht-mkt-num kpi-latin">{String(index + 1).padStart(2, "0")}</div>
                  <div>
                    <h3 className="kpi-latin">{mod.title}</h3>
                    <p>{mod.body}</p>
                  </div>
                </article>
              ))}
            </div>
            <div className="ht-mkt-acad-events">
              <p>
                <b>{t.academyEventsTitle}</b>
              </p>
              <p>{t.academyEvents}</p>
            </div>
            <div className="ht-mkt-academy-band">
              <div>
                <b>{t.academyBandTitle}</b>
                <span>{t.academyBandBody}</span>
              </div>
              <a href="https://thekpiplus.co.th/#contact" target="_blank" rel="noreferrer" className="kpi-button">
                {t.academyBandCta}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-white" id="training-approach">
        <div className="kpi-wrap">
          <div className="ht-mkt-sec-head">
            <p className="ht-mkt-kicker kpi-latin">{t.approachKicker}</p>
            <h2>{t.approachTitle}</h2>
            <p>{t.approachLead}</p>
          </div>
          <div className="ht-mkt-fmt">
            {t.formats.map((fmt) => (
              <article key={fmt.title} className="ht-mkt-card">
                <b className="kpi-latin">{fmt.title}</b>
                <span>{fmt.detail}</span>
              </article>
            ))}
          </div>
          <div className="ht-mkt-steps">
            {t.steps.map((step) => (
              <div key={step.title} className="ht-mkt-step">
                <b className="kpi-latin">{step.title}</b>
                <span>{step.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-grey" id="training-proof">
        <div className="kpi-wrap">
          <div className="ht-mkt-sec-head">
            <p className="ht-mkt-kicker kpi-latin">{t.proofKicker}</p>
            <h2>{t.proofTitle}</h2>
          </div>
          <div className="ht-mkt-gallery">
            {HT_MEDIA.gallery.map((src, index) => (
              <figure key={src}>
                <img src={src} alt={t.galleryCaptions[index]} width={640} height={400} loading="lazy" decoding="async" />
                <figcaption>{t.galleryCaptions[index]}</figcaption>
              </figure>
            ))}
          </div>
          <div className="ht-mkt-clients kpi-latin">
            {t.clients.map((client) => (
              <span key={client}>{client}</span>
            ))}
          </div>

          <div className="ht-mkt-reviews" id="training-reviews">
            <div className="ht-mkt-rv-head">
              <div>
                <p className="ht-mkt-kicker kpi-latin">{t.reviewsKicker}</p>
                <h3>{t.reviewsTitle}</h3>
              </div>
              <a className="ht-mkt-btn-outline" href={mapsHref} target="_blank" rel="noreferrer">
                {t.reviewsAll}
              </a>
            </div>
            <div className="ht-mkt-rv-grid">
              {HOTEL_TRAINING_MARKETING_REVIEWS.map((review) => (
                <figure key={review.name + review.tag} className={`ht-mkt-rv${review.featured ? " is-feat" : ""}`}>
                  <div className="ht-mkt-rv-top">
                    <span className="ht-mkt-rv-src kpi-latin">Google review</span>
                    <span className="ht-mkt-rv-tag kpi-latin">{review.tag}</span>
                  </div>
                  <blockquote>“{review.quote}”</blockquote>
                  <figcaption>
                    <span className="ht-mkt-rv-av" aria-hidden="true">
                      {review.initial}
                    </span>
                    <span>
                      <b>{review.name}</b>
                      <small>{review.when}</small>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          <div className="ht-mkt-grid-2 ht-mkt-fit">
            <article className="ht-mkt-card">
              <h3>
                <span className="ht-mkt-dot-y" aria-hidden="true">
                  ✓
                </span>
                {t.fitYesTitle}
              </h3>
              <ul>
                {t.fitYes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
            <article className="ht-mkt-card">
              <h3>
                <span className="ht-mkt-dot-n" aria-hidden="true">
                  –
                </span>
                {t.fitNoTitle}
              </h3>
              <ul>
                {t.fitNo.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="ht-mkt-sec ht-mkt-sec-white" aria-label={t.enquiryDirectTitle}>
        <div className="kpi-wrap ht-mkt-direct">
          <div>
            <p className="ht-mkt-kicker kpi-latin">{t.enquiryKicker}</p>
            <h2>{t.enquiryTitle}</h2>
            <p>{t.enquiryLead}</p>
            <p className="ht-mkt-enq-note">{t.enquiryNote}</p>
          </div>
          <div className="ht-mkt-card">
            <h3>{t.enquiryDirectTitle}</h3>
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
            <div className="ht-mkt-contact-row">
              <a className="kpi-button bg-[#a2dc25] text-[#0b1f33]" href="https://lin.ee/TQibLMD" target="_blank" rel="noreferrer">
                LINE
              </a>
              <a className="kpi-button" href="https://wa.me/66826356266" target="_blank" rel="noreferrer">
                WhatsApp
              </a>
              <a className="ht-mkt-btn-outline" href="tel:+66626356646">
                {thai ? "โทร" : "Call"}
              </a>
            </div>
          </div>
        </div>
      </section>

      <TrainingEnquiry
        locale={locale}
        heading={t.enquiryTitle}
        lead={t.enquiryLead}
        submitLabel={t.cta}
        fieldLabels={{
          consent: enquiry.labels.consent,
          privacy: enquiry.labels.privacy,
          required: enquiry.labels.required,
          requiredMsg: enquiry.labels.requiredMsg,
          consentRequired: enquiry.labels.consentRequired,
          secretMsg: enquiry.labels.secretMsg,
        }}
      />

          <PageFaqs items={faqItems} locale={locale} sectionId="training-faq" />
      <p className="ht-mkt-updated kpi-wrap">{t.faqUpdated}</p>

      <section className="ht-mkt-sec ht-mkt-sec-white" id="training-related">
        <div className="kpi-wrap">
          <div className="ht-mkt-sec-head">
            <p className="ht-mkt-kicker kpi-latin">{t.relatedKicker}</p>
            <h2>{t.relatedTitle}</h2>
          </div>
          <div className="ht-mkt-rel">
            {t.related.map((card) => {
              const href = existingHref(card.href, locale) || localizePath(card.href, locale);
              return (
                <Link key={card.href} href={href} className="ht-mkt-card ht-mkt-rel-card">
                  <small className="kpi-latin">{card.kind}</small>
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="ht-mkt-final">
        <div className="kpi-wrap">
          <h2>{t.finalTitle}</h2>
          <p>{t.finalBody}</p>
          <a href="#training-enquiry" className="kpi-button bg-[#a2dc25] text-[#0b1f33]">
            {t.cta}
          </a>
          <p className="ht-mkt-tagline kpi-latin">{t.finalTagline}</p>
        </div>
      </section>

      <TrainingStickyCta label={t.sticky} />
    </div>
  );

  if (embedded) return inner;
  return (
    <SiteShell locale={locale} route={localizePath("/solutions/hotel-training-team-development", locale)} hideFaqs>
      {inner}
    </SiteShell>
  );
}
