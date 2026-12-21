export interface Sample {
  id: string;
  label: string;
  text: string;
}

export const SAMPLES: readonly Sample[] = [
  {
    id: "branches",
    label: "Release rules (nested ifs)",
    text: `Release rules

If the tests pass, we ship on Friday, unless a customer objects before noon, otherwise, if only the docs are broken, we ship anyway, because nobody reads them at night, but if the payment module fails, we stop the release, call the team, and wait until it is fixed.

If the change is small, the author merges it alone, but if it touches payments, two people review it (one of them from the payments team), and nobody merges it after 16:00, otherwise the usual rules apply.`,
  },
  {
    id: "release",
    label: "Delayed release email",
    text: `Subject: Release 4.2 is delayed

Hi everyone,

I'm sorry to say that release 4.2 will not ship on Friday. During the final regression run, QA found that exports fail for accounts with more than 10,000 records, and we cannot ship until that is fixed, because those accounts are our largest customers.

The new date depends on two things:

- If the fix passes review by Tuesday, we will release on Thursday, March 14.
- Unless the migration script is rewritten (it currently locks the table for 40 minutes), we will not deploy to production at all.

What does this mean for you? Support should tell customers that "the release is delayed, but nothing is lost". Sales can keep demos on version 4.1, however they should never promise 4.2 features, even informally.

I know this is frustrating, yet I would rather ship late than ship broken. Questions are welcome, and I will send an update on Monday at 9:00.

Thanks,
Marie`,
  },
  {
    id: "contract",
    label: "Contract clause",
    text: `## 7. Termination

7.1 Either party may terminate this Agreement for convenience by giving the other party not less than 60 days' written notice, provided that no Statement of Work is then in progress, unless the parties agree otherwise in writing.

7.2 The Customer may terminate this Agreement immediately, without liability, if the Supplier (a) commits a material breach that is not remedied within 30 days of notice, or (b) becomes insolvent, or (c) fails to maintain the insurance described in Schedule 2.

7.3 Upon termination, the Supplier shall return or destroy all Customer Data within 14 days and shall certify in writing that it has done so; however, the Supplier may keep one archival copy, if the law requires it, for as long as the law requires.

7.4 Termination does not affect any right that has already accrued, and the "Confidential Information" clauses survive for 5 years.`,
  },
  {
    id: "feedback",
    label: "Essay on giving feedback",
    text: `# How to give feedback

Good feedback is not a verdict. It is a description of what you saw, and what happened to you when you saw it. Why does this matter? Because people can argue with a judgement, but they cannot argue with your experience.

Start with a concrete observation: "In the meeting, you interrupted Sam twice." Then say what it caused (I felt the discussion close down), and only then ask a question: what was going on for you?

Three habits make this easier:

1. Give it early, while the memory is fresh, so that nobody has to guess.
2. Keep it about one thing; if you pile up five points, the person will remember none.
3. Offer a next step, or ask for one, because feedback without a next step is just a complaint.

Some people never ask for feedback, and they are often the ones who need it most. If you wait for them to ask, you will wait forever, but if you offer it kindly, they will usually be grateful, and sometimes surprised that you cared enough to notice.`,
  },
];
