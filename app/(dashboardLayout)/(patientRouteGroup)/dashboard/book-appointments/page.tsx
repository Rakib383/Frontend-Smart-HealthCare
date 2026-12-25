import BookAppointment from "@/components/modules/Patient/Appointments/BookAppointment"
import { getUserInfo } from "@/services/auth.services"

interface BookAppointmentsPageProps {
  searchParams: Promise<{
    doctorId?: string | string[]
    scheduleId?: string | string[]
  }>
}

const BookAppointmentsPage = async ({ searchParams }: BookAppointmentsPageProps) => {
  
  const [params, userInfo] = await Promise.all([searchParams, getUserInfo()])
  const doctorId = typeof params.doctorId === "string" ? params.doctorId : ""
  const scheduleId = typeof params.scheduleId === "string" ? params.scheduleId : ""
  const currentUserId = typeof userInfo?.id === "string" ? userInfo.id : ""

  return (
    <BookAppointment
      initialDoctorId={doctorId}
      initialScheduleId={scheduleId}
      currentUserId={currentUserId}
    />
  )
}

export default BookAppointmentsPage