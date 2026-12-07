export type Role = "USER" | "AGENT" | "SUPERVISOR" | "ADMIN"

export interface User{
    id:string;
    name : string;
    email:string;
    role:Role;
    isActive?:boolean;
    createdAt?:string;
}