export type Business = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  allowCustomerToChooseEmployee: boolean;
  status: "ACTIVE" | "SUSPENDED" | "CANCELLED";
  createdAt: string;
  memberships: {
    role: "OWNER" | "MANAGER" | "EMPLOYEE";
  }[];
};
