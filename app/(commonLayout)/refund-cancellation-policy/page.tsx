import type { Metadata } from "next"
import PublicPolicyPage from "@/components/modules/home/PublicPolicyPage"

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description: "Healora's appointment refund and cancellation policy draft.",
}

const RefundCancellationPolicyPage = () => (
  <PublicPolicyPage
    title="Refund & Cancellation Policy"
    summary="This draft explains how to request an appointment cancellation and how refund requests are reviewed."
    sections={[
      {
        heading: "Canceling an appointment",
        content:
          "Contact Healora as early as possible if you need to cancel. The current patient My Appointments screen does not have a cancellation control, so a request is not complete until Healora confirms the appointment status. Doctors can cancel scheduled appointments.",
      },
      {
        heading: "Unpaid appointments and canceled checkout",
        content:
          "If you leave Stripe checkout before paying, the appointment remains listed as unpaid in My Appointments and you can try paying again there. Unpaid appointments become eligible for automatic cancellation after 30 minutes; the cleanup runs periodically, so the status may update later.",
      },
      {
        heading: "Refund requests",
        content:
          "Refund requests are reviewed individually. Healora does not currently offer an automatic refund request flow, and this draft does not promise refund eligibility, a refund amount, or a processing deadline. Contact Healora using the public contact details with your appointment information. Do not assume that canceling an appointment or leaving checkout automatically issues a refund.",
      },
      {
        heading: "Doctor cancellations and missed appointments",
        content:
          "If a doctor cancels an appointment or you miss a visit, contact Healora promptly to ask about rescheduling or a refund review. The current platform does not promise an automatic refund or specify a no-show refund rule.",
      },
    ]}
  />
)

export default RefundCancellationPolicyPage
