// [DENYS: the sentences a step says when it runs, waits, or changes its plan.]

type StepCopy = {
  plan: string;
  done: string;
  revised: string;
};

const COPY: Record<string, StepCopy> = {
  "send-email": {
    plan: "Send Nadia Brandt a note about the duplicate charge.",
    done: "Sent the billing note",
    revised: "Hold the email",
  },
  "update-ticket-field": {
    plan: "Set this ticket's priority to high.",
    done: "Updated the ticket priority",
    revised: "Leave the ticket field as it is",
  },
  "assign-to-queue": {
    plan: "Move this ticket to the billing queue.",
    done: "Assigned the ticket to Billing",
    revised: "Leave the ticket in its queue",
  },
  "draft-reply": {
    plan: "Draft a reply about the duplicate charge.",
    done: "Drafted the reply",
    revised: "Keep the reply as a draft",
  },
  "look-up-customer": {
    plan: "Look up Nadia Brandt.",
    done: "Looked up Nadia Brandt",
    revised: "Skip the customer lookup",
  },
  "fetch-order-history": {
    plan: "Load this customer's recent orders.",
    done: "Loaded the recent orders",
    revised: "Skip the order history",
  },
  "summarise-thread": {
    plan: "Write a short recap of the thread.",
    done: "Summarised the thread",
    revised: "Skip the recap",
  },
};

const FALLBACK: StepCopy = {
  plan: "This step is ready to run.",
  done: "Ran this step",
  revised: "Leave this step as it was",
};

export function actionCopy(nodeTypeId: string): StepCopy {
  return COPY[nodeTypeId] ?? FALLBACK;
}

export function actionDoneLine(nodeTypeId: string): string {
  return actionCopy(nodeTypeId).done;
}

export function actionPlanLine(nodeTypeId: string): string {
  return actionCopy(nodeTypeId).plan;
}

/** A person approved the step, so the line stays theirs. */
export function approvedOutput(nodeTypeId: string): string {
  return `${actionDoneLine(nodeTypeId)} · confirmed by you`;
}

export function planChangedText(nodeTypeId: string, reason: string): string {
  return `Plan changed: ${actionCopy(nodeTypeId).revised} · you said ${reason}`;
}

// [DENYS: what the step itself says when you route it to a person.]
export const ROUTED_STEP_OUTPUT = "Sent to a person";

/** The seeded send step says this once, the first time a test run reaches it. */
export const SEEDED_SEND_FAILURE =
  "The mailbox didn't answer. The note was not sent.";
