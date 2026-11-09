/// <reference types="vite/client" />

/* Function modules for convex-test. Files with two dots (tests, .d.ts, this file) are not modules, and Convex does
   not deploy them. */
export const modules = import.meta.glob(['./**/*.{ts,js}', '!./**/*.*.{ts,js}', '!./betterAuth/**'])

/* The Better Auth component (Local Install) is registered on its own in the tests. */
export const authModules = import.meta.glob(['./betterAuth/**/*.{ts,js}', '!./betterAuth/**/*.*.{ts,js}'])
