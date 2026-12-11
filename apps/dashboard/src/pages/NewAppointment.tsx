import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBusiness } from "../context/BusinessContext";
import { apiRequest } from "../lib/api";
import { getEmployees } from "../lib/employee.api";
import { getServices } from "../lib/service.api";
import type { Employee } from "../types/employee";
import type { Service } from "../types/service";
import "../styles/NewAppointment.css";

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

function NewAppointment() {
  const navigate = useNavigate();
  const { activeBusiness, loading: businessLoading } = useBusiness();

  const [services, setServices] = useState<Service[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);

  const [serviceId, setServiceId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (businessLoading) return;

    if (!activeBusiness) {
      setServices([]);
      setEmployees([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadOptions() {
      setLoading(true);
      setError("");

      try {
        const [serviceResults, employeeResults] = await Promise.all([
          getServices(activeBusiness!.id),
          getEmployees(activeBusiness!.id),
        ]);

        if (!cancelled) {
          setServices(serviceResults.filter((service) => service.isBookable));
          setEmployees(
            employeeResults.filter(
              (employee) => employee.isActive && employee.isBookable,
            ),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load services and employees.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadOptions();

    return () => {
      cancelled = true;
    };
  }, [activeBusiness, businessLoading]);

  const eligibleEmployees = employees.filter((employee) =>
    employee.services.some((assignment) => assignment.serviceId === serviceId),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!activeBusiness) return;

    setSaving(true);
    setError("");

    try {
      const startAtIso = dateTimeInTimezoneToIso(
        startAt,
        activeBusiness.timezone,
      );

      await apiRequest(`/businesses/${activeBusiness.id}/appointments`, {
        method: "POST",
        body: JSON.stringify({
          serviceId,
          employeeId,
          startAt: startAtIso,
          customerName,
          customerEmail,
          customerPhone: customerPhone || undefined,
          notes: notes || undefined,
        }),
      });

      setCreated(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create this appointment.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (businessLoading || loading) {
    return <p>Loading appointment form…</p>;
  }

  if (!activeBusiness) {
    return <p>Select a business before creating an appointment.</p>;
  }

  if (created) {
    return (
      <main className="new-appointment-page">
        <section className="new-appointment-card">
          <h1>Appointment created</h1>
          <p>The appointment has been added to your business.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => navigate("/calendar")}
          >
            View calendar
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="new-appointment-page">
      <header className="new-appointment-header">
        <div>
          <h1>New appointment</h1>
          <p>Create an appointment for {activeBusiness.name}.</p>
        </div>
        <Link to="/appointments" className="new-appointment-back">
          Back to requests
        </Link>
      </header>

      <form className="new-appointment-card" onSubmit={handleSubmit}>
        <label>
          Service
          <select
            value={serviceId}
            onChange={(event) => {
              setServiceId(event.target.value);
              setEmployeeId("");
            }}
            required
          >
            <option value="">Choose a service</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} · {service.durationMinutes} min
              </option>
            ))}
          </select>
        </label>

        <label>
          Employee
          <select
            value={employeeId}
            onChange={(event) => setEmployeeId(event.target.value)}
            required
            disabled={!serviceId}
          >
            <option value="">Choose an employee</option>
            {eligibleEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.firstName} {employee.lastName}
              </option>
            ))}
          </select>
          {serviceId && eligibleEmployees.length === 0 && (
            <small>
              No active bookable employees are assigned to this service.
            </small>
          )}
        </label>

        <label>
          Date and time ({activeBusiness.timezone})
          <input
            type="datetime-local"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
            required
          />
        </label>

        <label>
          Customer name
          <input
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            maxLength={150}
            required
          />
        </label>

        <label>
          Customer email
          <input
            type="email"
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            maxLength={255}
            required
          />
        </label>

        <label>
          Customer phone <span>(optional)</span>
          <input
            type="tel"
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
            maxLength={30}
          />
        </label>

        <label>
          Notes <span>(optional)</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
            rows={4}
          />
        </label>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="button button-primary"
          disabled={saving || eligibleEmployees.length === 0}
        >
          {saving ? "Creating…" : "Create appointment"}
        </button>
      </form>
    </main>
  );
}

export default NewAppointment;
