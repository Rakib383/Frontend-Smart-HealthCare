
import ResetPasswordForm from "@/components/modules/Auth/ResetPasswordForm"

interface ResetPasswordPageProps {
  searchParams: Promise<{ email?: string | string[]; sent?: string | string[] }>
}

const ResetPasswordPage = async ({ searchParams }: ResetPasswordPageProps) => {
  const params = await searchParams
  const email = Array.isArray(params.email) ? params.email[0] : params.email
  const sent = Array.isArray(params.sent) ? params.sent[0] : params.sent

  return <ResetPasswordForm initialEmail={email ?? ""} initialCodeSent={sent === "1"} />
}

export default ResetPasswordPage
