import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "./App.css";

const API_BASE = `${(
  import.meta.env.VITE_API_URL ?? "http://localhost:5000/api"
).replace(/\/$/, "")}/public`;

type Service = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
};

type Business = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  allowCustomerToChooseEmployee: boolean;
  timezone: string;
  services: Service[];
};
type EmployeeOption = {
  id: string;
  name: string;
};
type Slot = {
  employeeId: string;
  employeeName: string;
  startAt: string;
  endAt: string;
  isAvailable: boolean;
};

type Booking = {
  id: string;
  startAt: string;
  endAt: string;
};

type ManagedAppointment = {
  id: string;
  businessId: string;
  serviceId: string;
  employeeId: string | null;
  startAt: string;
  endAt: string;
  serviceNameSnapshot: string;
  durationMinutesSnapshot: number;
  priceSnapshot: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  notes: string | null;
  status: string;
  source: string;
  business: {
    name: string;
    slug: string;
    timezone: string;
  };
  employee: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
};

async function readData<T>(response: Response): Promise<T> {
  const payload = await response.json();

  if (!response.ok || payload.status !== "success") {
    throw new Error(payload.message ?? "Something went wrong");
  }

  return payload.data as T;
}

function dateInTimezone(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function timeInTimezone(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function App() {
  const slug = window.location.pathname.split("/").filter(Boolean).at(-1) ?? "";
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [allEmployees, setAllEmployees] = useState<EmployeeOption[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [guestToken, setGuestToken] = useState("");
  const [loadingBusiness, setLoadingBusiness] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showManagement, setShowManagement] = useState(false);
  const [managementToken, setManagementToken] = useState("");
  const [managedAppointment, setManagedAppointment] =
    useState<ManagedAppointment | null>(null);
  const [managementLoading, setManagementLoading] = useState(false);
  const [managementAction, setManagementAction] = useState(false);
  const [managementError, setManagementError] = useState("");
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<Slot[]>([]);
  const [selectedRescheduleSlot, setSelectedRescheduleSlot] =
    useState<Slot | null>(null);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);
  useEffect(() => {
    setSelectedEmployeeId("");
  }, [serviceId]);
  useEffect(() => {
    if (!slug) {
      setError("Open a booking link that includes the business name.");
      setLoadingBusiness(false);
      return;
    }

    fetch(`${API_BASE}/businesses/${encodeURIComponent(slug)}`, {
      credentials: "omit",
    })
      .then((response) => readData<Business>(response))
      .then((data) => {
        setBusiness(data);
        setServiceId(data.services[0]?.id ?? "");
        setDate(dateInTimezone(data.timezone));
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load this booking page",
        );
      })
      .finally(() => setLoadingBusiness(false));
  }, [slug]);

  useEffect(() => {
    if (!business || !serviceId || !date) return;

    const controller = new AbortController();
    const query = new URLSearchParams({ serviceId, date });

    if (business.allowCustomerToChooseEmployee && selectedEmployeeId) {
      query.set("employeeId", selectedEmployeeId);
    }
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    setError("");

    fetch(
      `${API_BASE}/businesses/${encodeURIComponent(slug)}/availability?${query}`,
      {
        credentials: "omit",
        signal: controller.signal,
      },
    )
      .then((response) => readData<Slot[]>(response))
      .then((data) => {
        setSlots(data);

        if (business.allowCustomerToChooseEmployee) {
          if (!selectedEmployeeId) {
            const uniqueEmployees = Array.from(
              new Map(
                data.map((slot) => [
                  slot.employeeId,
                  { id: slot.employeeId, name: slot.employeeName },
                ]),
              ).values(),
            );

            setAllEmployees(uniqueEmployees);
          } else if (
            !data.some((slot) => slot.employeeId === selectedEmployeeId)
          ) {
            setSelectedEmployeeId("");
          }
        } else {
          setAllEmployees([]);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingSlots(false);
        }
      });

    return () => controller.abort();
  }, [business, date, serviceId, slug, selectedEmployeeId]);

  useEffect(() => {
    if (!managedAppointment || !showReschedule || !rescheduleDate) return;

    if (!managedAppointment.employeeId) {
      setRescheduleSlots([]);
      setManagementError(
        "The business needs to assign an employee before this appointment can be rescheduled.",
      );
      return;
    }

    const controller = new AbortController();
    const query = new URLSearchParams({
      serviceId: managedAppointment.serviceId,
      employeeId: managedAppointment.employeeId,
      date: rescheduleDate,
    });

    setLoadingRescheduleSlots(true);
    setRescheduleSlots([]);
    setSelectedRescheduleSlot(null);
    setManagementError("");

    fetch(
      `${API_BASE}/businesses/${encodeURIComponent(managedAppointment.business.slug)}/availability?${query}`,
      { credentials: "omit", signal: controller.signal },
    )
      .then((response) => readData<Slot[]>(response))
      .then(setRescheduleSlots)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== "AbortError") {
          setManagementError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRescheduleSlots(false);
      });

    return () => controller.abort();
  }, [managedAppointment, rescheduleDate, showReschedule]);

  async function lookupManagedAppointment(token: string) {
    setManagementLoading(true);
    setManagementError("");
    setManagedAppointment(null);
    setShowReschedule(false);

    try {
      const response = await fetch(`${API_BASE}/appointments/manage`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
      });
      const appointment = await readData<ManagedAppointment>(response);
      setManagedAppointment(appointment);
      setManagementToken(token.trim());
      setRescheduleDate(dateInTimezone(appointment.business.timezone));
    } catch (err) {
      setManagementError(
        err instanceof Error ? err.message : "Unable to find this appointment.",
      );
    } finally {
      setManagementLoading(false);
    }
  }

  async function handleManagementLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await lookupManagedAppointment(managementToken);
  }

  async function cancelManagedAppointment() {
    if (!managedAppointment) return;
    if (!window.confirm("Cancel this appointment?")) return;

    setManagementAction(true);
    setManagementError("");
    try {
      const response = await fetch(`${API_BASE}/appointments/manage/cancel`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: managementToken }),
      });
      const updated = await readData<Partial<ManagedAppointment>>(response);
      setManagedAppointment({ ...managedAppointment, ...updated });
      setShowReschedule(false);
    } catch (err) {
      setManagementError(
        err instanceof Error
          ? err.message
          : "Unable to cancel this appointment.",
      );
    } finally {
      setManagementAction(false);
    }
  }

  async function rescheduleManagedAppointment() {
    if (!managedAppointment || !selectedRescheduleSlot) return;

    setManagementAction(true);
    setManagementError("");
    try {
      const response = await fetch(
        `${API_BASE}/appointments/manage/reschedule`,
        {
          method: "POST",
          credentials: "omit",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: managementToken,
            startAt: selectedRescheduleSlot.startAt,
          }),
        },
      );
      const updated = await readData<Partial<ManagedAppointment>>(response);
      setManagedAppointment({ ...managedAppointment, ...updated });
      setShowReschedule(false);
      setSelectedRescheduleSlot(null);
    } catch (err) {
      setManagementError(
        err instanceof Error
          ? err.message
          : "Unable to reschedule this appointment.",
      );
    } finally {
      setManagementAction(false);
    }
  }

  async function openManagement(token: string) {
    setShowManagement(true);
    setManagementToken(token);
    await lookupManagedAppointment(token);
  }

  async function handleBookingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!business || !selectedSlot) return;

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE}/businesses/${encodeURIComponent(business.slug)}/appointments`,
        {
          method: "POST",
          credentials: "omit",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceId,
            ...(business.allowCustomerToChooseEmployee && selectedEmployeeId
              ? { employeeId: selectedEmployeeId }
              : {}),
            startAt: selectedSlot.startAt,
            customerName,
            customerEmail,
            ...(customerPhone ? { customerPhone } : {}),
            ...(notes ? { notes } : {}),
          }),
        },
      );

      const payload = await response.json();

      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Unable to create this booking");
      }

      setBooking(payload.data as Booking);
      setGuestToken(payload.guestManageToken as string);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create this booking",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingBusiness) {
    return <main className="page-message">Loading booking page…</main>;
  }

  if (!business) {
    return (
      <main className="page-message">{error || "Booking page not found."}</main>
    );
  }

  if (showManagement) {
    const appointmentCanChange =
      managedAppointment &&
      !["CANCELLED", "COMPLETED", "NO_SHOW"].includes(
        managedAppointment.status,
      );

    return (
      <main className="booking-shell">
        <header className="topbar">
          <a className="brand" href={`/${business.slug}`}>
            Timewell
          </a>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setShowManagement(false);
              setManagementError("");
            }}
          >
            Back to booking
          </button>
        </header>

        <section className="intro">
          <p className="eyebrow">Appointment self-service</p>
          <h1>Manage your appointment</h1>
          <p>Enter the private access code you received after booking.</p>
        </section>

        <section className="booking-card management-card">
          <form className="customer-form" onSubmit={handleManagementLookup}>
            <label className="field">
              <span>Appointment access code</span>
              <input
                required
                value={managementToken}
                onChange={(event) => setManagementToken(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <button
              className="submit-button"
              type="submit"
              disabled={managementLoading}
            >
              {managementLoading ? "Looking up…" : "Find appointment"}
            </button>
          </form>

          {managementError && (
            <p className="error-message" role="alert">
              {managementError}
            </p>
          )}

          {managedAppointment && (
            <section className="managed-appointment" aria-live="polite">
              <p className="eyebrow">{managedAppointment.business.name}</p>
              <h2>{managedAppointment.serviceNameSnapshot}</h2>
              <dl className="appointment-details">
                <div>
                  <dt>Date and time</dt>
                  <dd>
                    {new Intl.DateTimeFormat(undefined, {
                      timeZone: managedAppointment.business.timezone,
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(managedAppointment.startAt))}
                  </dd>
                </div>
                <div>
                  <dt>Employee</dt>
                  <dd>
                    {managedAppointment.employee
                      ? `${managedAppointment.employee.firstName} ${managedAppointment.employee.lastName}`
                      : "Not assigned yet"}
                  </dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{managedAppointment.status.replaceAll("_", " ")}</dd>
                </div>
                <div>
                  <dt>Length</dt>
                  <dd>{managedAppointment.durationMinutesSnapshot} minutes</dd>
                </div>
                <div>
                  <dt>Price</dt>
                  <dd>
                    ${Number(managedAppointment.priceSnapshot).toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt>Customer</dt>
                  <dd>{managedAppointment.customerName}</dd>
                </div>
              </dl>

              {appointmentCanChange && (
                <div className="management-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={managementAction}
                    onClick={() => {
                      setManagementError("");
                      setShowReschedule((current) => !current);
                      setRescheduleDate(
                        dateInTimezone(managedAppointment.business.timezone),
                      );
                    }}
                  >
                    {showReschedule ? "Close rescheduling" : "Reschedule"}
                  </button>
                  <button
                    className="cancel-button"
                    type="button"
                    disabled={managementAction}
                    onClick={cancelManagedAppointment}
                  >
                    {managementAction ? "Saving…" : "Cancel appointment"}
                  </button>
                </div>
              )}

              {showReschedule && appointmentCanChange && (
                <div className="reschedule-panel">
                  <label className="field date-field">
                    <span>Choose a new date</span>
                    <input
                      type="date"
                      min={dateInTimezone(managedAppointment.business.timezone)}
                      value={rescheduleDate}
                      onChange={(event) =>
                        setRescheduleDate(event.target.value)
                      }
                    />
                  </label>

                  {loadingRescheduleSlots ? (
                    <p className="empty-state">Finding available times…</p>
                  ) : rescheduleSlots.length > 0 ? (
                    <div className="slot-list">
                      {rescheduleSlots.map((slot) => (
                        <button
                          className={`slot-option ${selectedRescheduleSlot?.startAt === slot.startAt ? "selected" : ""} ${slot.isAvailable ? "" : "unavailable"}`}
                          key={`${slot.employeeId}-${slot.startAt}`}
                          type="button"
                          disabled={!slot.isAvailable}
                          onClick={() => setSelectedRescheduleSlot(slot)}
                        >
                          {timeInTimezone(
                            slot.startAt,
                            managedAppointment.business.timezone,
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="empty-state">
                      No available times for this date. Try another date.
                    </p>
                  )}

                  <button
                    className="submit-button"
                    type="button"
                    disabled={!selectedRescheduleSlot || managementAction}
                    onClick={rescheduleManagedAppointment}
                  >
                    {managementAction ? "Saving…" : "Save new time"}
                  </button>
                </div>
              )}
            </section>
          )}
        </section>
      </main>
    );
  }

  if (booking) {
    return (
      <main className="booking-shell">
        <header className="topbar">
          <a className="brand" href={`/${business.slug}`}>
            Timewell
          </a>
        </header>
        <section className="confirmation">
          <div className="success-mark" aria-hidden="true">
            ✓
          </div>
          <p className="eyebrow">Request received</p>
          <h1>The business will confirm your appointment.</h1>
          <p>
            Your appointment with {business.name} was requested for{" "}
            {timeInTimezone(booking.startAt, business.timezone)}.
          </p>
          <p className="confirmation-id">Appointment: {booking.id}</p>
          <details>
            <summary>Show your appointment access code</summary>
            <code className="token">{guestToken}</code>
            <p className="helper">
              Keep this code private. It will be used for appointment
              management.
            </p>
          </details>
          <button
            className="secondary-button confirmation-manage"
            type="button"
            onClick={() => void openManagement(guestToken)}
          >
            Manage this appointment
          </button>
        </section>
      </main>
    );
  }

  const selectedService = business.services.find(
    (service) => service.id === serviceId,
  );
  const displayedSlots =
    business.allowCustomerToChooseEmployee && selectedEmployeeId
      ? slots
      : Object.values(
          slots.reduce<Record<string, Slot>>((grouped, slot) => {
            const existing = grouped[slot.startAt];

            // For "No preference", keep the time available if any employee can take it.
            if (!existing || (slot.isAvailable && !existing.isAvailable)) {
              grouped[slot.startAt] = slot;
            }

            return grouped;
          }, {}),
        );
  return (
    <main className="booking-shell">
      <header className="topbar">
        <a className="brand" href={`/${business.slug}`}>
          Timewell
        </a>
        <button
          className="text-button"
          type="button"
          onClick={() => {
            setManagementToken("");
            setManagedAppointment(null);
            setManagementError("");
            setShowManagement(true);
          }}
        >
          Manage an appointment
        </button>
      </header>

      <section className="intro">
        <p className="eyebrow">Welcome</p>
        <h1>{business.name}</h1>
        <p>
          {business.description ||
            "Choose a service and a time that works for you."}
        </p>
      </section>

      <section className="booking-card">
        <div className="section-heading">
          <span className="step-number">1</span>
          <div>
            <h2>Choose a service</h2>
            <p>Select the service you’d like to book.</p>
          </div>
        </div>

        {business.services.length === 0 ? (
          <p className="empty-state">
            There are no services available to book right now.
          </p>
        ) : (
          <div className="service-list">
            {business.services.map((service) => (
              <button
                className={`service-option ${serviceId === service.id ? "selected" : ""}`}
                key={service.id}
                type="button"
                onClick={() => setServiceId(service.id)}
                aria-pressed={serviceId === service.id}
              >
                <span>
                  <strong>{service.name}</strong>
                  <small>
                    {service.description ||
                      `${service.durationMinutes} minutes`}
                  </small>
                </span>
                <span className="service-price">
                  ${service.price.toFixed(2)}
                  <small>{service.durationMinutes} min</small>
                </span>
              </button>
            ))}
          </div>
        )}
        {business.allowCustomerToChooseEmployee && (
          <label className="field employee-field">
            <span>Employee preference</span>
            <select
              value={selectedEmployeeId}
              onChange={(event) => setSelectedEmployeeId(event.target.value)}
            >
              <option value="">No preference</option>
              {allEmployees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="section-heading date-heading">
          <span className="step-number">2</span>
          <div>
            <h2>Choose a date and time</h2>
            <p>Times shown in {business.timezone}.</p>
          </div>
        </div>

        <label className="field date-field">
          <span>Date</span>
          <input
            type="date"
            value={date}
            min={dateInTimezone(business.timezone)}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>

        {loadingSlots ? (
          <p className="empty-state">Finding available times…</p>
        ) : slots.length > 0 ? (
          <div className="slot-list">
            {displayedSlots.map((slot) => (
              <button
                className={`slot-option ${selectedSlot === slot ? "selected" : ""} ${
                  slot.isAvailable ? "" : "unavailable"
                }`}
                key={`${slot.employeeId}-${slot.startAt}`}
                type="button"
                disabled={!slot.isAvailable}
                onClick={() => setSelectedSlot(slot)}
                aria-pressed={selectedSlot === slot}
              >
                {timeInTimezone(slot.startAt, business.timezone)}
                {business.allowCustomerToChooseEmployee &&
                  selectedEmployeeId && <small>{slot.employeeName}</small>}{" "}
              </button>
            ))}
          </div>
        ) : (
          <p className="empty-state">
            No available times for this date. Try another date.
          </p>
        )}

        {selectedSlot && selectedService && (
          <>
            <div className="section-heading details-heading">
              <span className="step-number">3</span>
              <div>
                <h2>Your details</h2>
                <p>
                  {selectedService.name}
                  {business.allowCustomerToChooseEmployee && selectedEmployeeId
                    ? ` with ${selectedSlot.employeeName}`
                    : ""}{" "}
                  at {timeInTimezone(selectedSlot.startAt, business.timezone)}.
                </p>
              </div>
            </div>

            <form className="customer-form" onSubmit={handleBookingSubmit}>
              <label className="field">
                <span>Your name</span>
                <input
                  required
                  maxLength={150}
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  autoComplete="name"
                />
              </label>

              <label className="field">
                <span>Email</span>
                <input
                  required
                  type="email"
                  maxLength={255}
                  value={customerEmail}
                  onChange={(event) => setCustomerEmail(event.target.value)}
                  autoComplete="email"
                />
              </label>

              <label className="field">
                <span>Phone (optional)</span>
                <input
                  maxLength={30}
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  autoComplete="tel"
                />
              </label>

              <label className="field">
                <span>Notes (optional)</span>
                <textarea
                  maxLength={2000}
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>

              {error && (
                <p className="error-message" role="alert">
                  {error}
                </p>
              )}

              <button
                className="submit-button"
                type="submit"
                disabled={submitting}
              >
                {submitting ? "Booking…" : "Confirm booking"}
              </button>
            </form>
          </>
        )}

        {error && !selectedSlot && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="page-footer">
        Powered by <strong>Timewell</strong>
      </footer>
    </main>
  );
}

export default App;
