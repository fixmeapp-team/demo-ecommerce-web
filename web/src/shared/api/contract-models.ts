import type { components } from "./contract-types";

type ContractSchemas = components["schemas"];

export type LocalizedText = ContractSchemas["LocalizedText"];
export type FieldError = ContractSchemas["FieldError"];
export type ProblemDetail = ContractSchemas["ProblemDetail"];
export type Category = ContractSchemas["Category"];
export type Product = ContractSchemas["Product"];
