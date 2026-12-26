import { format } from "date-fns";

export const dateRange = (start: Date | string, end: Date | string, lastFormat = "MMMM d") =>
  `${format(new Date(start), "MMMM d")} to ${format(new Date(end), lastFormat)}`;
