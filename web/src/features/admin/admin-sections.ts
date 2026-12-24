import type { InterfaceTexts } from "@/shared/language/text-en";

type AdminSection = { sectionPath: string; getLabel: (texts: InterfaceTexts) => string };

/** The parts of the admin area, in the order of the navigation. */
export const ADMIN_SECTIONS: AdminSection[] = [
  { sectionPath: "/admin", getLabel: (texts) => texts.admin.dashboardTitle },
  { sectionPath: "/admin/orders", getLabel: (texts) => texts.adminOrder.listTitle },
  { sectionPath: "/admin/products", getLabel: (texts) => texts.adminCatalog.productsTitle },
  { sectionPath: "/admin/categories", getLabel: (texts) => texts.adminCatalog.categoriesTitle },
];
