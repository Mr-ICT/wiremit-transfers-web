import { z } from "zod";

export const sendMoneySchema = z.object({
  recipientId: z.string().min(1, "Choose a recipient."),
  amount: z
    .string()
    .min(1, "Enter an amount.")
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount (up to 2 decimal places).")
    .refine(
      (v) => {
        const n = parseFloat(v);
        return n >= 10 && n <= 1000;
      },
      { message: "Amount must be between 10.00 and 1,000.00 USD." },
    ),
});

export type SendMoneyValues = z.infer<typeof sendMoneySchema>;
