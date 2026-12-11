import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { apiRequest } from "../lib/api";
import type { Business } from "../types/business";

type BusinessContextType = {
  businesses: Business[];
  activeBusiness: Business | null;
  setActiveBusiness: (business: Business) => void;
  loading: boolean;
  refreshBusinesses: () => Promise<void>;
};

const BusinessContext = createContext<BusinessContextType | undefined>(
  undefined,
);

export function BusinessProvider({ children }: { children: ReactNode }) {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  async function refreshBusinesses() {
    setLoading(true);

    try {
      const data = await apiRequest("/businesses");
      const results: Business[] = data.businesses;

      setBusinesses(results);

      setActiveBusiness((current) => {
        if (!current) return results[0] ?? null;

        return (
          results.find((business) => business.id === current.id) ??
          results[0] ??
          null
        );
      });
    } catch (error) {
      console.error("Failed to retrieve businesses:", error);
      setBusinesses([]);
      setActiveBusiness(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshBusinesses();
  }, []);

  return (
    <BusinessContext.Provider
      value={{
        businesses,
        activeBusiness,
        setActiveBusiness,
        loading,
        refreshBusinesses,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const context = useContext(BusinessContext);

  if (!context) {
    throw new Error("useBusiness must be used within a BusinessProvider");
  }

  return context;
}
