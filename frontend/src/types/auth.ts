export type Role = "ADMIN" | "FARMER";

export interface User {
  username: string;
  role: Role;
}

export const AUTH_STORAGE_KEY = "agraria_user";
