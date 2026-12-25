import type { InterfaceTexts } from "@/shared/language/text-en";

type AdminSection = { sectionPath: string; getLabel: (texts: InterfaceTexts) => string };

/** The parts of the admin area, in the order of the navigation. */
export const ADMIN_SECTIONS: AdminSection[] = [
  { sectionPath: "/", getLabel: (texts) => texts.admin.dashboardTitle },
  { sectionPath: "/orders", getLabel: (texts) => texts.adminOrder.listTitle },
  { sectionPath: "/users", getLabel: (texts) => texts.adminUser.listTitle },
  { sectionPath: "/products", getLabel: (texts) => texts.adminCatalog.productsTitle },
  { sectionPath: "/categories", getLabel: (texts) => texts.adminCatalog.categoriesTitle },
  { sectionPath: "/markets", getLabel: (texts) => texts.adminMarket.listTitle },
  { sectionPath: "/changes", getLabel: (texts) => texts.adminChange.listTitle },
];
