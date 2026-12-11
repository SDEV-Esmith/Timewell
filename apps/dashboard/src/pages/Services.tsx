import { useCallback, useEffect, useState } from "react";
import { Plus, X, Pencil } from "lucide-react";
import { useBusiness } from "../context/BusinessContext";
import { getServices } from "../lib/service.api";
import type { Service } from "../types/service";
import ServiceForm from "../components/services/ServiceForm";
import "../styles/Services.css";

function Services() {
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const canManageServices =
    activeBusiness?.memberships.some(
      (membership) =>
        membership.role === "OWNER" || membership.role === "MANAGER",
    ) ?? false;

  const loadServices = useCallback(async () => {
    if (!activeBusiness) {
      setServices([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const results = await getServices(activeBusiness.id);
      setServices(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load services");
    } finally {
      setLoading(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    if (!businessLoading) {
      void loadServices();
    }
  }, [businessLoading, loadServices]);

  if (businessLoading || loading) {
    return <p>Loading services...</p>;
  }

  if (!activeBusiness) {
    return <p>No business selected. Create or select a business first.</p>;
  }

  return (
    <div className="services-page">
      <div className="services-page-header">
        <div>
          <h1>Services</h1>
          <p>
            {canManageServices
              ? "Manage the services your business offers."
              : "View the services your business offers."}
          </p>
        </div>

        {canManageServices && (
          <button
            type="button"
            onClick={() => {
              setEditingService(null);
              setShowForm(true);
            }}
            className="button button-primary"
          >
            <Plus size={18} />
            Add service
          </button>
        )}
      </div>

      {error && <p role="alert">{error}</p>}

      {services.length === 0 ? (
        <p>No services have been added yet.</p>
      ) : (
        <div className="services-list">
          {services.map((service) => (
            <div className="service-card" key={service.id}>
              <div>
                <h3>{service.name}</h3>
                <p>{service.description || "No description provided"}</p>
              </div>

              <div>
                <strong>${service.price.toFixed(2)}</strong>
                <p>{service.durationMinutes} minutes</p>
              </div>

              <span>{service.isBookable ? "Bookable" : "Not bookable"}</span>

              {canManageServices && (
                <button
                  type="button"
                  onClick={() => setEditingService(service)}
                  aria-label={`Edit ${service.name}`}
                >
                  <Pencil size={16} />
                  Edit
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {canManageServices && (showForm || editingService !== null) && (
        <div
          className="service-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowForm(false);
              setEditingService(null);
            }
          }}
        >
          <div
            className="service-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
          >
            <div className="service-modal-header">
              <div>
                <h2 id="service-modal-title">
                  {editingService ? "Edit service" : "Add a service"}
                </h2>
                <p>
                  {editingService
                    ? "Update your service information."
                    : "Create a new service for your business."}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setShowForm(false);
                  setEditingService(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <ServiceForm
              key={editingService?.id ?? "new-service"}
              businessId={activeBusiness.id}
              service={editingService ?? undefined}
              onCancel={() => {
                setShowForm(false);
                setEditingService(null);
              }}
              onSuccess={() => {
                setShowForm(false);
                setEditingService(null);
                void loadServices();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default Services;
