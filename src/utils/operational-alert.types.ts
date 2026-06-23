export type OperationalAlertLevel = "error" | "warning";

export type OperationalAlertParams = {
  level: OperationalAlertLevel;
  context: string;
  message: string;
  details?: unknown;
  dedupeKey?: string;
};
