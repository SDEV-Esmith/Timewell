import { useEffect, useState } from "react";
import { useBusiness } from "../context/BusinessContext";
import { apiRequest } from "../lib/api";
import { getEmployees } from "../lib/employee.api";
import type { Employee } from "../types/employee";
import { Link } from "react-router-dom";
import "../styles/Appointments.css";

type Appointment = {
  id: string;
  serviceId: string;
  employeeId: string | null;
  employeeSelectedByCustomer: boolean;
  startAt: string;
  endAt: string;
  customerName: string;
  customerEmail: string;
  serviceNameSnapshot: string;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
};

function Appointments() {
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (businessLoading) return;

    if (!activeBusiness) {
      setAppointments([]);
      setEmployees([]);
      setLoading(false);
      return;
    }

    const businessId = activeBusiness.id;
    let cancelled = false;

    async function loadRequests() {
      setLoading(true);
      setError("");

      try {
        const [result, employeeResults] = await Promise.all([
          apiRequest(`/businesses/${businessId}/appointments?status=PENDING`),
          getEmployees(businessId),
        ]);

        if (!cancelled) {
          setAppointments(result.data as Appointment[]);
          setEmployees(employeeResults);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load requests.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRequests();

    return () => {
      cancelled = true;
    };
  }, [activeBusiness, businessLoading]);

  async function updateRequest(
    appointmentId: string,
    status: "CONFIRMED" | "CANCELLED",
  ) {
    if (!activeBusiness) return;

    setActionId(appointmentId);
    setError("");

    try {
      await apiRequest(
        `/businesses/${activeBusiness.id}/appointments/${appointmentId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );

      setAppointments((current) =>
        current.filter((appointment) => appointment.id !== appointmentId),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update this request.",
      );
    } finally {
      setActionId("");
    }
  }

  async function reassignEmployee(
    appointment: Appointment,
    employeeId: string,
  ) {
    if (!activeBusiness) return;

    const employee = employees.find((item) => item.id === employeeId);
    if (!employee) return;

    setActionId(appointment.id);
    setError("");

    try {
      await apiRequest(
        `/businesses/${activeBusiness.id}/appointments/${appointment.id}/employee`,
        {
          method: "PATCH",
          body: JSON.stringify({ employeeId }),
        },
      );

      setAppointments((current) =>
        current.map((item) =>
          item.id === appointment.id
            ? {
                ...item,
                employeeId,
                employee: {
                  id: employee.id,
                  firstName: employee.firstName,
                  lastName: employee.lastName,
                },
              }
            : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reassign this request.",
      );
    } finally {
      setActionId("");
    }
  }

  if (businessLoading || loading) {
    return <p>Loading appointment requests…</p>;
  }

  if (!activeBusiness) {
    return <p>Select a business to view appointment requests.</p>;
  }

  const formatAppointmentTime = (value: string) =>
    new Intl.DateTimeFormat(undefined, {
      timeZone: activeBusiness.timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));

  return (
    <main className="appointments-page">
      <header className="appointments-header">
        <span className="request-count">{appointments.length} pending</span>
        <Link className="button" to="/appointments/new">
          Create appointment
        </Link>
      </header>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {appointments.length === 0 ? (
        <p className="appointments-empty">No pending requests.</p>
      ) : (
        <div className="request-list">
          {appointments.map((appointment) => {
            const eligibleEmployees = employees.filter(
              (employee) =>
                employee.isActive &&
                employee.isBookable &&
                employee.services.some(
                  (assignment) =>
                    assignment.serviceId === appointment.serviceId,
                ),
            );

            return (
              <article className="request-card" key={appointment.id}>
                <div>
                  <h2>{appointment.serviceNameSnapshot}</h2>
                  <p>{formatAppointmentTime(appointment.startAt)}</p>
                  <p>
                    {appointment.customerName} · {appointment.customerEmail}
                  </p>
                  <p>
                    Employee:{" "}
                    {appointment.employee
                      ? `${appointment.employee.firstName} ${appointment.employee.lastName}`
                      : "Unassigned"}
                  </p>

                  {appointment.employeeSelectedByCustomer ? (
                    <p>Employee selected by customer; assignment is fixed.</p>
                  ) : (
                    <label className="employee-reassign">
                      <span>Change assigned employee</span>
                      <select
                        value={appointment.employeeId ?? ""}
                        disabled={actionId === appointment.id}
                        onChange={(event) =>
                          void reassignEmployee(appointment, event.target.value)
                        }
                      >
                        {eligibleEmployees.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.firstName} {employee.lastName}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>

                <div className="request-actions">
                  <button
                    type="button"
                    disabled={actionId === appointment.id}
                    onClick={() => updateRequest(appointment.id, "CONFIRMED")}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    disabled={actionId === appointment.id}
                    onClick={() => updateRequest(appointment.id, "CANCELLED")}
                  >
                    Cancel
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default Appointments;
