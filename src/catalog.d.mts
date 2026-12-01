export type RegisterSchema={id:string;label:string;group:string;staff:string[];scope:string;fields:{name:string;type:string}[]}
export const catalog:RegisterSchema[]
export const leads:string[],roles:string[]
export function manages(role:string,m:RegisterSchema):boolean
export function family(role:string):boolean
export function access(p:{role:string;classes:string[];students:string[]},m:RegisterSchema):string
