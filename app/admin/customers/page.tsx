import { requireLinkedAdminPageAccess } from "@/lib/account/admin-account-mode";
import { CustomersManagement } from "@/components/admin/customers-management";

export default async function AdminCustomersPage() {
  await requireLinkedAdminPageAccess();
  return <CustomersManagement />;
}