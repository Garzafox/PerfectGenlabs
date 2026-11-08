/* Hand-written stand-in for the file that `convex codegen` writes (codegen needs a deployment). */
import type { DataModelFromSchemaDefinition } from "convex/server";
import type { GenericId } from "convex/values";
import schema from "../schema.js";

export type DataModel = DataModelFromSchemaDefinition<typeof schema>;
export type TableNames = keyof DataModel;
export type Id<TableName extends TableNames> = GenericId<TableName>;
