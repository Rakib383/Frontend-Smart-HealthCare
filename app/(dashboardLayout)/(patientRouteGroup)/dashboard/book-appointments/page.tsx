import BookAppointment from "@/components/modules/Patient/Appointments/BookAppointment"

interface BookAppointmentsPageProps {
  searchParams: Promise<{
    doctorId?: string | string[]
    scheduleId?: string | string[]
  }>
}

const BookAppointmentsPage = async ({ searchParams }: BookAppointmentsPageProps) => {
  const params = await searchParams
  const doctorId = typeof params.doctorId === "string" ? params.doctorId : ""
  const scheduleId = typeof params.scheduleId === "string" ? params.scheduleId : ""

  return (
    <BookAppointment
      initialDoctorId={doctorId}
      initialScheduleId={scheduleId}
    />
  )
}

export default BookAppointmentsPage