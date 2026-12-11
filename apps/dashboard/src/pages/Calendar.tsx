import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { useBusiness } from "../context/BusinessContext";
import { apiRequest } from "../lib/api";
import { getEmployees } from "../lib/employee.api";
import { getEmployeeAvailability } from "../lib/availability.api";
import { getEmployeeAvailabilityExceptions } from "../lib/availability-exception.api";
import type { Employee } from "../types/employee";
import type { EmployeeAvailability } from "../types/availability";
import type { AvailabilityException } from "../types/availability-exception";
import "../styles/Calendar.css";

type Appointment = {
  id: string;
  serviceId: string;
  employeeId: string | null;
  employeeSelectedByCustomer: boolean;
  startAt: string;
  endAt: string;
  durationMinutesSnapshot: number;
  bufferBeforeMinutesSnapshot: number;
  bufferAfterMinutesSnapshot: number;
  priceSnapshot: string | number;
  status:
    | "PENDING"
    | "CONFIRMED"
    | "CHECKED_IN"
    | "COMPLETED"
    | "CANCELLED"
    | "NO_SHOW";
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  notes: string | null;
  serviceNameSnapshot: string;
  source: "CUSTOMER" | "STAFF";
  createdAt: string;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
};

type WorkInterval = {
  startTime: string;
  endTime: string;
};

function dateInTimezone(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function changeDate(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);

  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function minutesFromTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesInTimezone(value: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));

  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return get("hour") * 60 + get("minute");
}

function formatTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function dateTimeInputInTimezone(value: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function dateTimeInTimezoneToIso(value: string, timezone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);

  if (!match) {
    throw new Error("Enter a valid appointment date and time.");
  }

  const [, year, month, day, hour, minute] = match;
  const targetUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  );

  let guess = targetUtc;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));

    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);

    const representedUtc = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour"),
      get("minute"),
    );
    const adjustment = targetUtc - representedUtc;

    if (adjustment === 0) {
      return new Date(guess).toISOString();
    }

    guess += adjustment;
  }

  throw new Error("That local time is invalid because of a timezone change.");
}

function dateInTimezoneForInstant(value: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function Calendar() {
  const { activeBusiness, loading: businessLoading } = useBusiness();

  const [date, setDate] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [workByEmployee, setWorkByEmployee] = useState<
    Record<string, WorkInterval[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedAppointment, setSelectedAppointment] =
    useState<Appointment | null>(null);
  const [editingAppointment, setEditingAppointment] = useState(false);
  const [editStartAt, setEditStartAt] = useState("");
  const [confirmingCancellation, setConfirmingCancellation] = useState(false);
  const [savingAppointment, setSavingAppointment] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    if (activeBusiness && !date) {
      setDate(dateInTimezone(activeBusiness.timezone));
    }
  }, [activeBusiness, date]);

  useEffect(() => {
    if (businessLoading) return;

    if (!activeBusiness) {
      setEmployees([]);
      setAppointments([]);
      setWorkByEmployee({});
      setLoading(false);
      return;
    }

    if (!date) return;

    const businessId = activeBusiness.id;
    let cancelled = false;

    async function loadDay() {
      setLoading(true);
      setError("");

      try {
        const [employeeResults, appointmentResult] = await Promise.all([
          getEmployees(businessId),
          apiRequest(`/businesses/${businessId}/appointments?date=${date}`),
        ]);

        const activeEmployees = employeeResults.filter(
          (employee) => employee.isActive,
        );

        const dayOfWeek = new Date(`${date}T12:00:00.000Z`).getUTCDay();

        const scheduleResults = await Promise.all(
          activeEmployees.map(async (employee) => {
            const [weeklyHours, exceptions] = await Promise.all([
              getEmployeeAvailability(businessId, employee.id),
              getEmployeeAvailabilityExceptions(businessId, employee.id),
            ]);

            const dateExceptions = exceptions.filter(
              (exception: AvailabilityException) =>
                exception.date.slice(0, 10) === date,
            );

            const closed = dateExceptions.some(
              (exception) => exception.type === "CLOSED",
            );

            const customHours = dateExceptions
              .filter(
                (exception) =>
                  exception.type === "CUSTOM_HOURS" &&
                  exception.startTime &&
                  exception.endTime,
              )
              .map((exception) => ({
                startTime: exception.startTime!,
                endTime: exception.endTime!,
              }));

            const intervals: WorkInterval[] = closed
              ? []
              : customHours.length > 0
                ? customHours
                : weeklyHours
                    .filter(
                      (interval: EmployeeAvailability) =>
                        interval.dayOfWeek === dayOfWeek,
                    )
                    .map((interval) => ({
                      startTime: interval.startTime,
                      endTime: interval.endTime,
                    }));

            return [employee.id, intervals] as const;
          }),
        );

        if (!cancelled) {
          setEmployees(activeEmployees);
          setWorkByEmployee(Object.fromEntries(scheduleResults));
          setAppointments(
            (appointmentResult.data as Appointment[]).filter(
              (appointment) =>
                appointment.status === "PENDING" ||
                appointment.status === "CONFIRMED" ||
                appointment.status === "CHECKED_IN",
            ),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load this day.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadDay();

    return () => {
      cancelled = true;
    };
  }, [activeBusiness, businessLoading, date]);

  function openAppointment(appointment: Appointment) {
    if (!activeBusiness) return;
    setSelectedAppointment(appointment);
    setEditingAppointment(false);
    setConfirmingCancellation(false);
    setModalError("");
    setEditStartAt(
      dateTimeInputInTimezone(appointment.startAt, activeBusiness.timezone),
    );
  }

  function closeAppointmentModal() {
    if (savingAppointment) return;
    setSelectedAppointment(null);
    setEditingAppointment(false);
    setConfirmingCancellation(false);
    setModalError("");
  }

  async function saveAppointmentEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeBusiness || !selectedAppointment) return;

    setSavingAppointment(true);
    setModalError("");

    try {
      const startAt = dateTimeInTimezoneToIso(
        editStartAt,
        activeBusiness.timezone,
      );

      await apiRequest(
        `/businesses/${activeBusiness.id}/appointments/${selectedAppointment.id}/reschedule`,
        {
          method: "PUT",
          body: JSON.stringify({ startAt }),
        },
      );

      const updatedAppointment: Appointment = {
        ...selectedAppointment,
        startAt,
        endAt: new Date(
          new Date(startAt).getTime() +
            selectedAppointment.durationMinutesSnapshot * 60_000,
        ).toISOString(),
      };
      const newDate = dateInTimezoneForInstant(
        startAt,
        activeBusiness.timezone,
      );

      if (newDate !== date) {
        setAppointments((current) =>
          current.filter(
            (appointment) => appointment.id !== selectedAppointment.id,
          ),
        );
        setDate(newDate);
        closeAppointmentModal();
      } else {
        setAppointments((current) =>
          current.map((appointment) =>
            appointment.id === selectedAppointment.id
              ? updatedAppointment
              : appointment,
          ),
        );
        setSelectedAppointment(updatedAppointment);
        setEditingAppointment(false);
      }
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : "Could not update this appointment.",
      );
    } finally {
      setSavingAppointment(false);
    }
  }

  async function cancelSelectedAppointment() {
    if (!activeBusiness || !selectedAppointment) return;

    setSavingAppointment(true);
    setModalError("");

    try {
      await apiRequest(
        `/businesses/${activeBusiness.id}/appointments/${selectedAppointment.id}`,
        { method: "DELETE" },
      );

      setAppointments((current) =>
        current.filter(
          (appointment) => appointment.id !== selectedAppointment.id,
        ),
      );
      setSelectedAppointment(null);
      setConfirmingCancellation(false);
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : "Could not cancel this appointment.",
      );
    } finally {
      setSavingAppointment(false);
    }
  }

  if (businessLoading || loading) {
    return <p>Loading calendar…</p>;
  }

  if (!activeBusiness) {
    return <p>Select a business to view its calendar.</p>;
  }

  const scheduleAppointments = appointments.filter(
    (appointment) => appointment.employeeId !== null,
  );

  const timeValues = [
    ...employees.flatMap((employee) =>
      (workByEmployee[employee.id] ?? []).flatMap((interval) => [
        minutesFromTime(interval.startTime),
        minutesFromTime(interval.endTime),
      ]),
    ),
    ...scheduleAppointments.flatMap((appointment) => [
      minutesInTimezone(appointment.startAt, activeBusiness.timezone),
      minutesInTimezone(appointment.endAt, activeBusiness.timezone),
    ]),
  ];

  const gridStart =
    timeValues.length > 0
      ? Math.floor(Math.min(...timeValues) / 60) * 60
      : 8 * 60;

  const gridEnd =
    timeValues.length > 0
      ? Math.ceil(Math.max(...timeValues) / 60) * 60
      : 18 * 60;

  const safeGridEnd = gridEnd > gridStart ? gridEnd : gridStart + 60;
  const pixelsPerMinute = 1.2;
  const gridHeight = (safeGridEnd - gridStart) * pixelsPerMinute;

  const hourMarks: number[] = [];
  for (let minute = gridStart; minute <= safeGridEnd; minute += 60) {
    hourMarks.push(minute);
  }

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));

  return (
    <main className="calendar-page">
      <header className="calendar-header">
        <div>
          <h1>Calendar</h1>
          <p>
            {dateLabel} · {activeBusiness.name}
          </p>
        </div>

        <div className="calendar-controls">
          <button
            style={{ fontWeight: 400 }}
            type="button"
            onClick={() => setDate(changeDate(date, -1))}
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => setDate(dateInTimezone(activeBusiness.timezone))}
          >
            Today
          </button>
          <button
            style={{ fontWeight: 400 }}
            type="button"
            onClick={() => setDate(changeDate(date, 1))}
          >
            Next
          </button>
          <input
            aria-label="Choose calendar date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
      </header>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      <div className="calendar-legend">
        <span>
          <i className="legend-confirmed" /> Confirmed appointment
        </span>
        <span>
          <i className="legend-pending" /> Appointment request
        </span>
      </div>

      <div className="calendar-scroll">
        <div
          className="calendar-grid"
          style={{
            gridTemplateColumns: `76px repeat(${Math.max(employees.length, 1)}, minmax(220px, 1fr))`,
          }}
        >
          <div className="calendar-corner" />
          {employees.length === 0 ? (
            <div className="calendar-employee-heading">No active employees</div>
          ) : (
            employees.map((employee) => (
              <div className="calendar-employee-heading" key={employee.id}>
                {employee.firstName} {employee.lastName}
              </div>
            ))
          )}

          {employees.map((employee) => (
            <div className="calendar-employee-heading" key={employee.id}>
              {employee.firstName} {employee.lastName}
            </div>
          ))}

          <div className="calendar-time-axis" style={{ height: gridHeight }}>
            {hourMarks.map((minute) => (
              <div
                className="calendar-time-label"
                key={minute}
                style={{
                  top: (minute - gridStart) * pixelsPerMinute,
                }}
              >
                {`${String(Math.floor(minute / 60)).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>
          {employees.length === 0 && (
            <div className="calendar-lane" style={{ height: gridHeight }}>
              {hourMarks.map((minute) => (
                <div
                  className="calendar-hour-line"
                  key={minute}
                  style={{
                    top: (minute - gridStart) * pixelsPerMinute,
                  }}
                />
              ))}
              <p className="calendar-empty">
                <Link
                  to="/employees"
                  style={{
                    textDecoration: "underline",
                    color: "var(--color-primary)",
                    fontWeight: "600",
                  }}
                >
                  Add
                </Link>{" "}
                an active employee to see their schedule here.
              </p>
            </div>
          )}
          {employees.map((employee) => {
            const employeeAppointments = scheduleAppointments.filter(
              (appointment) => appointment.employeeId === employee.id,
            );
            const intervals = workByEmployee[employee.id] ?? [];

            return (
              <div
                className="calendar-lane"
                key={employee.id}
                style={{ height: gridHeight }}
              >
                {hourMarks.map((minute) => (
                  <div
                    className="calendar-hour-line"
                    key={minute}
                    style={{
                      top: (minute - gridStart) * pixelsPerMinute,
                    }}
                  />
                ))}

                {intervals.map((interval, index) => {
                  const start = minutesFromTime(interval.startTime);
                  const end = minutesFromTime(interval.endTime);

                  return (
                    <div
                      className="calendar-work-window"
                      key={`${employee.id}-work-${index}`}
                      style={{
                        top: (start - gridStart) * pixelsPerMinute,
                        height: (end - start) * pixelsPerMinute,
                      }}
                    />
                  );
                })}

                {employeeAppointments.map((appointment) => {
                  const start = minutesInTimezone(
                    appointment.startAt,
                    activeBusiness.timezone,
                  );
                  const end = minutesInTimezone(
                    appointment.endAt,
                    activeBusiness.timezone,
                  );

                  return (
                    <button
                      type="button"
                      className={`calendar-booking status-${appointment.status.toLowerCase()}`}
                      key={appointment.id}
                      title={`${appointment.serviceNameSnapshot} · ${appointment.customerName}`}
                      onClick={() => openAppointment(appointment)}
                      aria-label={`View ${appointment.serviceNameSnapshot} appointment for ${appointment.customerName}`}
                      style={{
                        top: (start - gridStart) * pixelsPerMinute,
                        height: Math.max(34, (end - start) * pixelsPerMinute),
                      }}
                    >
                      <strong>{appointment.serviceNameSnapshot}</strong>
                      <span>{appointment.customerName}</span>
                      <small>
                        {formatTime(
                          appointment.startAt,
                          activeBusiness.timezone,
                        )}
                      </small>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {selectedAppointment && (
        <div
          className="calendar-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAppointmentModal();
            }
          }}
        >
          <section
            className="calendar-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-modal-title"
          >
            <header className="calendar-modal-header">
              <div>
                <p className="calendar-modal-eyebrow">
                  {selectedAppointment.status.replaceAll("_", " ")}
                </p>
                <h2 id="calendar-modal-title">
                  {editingAppointment
                    ? "Edit appointment"
                    : "Appointment details"}
                </h2>
                <p>{selectedAppointment.serviceNameSnapshot}</p>
              </div>
              <button
                className="calendar-modal-close"
                type="button"
                onClick={closeAppointmentModal}
                aria-label="Close appointment details"
              >
                <X size={20} />
              </button>
            </header>

            <div className="calendar-modal-body">
              {editingAppointment ? (
                <form
                  className="calendar-edit-form"
                  onSubmit={saveAppointmentEdit}
                >
                  <label>
                    <span>
                      Appointment date and time ({activeBusiness.timezone})
                    </span>
                    <input
                      required
                      type="datetime-local"
                      min={dateTimeInputInTimezone(
                        new Date().toISOString(),
                        activeBusiness.timezone,
                      )}
                      value={editStartAt}
                      onChange={(event) => setEditStartAt(event.target.value)}
                    />
                  </label>

                  <p className="calendar-edit-note">
                    Duration stays {selectedAppointment.durationMinutesSnapshot}{" "}
                    minutes.
                  </p>

                  {modalError && (
                    <p className="error-message" role="alert">
                      {modalError}
                    </p>
                  )}

                  <div className="calendar-modal-actions">
                    <button
                      type="button"
                      className="calendar-secondary-button"
                      disabled={savingAppointment}
                      onClick={() => {
                        setEditingAppointment(false);
                        setModalError("");
                      }}
                    >
                      Back
                    </button>
                    <button type="submit" disabled={savingAppointment}>
                      {savingAppointment ? "Saving…" : "Save changes"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <dl className="calendar-appointment-details">
                    <div>
                      <dt>Date and time</dt>
                      <dd>
                        {formatDateTime(
                          selectedAppointment.startAt,
                          activeBusiness.timezone,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Duration</dt>
                      <dd>
                        {selectedAppointment.durationMinutesSnapshot} minutes
                      </dd>
                    </div>
                    <div>
                      <dt>Employee</dt>
                      <dd>
                        {selectedAppointment.employee
                          ? `${selectedAppointment.employee.firstName} ${selectedAppointment.employee.lastName}`
                          : "Unassigned"}
                      </dd>
                    </div>
                    <div>
                      <dt>Customer</dt>
                      <dd>{selectedAppointment.customerName}</dd>
                    </div>
                    <div>
                      <dt>Email</dt>
                      <dd>{selectedAppointment.customerEmail}</dd>
                    </div>
                    <div>
                      <dt>Phone</dt>
                      <dd>
                        {selectedAppointment.customerPhone || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt>Price</dt>
                      <dd>
                        {new Intl.NumberFormat(undefined, {
                          style: "currency",
                          currency: "USD",
                        }).format(Number(selectedAppointment.priceSnapshot))}
                      </dd>
                    </div>
                    <div>
                      <dt>Booked by</dt>
                      <dd>
                        {selectedAppointment.source === "CUSTOMER"
                          ? "Customer"
                          : "Staff"}
                      </dd>
                    </div>
                    <div className="calendar-detail-wide">
                      <dt>Notes</dt>
                      <dd>{selectedAppointment.notes || "No notes"}</dd>
                    </div>
                  </dl>

                  {modalError && (
                    <p className="error-message" role="alert">
                      {modalError}
                    </p>
                  )}

                  {confirmingCancellation ? (
                    <div className="calendar-cancel-confirmation">
                      <p>
                        Cancel this appointment? This will release its time.
                      </p>
                      <div className="calendar-modal-actions">
                        <button
                          type="button"
                          className="calendar-secondary-button"
                          disabled={savingAppointment}
                          onClick={() => setConfirmingCancellation(false)}
                        >
                          Keep appointment
                        </button>
                        <button
                          type="button"
                          className="calendar-danger-button"
                          disabled={savingAppointment}
                          onClick={() => void cancelSelectedAppointment()}
                        >
                          {savingAppointment
                            ? "Cancelling…"
                            : "Confirm cancellation"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="calendar-modal-actions">
                      <button
                        type="button"
                        className="calendar-secondary-button"
                        onClick={() => {
                          setEditStartAt(
                            dateTimeInputInTimezone(
                              selectedAppointment.startAt,
                              activeBusiness.timezone,
                            ),
                          );
                          setEditingAppointment(true);
                          setModalError("");
                        }}
                      >
                        Edit appointment
                      </button>
                      <button
                        type="button"
                        className="calendar-danger-button"
                        onClick={() => {
                          setConfirmingCancellation(true);
                          setModalError("");
                        }}
                      >
                        Cancel appointment
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default Calendar;
