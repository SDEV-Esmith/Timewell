import { useEffect, useMemo, useState } from "react";
import { useBusiness } from "../context/BusinessContext";
import { apiRequest } from "../lib/api";
import "../styles/Customers.css";

type AppointmentRecord = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  startAt: string;
  endAt: string;
  serviceNameSnapshot: string;
  priceSnapshot: string;
  status: string;
  source: string;
  employee: {
    firstName: string;
    lastName: string;
  } | null;
};

type Customer = {
  name: string;
  email: string;
  phone: string | null;
  appointments: AppointmentRecord[];
  lastAppointmentAt: string;
};

function formatDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function Customers() {
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (businessLoading) return;

    if (!activeBusiness) {
      setAppointments([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadAppointments() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest(
          `/businesses/${activeBusiness!.id}/appointments`,
        );

        if (!cancelled) {
          setAppointments(result.data as AppointmentRecord[]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load customers.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadAppointments();

    return () => {
      cancelled = true;
    };
  }, [activeBusiness, businessLoading]);

  const customers = useMemo(() => {
    const grouped = new Map<string, Customer>();

    for (const appointment of appointments) {
      const email = appointment.customerEmail.trim().toLowerCase();
      if (!email) continue;

      const current = grouped.get(email);

      if (!current) {
        grouped.set(email, {
          name: appointment.customerName,
          email,
          phone: appointment.customerPhone,
          appointments: [appointment],
          lastAppointmentAt: appointment.startAt,
        });
        continue;
      }

      current.appointments.push(appointment);

      if (
        new Date(appointment.startAt).getTime() >
        new Date(current.lastAppointmentAt).getTime()
      ) {
        current.name = appointment.customerName;
        current.lastAppointmentAt = appointment.startAt;
      }

      if (!current.phone && appointment.customerPhone) {
        current.phone = appointment.customerPhone;
      }
    }

    return Array.from(grouped.values())
      .map((customer) => ({
        ...customer,
        appointments: customer.appointments.sort(
          (a, b) =>
            new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
        ),
      }))
      .sort(
        (a, b) =>
          new Date(b.lastAppointmentAt).getTime() -
          new Date(a.lastAppointmentAt).getTime(),
      );
  }, [appointments]);

  const filteredCustomers = customers.filter((customer) => {
    const query = search.trim().toLowerCase();

    return (
      !query ||
      customer.name.toLowerCase().includes(query) ||
      customer.email.toLowerCase().includes(query) ||
      customer.phone?.toLowerCase().includes(query)
    );
  });

  if (businessLoading || loading) {
    return <p className="customers-message">Loading customers…</p>;
  }

  if (!activeBusiness) {
    return (
      <main className="customers-page">
        <h1>Customers</h1>
        <p className="customers-message">
          Select a business to view customers.
        </p>
      </main>
    );
  }

  return (
    <main className="customers-page">
      <header className="customers-header">
        <label className="customer-search">
          <span>Search customers</span>
          <input
            type="search"
            placeholder="Search by name, email, or phone"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <span className="customers-count">
          {customers.length} {customers.length === 1 ? "customer" : "customers"}
        </span>
      </header>

      {error ? (
        <p className="customers-error" role="alert">
          {error}
        </p>
      ) : filteredCustomers.length === 0 ? (
        <div className="customers-empty">
          <h2>{search ? "No matching customers" : "No customers yet"}</h2>
          <p>
            {search
              ? "Try a different name, email, or phone number."
              : "Customers will appear here after they book an appointment."}
          </p>
        </div>
      ) : (
        <div className="customer-table-wrap">
          <table className="customer-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Appointments</th>
                <th>Last appointment</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.map((customer) => (
                <tr key={customer.email}>
                  <td>
                    <button
                      className="customer-open-button"
                      type="button"
                      onClick={() => setSelectedCustomer(customer)}
                    >
                      <strong>{customer.name}</strong>
                      <span>{customer.email}</span>
                    </button>
                  </td>
                  <td>{customer.phone || "—"}</td>
                  <td>{customer.appointments.length}</td>
                  <td>
                    {formatDate(
                      customer.lastAppointmentAt,
                      activeBusiness.timezone,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedCustomer && (
        <div
          className="customer-modal-backdrop"
          onClick={() => setSelectedCustomer(null)}
        >
          <section
            className="customer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="customer-modal-header">
              <div>
                <p className="customer-modal-eyebrow">Customer profile</p>
                <h2 id="customer-modal-title">{selectedCustomer.name}</h2>
              </div>
              <button
                className="customer-modal-close"
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close customer profile"
              >
                ×
              </button>
            </header>

            <dl className="customer-contact-details">
              <div>
                <dt>Email</dt>
                <dd>{selectedCustomer.email}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{selectedCustomer.phone || "Not provided"}</dd>
              </div>
              <div>
                <dt>Total appointments</dt>
                <dd>{selectedCustomer.appointments.length}</dd>
              </div>
            </dl>

            <div className="customer-history-heading">
              <h3>Appointment history</h3>
              <span>Times shown in {activeBusiness.timezone}</span>
            </div>

            {selectedCustomer.appointments.length === 0 ? (
              <p className="customers-message">No appointment history.</p>
            ) : (
              <div className="customer-history-list">
                {selectedCustomer.appointments.map((appointment) => (
                  <article
                    className="customer-history-item"
                    key={appointment.id}
                  >
                    <div className="customer-history-main">
                      <strong>{appointment.serviceNameSnapshot}</strong>
                      <span>
                        {formatDateTime(
                          appointment.startAt,
                          activeBusiness.timezone,
                        )}
                      </span>
                      <span>
                        Employee:{" "}
                        {appointment.employee
                          ? `${appointment.employee.firstName} ${appointment.employee.lastName}`
                          : "Not assigned"}
                      </span>
                    </div>
                    <div className="customer-history-meta">
                      <span
                        className={`customer-history-status status-${appointment.status.toLowerCase()}`}
                      >
                        {appointment.status.replaceAll("_", " ")}
                      </span>
                      <strong>
                        ${Number(appointment.priceSnapshot).toFixed(2)}
                      </strong>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default Customers;
