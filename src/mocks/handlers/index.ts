import { authHandlers } from "./auth";
import { customerHandlers } from "./customers";
import { feesHandlers } from "./fees";
import { transferHandlers } from "./transfers";

export const handlers = [
  ...feesHandlers,
  ...authHandlers,
  ...customerHandlers,
  ...transferHandlers,
];
