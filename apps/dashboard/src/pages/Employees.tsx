import { useCallback, useEffect, useState } from "react";
import { Mail, Phone, Pencil, Plus, X, CalendarDays, Send } from "lucide-react";
import { useBusiness } from "../context/BusinessContext";
import { getEmployees, inviteEmployee } from "../lib/employee.api";
import type { Employee } from "../types/employee";
import EmployeeForm from "../components/EmployeeForm";
import AvailabilityForm from "../components/AvailabilityForm";
import "../styles/Employees.css";

function Employees() {
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const [availabilityEmployee, setAvailabilityEmployee] =
    useState<Employee | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invitingEmployeeId, setInvitingEmployeeId] = useState<string | null>(
    null,
  );
  const [invitationNotice, setInvitationNotice] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const canManageEmployees =
    activeBusiness?.memberships.some(
      (membership) =>
        membership.role === "OWNER" || membership.role === "MANAGER",
    ) ?? false;

  const isOwner =
    activeBusiness?.memberships.some(
      (membership) => membership.role === "OWNER",
    ) ?? false;

  const loadEmployees = useCallback(async () => {
    if (!activeBusiness) {
      setEmployees([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const results = await getEmployees(activeBusiness.id);
      setEmployees(results);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load employees.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    if (!businessLoading) {
      void loadEmployees();
    }
  }, [businessLoading, loadEmployees]);

  function openAddForm() {
    setEditingEmployee(null);
    setShowForm(true);
  }

  function openEditForm(employee: Employee) {
    setEditingEmployee(employee);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingEmployee(null);
  }

  function openAvailability(employee: Employee) {
    setAvailabilityEmployee(employee);
  }

  function closeAvailability() {
    setAvailabilityEmployee(null);
  }

  async function handleAvailabilitySaved() {
    closeAvailability();
    await loadEmployees();
  }

  async function handleFormSuccess() {
    closeForm();
    await loadEmployees();
  }

  async function handleInvite(employee: Employee) {
    if (!activeBusiness || !employee.email) return;

    setInvitingEmployeeId(employee.id);
    setInvitationNotice(null);

    try {
      await inviteEmployee(activeBusiness.id, employee.id);
      setInvitationNotice({
        message: `Invitation sent to ${employee.email}.`,
        isError: false,
      });
    } catch (err) {
      setInvitationNotice({
        message:
          err instanceof Error ? err.message : "Unable to send the invitation.",
        isError: true,
      });
    } finally {
      setInvitingEmployeeId(null);
    }
  }

  if (businessLoading || loading) {
    return <p>Loading employees...</p>;
  }

  if (!activeBusiness) {
    return <p>No business selected. Create or select a business first.</p>;
  }

  return (
    <div className="employees-page">
      <div className="employees-page-header">
        <div>
          <h1>Employees</h1>
          <p>
            {canManageEmployees
              ? "Manage your team and the services they provide."
              : "View your team and the services they provide."}
          </p>
        </div>

        <div className="employees-header-actions">
          <div className="employees-count">
            {employees.length}{" "}
            {employees.length === 1 ? "employee" : "employees"}
          </div>

          {canManageEmployees && (
            <button
              type="button"
              className="employees-add-button"
              onClick={openAddForm}
            >
              <Plus size={17} />
              Add employee
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="employees-error" role="alert">
          {error}
        </p>
      )}

      {invitationNotice && (
        <p
          className={
            invitationNotice.isError
              ? "employees-error"
              : "employees-invitation-success"
          }
          role={invitationNotice.isError ? "alert" : "status"}
        >
          {invitationNotice.message}
        </p>
      )}

      {employees.length === 0 ? (
        <div className="employees-empty">
          <h3>No employees yet</h3>
          <p>
            {canManageEmployees
              ? "Add employees to manage their availability and the services they provide."
              : "No employees have been added to this business yet."}
          </p>

          {canManageEmployees && (
            <button
              type="button"
              className="employees-empty-button"
              onClick={openAddForm}
            >
              <Plus size={16} />
              Add your first employee
            </button>
          )}
        </div>
      ) : (
        <div className="employees-list">
          {employees.map((employee) => (
            <div className="employee-card" key={employee.id}>
              <div className="employee-avatar">
                {employee.firstName.charAt(0).toUpperCase()}
                {employee.lastName.charAt(0).toUpperCase()}
              </div>

              <div className="employee-info">
                <div className="employee-name-row">
                  <h3>
                    {employee.firstName} {employee.lastName}
                  </h3>

                  <span
                    className={`employee-status ${
                      employee.isActive ? "active" : "inactive"
                    }`}
                  >
                    {employee.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="employee-contact">
                  {employee.email && (
                    <span>
                      <Mail size={14} />
                      {employee.email}
                    </span>
                  )}

                  {employee.phone && (
                    <span>
                      <Phone size={14} />
                      {employee.phone}
                    </span>
                  )}
                </div>

                <div className="employee-services">
                  <span className="employee-services-label">Services:</span>

                  {employee.services.length > 0 ? (
                    <div className="employee-service-tags">
                      {employee.services.map((assignment) => (
                        <span
                          className="employee-service-tag"
                          key={assignment.id}
                        >
                          {assignment.service.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="employee-no-services">
                      No services assigned
                    </span>
                  )}
                </div>
              </div>

              <div className="employee-card-details">
                <span
                  className={`employee-bookable ${
                    employee.isBookable ? "bookable" : "not-bookable"
                  }`}
                >
                  {employee.isBookable
                    ? "Available for booking"
                    : "Not bookable"}
                </span>

                {canManageEmployees && (
                  <>
                    <button
                      type="button"
                      className="employee-edit-button"
                      onClick={() => openEditForm(employee)}
                      aria-label={`Edit ${employee.firstName} ${employee.lastName}`}
                    >
                      <Pencil size={16} />
                      Edit
                    </button>

                    <button
                      type="button"
                      className="employee-edit-button employee-availability-button"
                      onClick={() => openAvailability(employee)}
                    >
                      <CalendarDays size={16} />
                      Availability
                    </button>
                  </>
                )}

                {isOwner && employee.email && !employee.userId && (
                  <button
                    type="button"
                    className="employee-edit-button employee-availability-button"
                    onClick={() => void handleInvite(employee)}
                    disabled={invitingEmployeeId === employee.id}
                  >
                    <Send size={16} />
                    {invitingEmployeeId === employee.id
                      ? "Sending…"
                      : "Send invitation"}
                  </button>
                )}

                {employee.userId && (
                  <span className="employee-bookable bookable">
                    Account linked
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {canManageEmployees && showForm && (
        <div
          className="employee-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div
            className="employee-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-modal-title"
          >
            <div className="employee-modal-header">
              <div>
                <h2 id="employee-modal-title">
                  {editingEmployee ? "Edit employee" : "Add employee"}
                </h2>
                <p>
                  {editingEmployee
                    ? "Update employee information and service assignments."
                    : "Add a team member to your business."}
                </p>
              </div>

              <button
                type="button"
                className="employee-modal-close"
                onClick={closeForm}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <div className="employee-modal-body">
              <EmployeeForm
                key={editingEmployee?.id ?? "new-employee"}
                businessId={activeBusiness.id}
                employee={editingEmployee}
                onSuccess={handleFormSuccess}
                onCancel={closeForm}
              />
            </div>
          </div>
        </div>
      )}

      {canManageEmployees && availabilityEmployee && (
        <div
          className="employee-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAvailability();
            }
          }}
        >
          <div
            className="employee-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="availability-modal-title"
          >
            <div className="employee-modal-header">
              <div>
                <h2 id="availability-modal-title">Weekly availability</h2>
                <p>
                  Set the working hours for {availabilityEmployee.firstName}{" "}
                  {availabilityEmployee.lastName}.
                </p>
              </div>

              <button
                type="button"
                className="employee-modal-close"
                onClick={closeAvailability}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <div className="employee-modal-body">
              <AvailabilityForm
                businessId={activeBusiness.id}
                employeeId={availabilityEmployee.id}
                employeeName={`${availabilityEmployee.firstName} ${availabilityEmployee.lastName}`}
                onClose={closeAvailability}
                onSaved={handleAvailabilitySaved}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Employees;
