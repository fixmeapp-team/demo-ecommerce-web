import type { components } from "./contract-types";

type ContractSchemas = components["schemas"];

export type LocalizedText = ContractSchemas["LocalizedText"];
export type FieldError = ContractSchemas["FieldError"];
export type ProblemDetail = ContractSchemas["ProblemDetail"];
export type Category = ContractSchemas["Category"];
export type Product = ContractSchemas["Product"];
export type User = ContractSchemas["User"];
export type Role = ContractSchemas["Role"];
export type RegisterRequest = ContractSchemas["RegisterRequest"];
export type UpdateMeRequest = ContractSchemas["UpdateMeRequest"];
export type Cart = ContractSchemas["Cart"];
export type CartItem = ContractSchemas["CartItem"];
export type Order = ContractSchemas["Order"];
export type OrderItem = ContractSchemas["OrderItem"];
export type OrderStatus = ContractSchemas["OrderStatus"];
export type PlaceOrderRequest = ContractSchemas["PlaceOrderRequest"];
export type AdminSession = ContractSchemas["AdminSession"];
export type AdminUser = ContractSchemas["AdminUser"];
export type AdminChange = ContractSchemas["AdminChange"];
export type AdminProduct = ContractSchemas["AdminProduct"];
export type LocalizedTextInput = ContractSchemas["LocalizedTextInput"];
export type CreateProductRequest = ContractSchemas["CreateProductRequest"];
export type UpdateProductRequest = ContractSchemas["UpdateProductRequest"];
export type CreateCategoryRequest = ContractSchemas["CreateCategoryRequest"];
export type UpdateCategoryRequest = ContractSchemas["UpdateCategoryRequest"];
