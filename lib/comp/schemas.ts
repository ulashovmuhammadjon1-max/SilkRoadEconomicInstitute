import { z } from "zod";

const person = z.string().trim().min(2, "Please enter a full name (at least 2 characters).").max(80, "That name is too long.");

/** Team registration. Shared by the form (instant feedback) and the server (the real check). */
export const registerSchema = z
  .object({
    teamName: z.string().trim().min(2, "Please choose a team name.").max(60, "Keep the team name under 60 characters."),
    grade: z.string().trim().min(1, "Please enter your grade.").max(30, "That's too long."),
    email: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => (v ? v.toLowerCase() : null))
      .refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Please enter a valid email, or leave it empty."),
    member1: person,
    member2: person,
    member3: person,
    leader: z.enum(["1", "2", "3"], { message: "Please choose your team leader." }),
  })
  .superRefine((v, ctx) => {
    const names = [v.member1, v.member2, v.member3].map((n) => n.toLowerCase().replace(/\s+/g, " "));
    names.forEach((n, i) => {
      if (names.indexOf(n) !== i) ctx.addIssue({ code: "custom", path: [`member${i + 1}`], message: "Each team member needs a different name." });
    });
  });

export type RegisterInput = z.input<typeof registerSchema>;

export const submissionSchema = z.object({
  main_problem: z.string().trim().min(5, "Describe the main problem.").max(4000),
  policy: z.string().trim().min(5, "Describe the policy you propose.").max(4000),
  reasoning: z.string().trim().min(5, "Explain the economic reasoning.").max(4000),
  outcomes: z.string().trim().min(5, "Describe the expected outcomes.").max(4000),
  limitations: z.string().trim().min(5, "Describe at least one limitation.").max(4000),
});
