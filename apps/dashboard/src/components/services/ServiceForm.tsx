import { useState, type FormEvent } from "react";
import { createService, updateService } from "../../lib/service.api";
import type { Service, CreateServiceInput } from "../../types/service";
import "../../styles/ServiceForm.css";

type ServiceFormProps = {
  businessId: string;
  service?: Service;
  onSuccess: () => void;
  onCancel: () => void;
};

function ServiceForm({
  businessId,
  service,
  onSuccess,
  onCancel,
}: ServiceFormProps) {
  const isEditing = Boolean(service);

  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [durationMinutes, setDurationMinutes] = useState(
    service?.durationMinutes ?? 30,
  );
  const [price, setPrice] = useState(String(service?.price ?? "0.00"));
  const [bufferBeforeMinutes, setBufferBeforeMinutes] = useState(
    service?.bufferBeforeMinutes ?? 0,
  );
  const [bufferAfterMinutes, setBufferAfterMinutes] = useState(
    service?.bufferAfterMinutes ?? 0,
  );
  const [isBookable, setIsBookable] = useState(service?.isBookable ?? true);
  const [requiresEmployee, setRequiresEmployee] = useState(
    service?.requiresEmployee ?? true,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const parsedPrice = Number(price);

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Enter a valid, non-negative price.");
      return;
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 1440
    ) {
      setError("Duration must be between 1 and 1440 minutes.");
      return;
    }

    const input: CreateServiceInput = {
      name,
      description,
      durationMinutes,
      price: parsedPrice,
      bufferBeforeMinutes,
      bufferAfterMinutes,
      isBookable,
      requiresEmployee,
    };

    setSubmitting(true);

    try {
      if (service) {
        await updateService(businessId, service.id, input);
      } else {
        await createService(businessId, input);
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save service.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="service-form">
      <label>
        Service name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={2}
          maxLength={100}
          placeholder="e.g. Oil Change"
        />
      </label>

      <label>
        Description
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={1000}
          placeholder="Describe what this service includes"
        />
      </label>

      <label>
        Duration (minutes)
        <input
          type="number"
          min={1}
          max={1440}
          step={1}
          value={durationMinutes}
          onChange={(event) => setDurationMinutes(event.target.valueAsNumber)}
          required
        />
      </label>

      <label>
        Price ($)
        <input
          type="number"
          min={0}
          step="0.01"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          required
        />
      </label>

      <label>
        Buffer before (minutes)
        <input
          type="number"
          min={0}
          max={1440}
          step={1}
          value={bufferBeforeMinutes}
          onChange={(event) =>
            setBufferBeforeMinutes(event.target.valueAsNumber)
          }
        />
      </label>

      <label>
        Buffer after (minutes)
        <input
          type="number"
          min={0}
          max={1440}
          step={1}
          value={bufferAfterMinutes}
          onChange={(event) =>
            setBufferAfterMinutes(event.target.valueAsNumber)
          }
        />
      </label>

      <label>
        <input
          type="checkbox"
          checked={isBookable}
          onChange={(event) => setIsBookable(event.target.checked)}
        />
        Available for online booking
      </label>

      <label>
        <input
          type="checkbox"
          checked={requiresEmployee}
          onChange={(event) => setRequiresEmployee(event.target.checked)}
        />
        Requires an employee
      </label>

      {error && <p role="alert">{error}</p>}

      <div className="service-form-actions">
        <button type="button" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>

        <button type="submit" disabled={submitting}>
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save changes"
              : "Create service"}
        </button>
      </div>
    </form>
  );
}

export default ServiceForm;
