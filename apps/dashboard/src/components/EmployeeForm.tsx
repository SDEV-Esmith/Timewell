import { useEffect, useState } from "react";
import { createEmployee, updateEmployee } from "../lib/employee.api";
import { getServices } from "../lib/service.api";
import type { Employee, CreateEmployeeInput } from "../types/employee";
import type { Service } from "../types/service";
import "../styles/EmployeeForm.css";

type EmployeeFormProps = {
  businessId: string;
  employee?: Employee | null;
  onSuccess: () => void;
  onCancel: () => void;
};

function EmployeeForm({
  businessId,
  employee,
  onSuccess,
  onCancel,
}: EmployeeFormProps) {
  const isEditing = Boolean(employee);

  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [firstName, setFirstName] = useState(employee?.firstName ?? "");
  const [lastName, setLastName] = useState(employee?.lastName ?? "");
  const [email, setEmail] = useState(employee?.email ?? "");
  const [phone, setPhone] = useState(employee?.phone ?? "");
  const [isActive, setIsActive] = useState(employee?.isActive ?? true);
  const [isBookable, setIsBookable] = useState(employee?.isBookable ?? true);
  const [selectedServices, setSelectedServices] = useState<string[]>(
    employee?.services.map((item) => item.serviceId) ?? [],
  );

  useEffect(() => {
    async function loadServices() {
      try {
        const results = await getServices(businessId);
        setServices(results);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load services.",
        );
      } finally {
        setServicesLoading(false);
      }
    }

    void loadServices();
  }, [businessId]);

  function toggleService(serviceId: string) {
    setSelectedServices((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId],
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!firstName.trim() || !lastName.trim()) {
      setError("First and last name are required.");
      return;
    }

    const input: CreateEmployeeInput = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      isActive,
      isBookable,
      serviceIds: selectedServices,
    };

    setSubmitting(true);

    try {
      if (employee) {
        await updateEmployee(businessId, employee.id, input);
      } else {
        await createEmployee(businessId, input);
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save employee.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="employee-form" onSubmit={handleSubmit}>
      <div className="employee-form-section">
        <h3>Personal information</h3>

        <div className="employee-form-grid">
          <label className="employee-form-field">
            <span>First name</span>
            <input
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              placeholder="First name"
              required
            />
          </label>

          <label className="employee-form-field">
            <span>Last name</span>
            <input
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              placeholder="Last name"
              required
            />
          </label>

          <label className="employee-form-field">
            <span>Email address</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="employee@example.com"
            />
          </label>

          <label className="employee-form-field">
            <span>Phone number</span>
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Phone number"
            />
          </label>
        </div>
      </div>

      <div className="employee-form-section">
        <h3>Employee settings</h3>

        <label className="employee-form-checkbox">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          <span>
            <strong>Active employee</strong>
            <small>
              Inactive employees cannot be assigned new appointments.
            </small>
          </span>
        </label>

        <label className="employee-form-checkbox">
          <input
            type="checkbox"
            checked={isBookable}
            onChange={(event) => setIsBookable(event.target.checked)}
          />
          <span>
            <strong>Available for online booking</strong>
            <small>Customers can select this employee when booking.</small>
          </span>
        </label>
      </div>

      <div className="employee-form-section">
        <h3>Assigned services</h3>
        <p className="employee-form-description">
          Select the services this employee is qualified to provide.
        </p>

        {servicesLoading ? (
          <p className="employee-form-muted">Loading services...</p>
        ) : services.length === 0 ? (
          <p className="employee-form-muted">
            No services have been created for this business yet.
          </p>
        ) : (
          <div className="employee-service-options">
            {services.map((service) => (
              <label className="employee-service-option" key={service.id}>
                <input
                  type="checkbox"
                  checked={selectedServices.includes(service.id)}
                  onChange={() => toggleService(service.id)}
                />

                <span className="employee-service-option-info">
                  <strong>{service.name}</strong>
                  <small>
                    {service.durationMinutes} minutes · $
                    {Number(service.price).toFixed(2)}
                  </small>
                </span>
              </label>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p className="employee-form-error" role="alert">
          {error}
        </p>
      )}

      <div className="employee-form-actions">
        <button
          type="button"
          className="employee-form-cancel"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="employee-form-submit"
          disabled={submitting || servicesLoading}
        >
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save changes"
              : "Add employee"}
        </button>
      </div>
    </form>
  );
}

export default EmployeeForm;
