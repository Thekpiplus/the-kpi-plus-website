import { EnquiryForm } from "@/components/EnquiryForm";
import { hotelTrainingEnquiryCopy } from "@/lib/hotel-training";
import type { Locale } from "@/lib/seo";

export function TrainingEnquiry({
  locale,
  heading,
  lead,
  submitLabel,
  fieldLabels,
}: {
  locale: Locale;
  heading?: string;
  lead?: string;
  submitLabel?: string;
  fieldLabels?: {
    consent?: string;
    privacy?: string;
    required?: string;
    requiredMsg?: string;
    consentRequired?: string;
    secretMsg?: string;
  };
}) {
  const copy = hotelTrainingEnquiryCopy(locale);
  return (
    <EnquiryForm
      locale={locale}
      service="training"
      sectionId="training-enquiry"
      kicker="Training enquiry"
      title={heading || copy.heading}
      body={lead || copy.lead}
      submitLabel={submitLabel || copy.submit}
      introNextTitle={copy.nextTitle || undefined}
      introSteps={copy.steps.length ? [...copy.steps] : undefined}
      introNote={copy.note}
      fieldLabels={fieldLabels}
    />
  );
}
