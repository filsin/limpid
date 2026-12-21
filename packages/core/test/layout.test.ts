import { describe, expect, it } from "vite-plus/test";
import { layoutSentence } from "../src/layout.ts";
import { render, sentence } from "./helpers.ts";

const lay = (text: string): string => render(layoutSentence(sentence(text)));

describe("rule 1: colon blocks", () => {
  it("opens a block after a colon", () => {
    expect(lay("He had one problem: he was late.")).toBe(`He had one problem:
  he was late.`);
  });

  it("ignores a colon with no space after it, or nothing after it", () => {
    expect(lay("The meeting starts at 10:30 sharp.")).toBe("The meeting starts at 10:30 sharp.");
    expect(lay("See https://example.com/a for details.")).toBe(
      "See https://example.com/a for details.",
    );
    expect(lay("Remember this:")).toBe("Remember this:");
  });

  it("ignores a colon inside parentheses or quotes", () => {
    expect(lay("He wrote (note: very odd) and left.")).toBe("He wrote (note: very odd) and left.");
    expect(lay('He wrote "Warning: do not touch the wire" on it.')).toBe(
      'He wrote "Warning: do not touch the wire" on it.',
    );
  });

  it("nests a second colon one level deeper", () => {
    expect(lay("Two rules: first, be kind; second: be quick.")).toBe(`Two rules:
  first, be kind;
  second:
    be quick.`);
  });
});

describe("rule 2: enumerations", () => {
  it("gives each item its own line in a colon block", () => {
    expect(lay("Buy three things: bread and butter, eggs, and milk.")).toBe(`Buy three things:
  bread and butter,
  eggs,
  and milk.`);
  });

  it("keeps short items on the line", () => {
    expect(lay("We sell bread, eggs, and milk.")).toBe("We sell bread, eggs, and milk.");
    expect(lay("Red, green, or blue.")).toBe("Red, green, or blue.");
    expect(lay("The package supports Linux, macOS, and Windows.")).toBe(
      "The package supports Linux, macOS, and Windows.",
    );
  });

  it("breaks before every item when one is long", () => {
    expect(lay("She opened the door, looked around the empty room, and left.")).toBe(
      `She opened the door,
  looked around the empty room,
  and left.`,
    );
    expect(lay("Open the file, edit the header, save your changes, and close the editor.")).toBe(
      `Open the file,
  edit the header,
  save your changes,
  and close the editor.`,
    );
  });

  it("is not an introductory clause followed by a list", () => {
    expect(lay("If it rains, bring boots, a coat, and a hat.")).toBe(`If it rains,
  bring boots, a coat, and a hat.`);
  });

  it("keeps a list inside the condition", () => {
    expect(lay("If you need eggs, milk, or bread, call me."))
      .toBe(`If you need eggs, milk, or bread,
  call me.`);
  });

  it("is not two commas around an aside", () => {
    expect(lay("The report, which was late, had errors.")).toBe(`The report,
  which was late,
had errors.`);
  });

  it("does not split a short opener from the list", () => {
    expect(lay("Yesterday, we bought eggs, milk, and bread.")).toBe(
      "Yesterday, we bought eggs, milk, and bread.",
    );
  });

  it("does not treat an inner and as a separator", () => {
    expect(lay("Salt and pepper, oil, and vinegar.")).toBe("Salt and pepper, oil, and vinegar.");
  });
});

describe("rule 3: connectives", () => {
  it("breaks before a coordinator after a comma", () => {
    expect(lay("I wanted to call you, but your phone was off.")).toBe(`I wanted to call you,
  but your phone was off.`);
    expect(lay("Thanks for the update, and I will review the draft before Friday.")).toBe(
      `Thanks for the update,
  and I will review the draft before Friday.`,
    );
  });

  it("breaks before but even without a comma, except in nothing but", () => {
    expect(lay("He is rich but he is unhappy.")).toBe(`He is rich
  but he is unhappy.`);
    expect(lay("He ate nothing but bread and cheese for days.")).toBe(
      "He ate nothing but bread and cheese for days.",
    );
  });

  it("does not break and or or without a comma", () => {
    expect(lay("Sugar and spice and everything nice make a good recipe.")).toBe(
      "Sugar and spice and everything nice make a good recipe.",
    );
  });

  it("goes one level deeper than the line before for a subordinator without a comma", () => {
    expect(lay("We cannot approve the request because the budget is exhausted.")).toBe(
      `We cannot approve the request
  because the budget is exhausted.`,
    );
  });

  it("goes to base + 1 for a subordinator after a comma", () => {
    expect(
      lay(
        "The Supplier shall deliver the goods within thirty days, unless the Buyer agrees otherwise in writing.",
      ),
    ).toBe(`The Supplier shall deliver the goods within thirty days,
  unless the Buyer agrees otherwise in writing.`);
  });

  it("recognises multi-word connectives", () => {
    expect(
      lay(
        "Either party may terminate this agreement upon written notice, provided that the notice is given in advance.",
      ),
    ).toBe(`Either party may terminate this agreement upon written notice,
  provided that the notice is given in advance.`);
    expect(lay("He left only if she agreed.")).toBe(`He left
  only if she agreed.`);
  });

  it("sends which one level deeper after a comma", () => {
    expect(lay("The system, which was built in 1999, still runs, and nobody knows why.")).toBe(
      `The system,
  which was built in 1999,
still runs,
  and nobody knows why.`,
    );
  });

  it("does not break before a clause of fewer than 2 words", () => {
    expect(lay("It rained, so go.")).toBe("It rained, so go.");
    expect(lay("Bring it, but hurry.")).toBe("Bring it, but hurry.");
  });

  it("never strands a connective", () => {
    expect(
      lay(
        "The server must reject the request if the token has expired or if the signature is invalid.",
      ),
    ).toBe(
      `The server must reject the request
  if the token has expired or if the signature is invalid.`,
    );
    expect(lay("She waited until he left, and then she cried.")).toBe(`She waited
  until he left,
  and then she cried.`);
  });

  it("starts , and and , but at the block depth in a colon block", () => {
    expect(lay("He had one problem: he was late, and nobody knew.")).toBe(`He had one problem:
  he was late,
  and nobody knew.`);
  });

  it("does not break inside quotes", () => {
    expect(lay('She said "if it rains, we stay home and wait for news" and left.')).toBe(
      'She said "if it rains, we stay home and wait for news" and left.',
    );
  });
});

describe("rule 4: opening conditions", () => {
  it("indents the body of a leading if", () => {
    expect(lay("If the tests pass, we ship on Friday unless someone objects."))
      .toBe(`If the tests pass,
  we ship on Friday
    unless someone objects.`);
  });

  it("handles other openers of the if group", () => {
    expect(lay("Even if it rains, we will go.")).toBe(`Even if it rains,
  we will go.`);
    expect(lay("Whether you agree or not, the decision stands.")).toBe(`Whether you agree or not,
  the decision stands.`);
    expect(
      lay(
        "Although the theory is elegant, it fails to explain why the effect disappears when the temperature rises.",
      ),
    ).toBe(`Although the theory is elegant,
  it fails to explain why the effect disappears
    when the temperature rises.`);
  });

  it("indents clauses of the body from the body", () => {
    expect(
      lay("When the user clicks Save, the form is validated, and the changes are written to disk."),
    ).toBe(
      `When the user clicks Save,
  the form is validated,
  and the changes are written to disk.`,
    );
  });

  it("does not break after a short opener", () => {
    expect(lay("However, we ship on Friday.")).toBe("However, we ship on Friday.");
    expect(lay("In May, we ship.")).toBe("In May, we ship.");
  });

  it("combines a short opener with a condition", () => {
    expect(lay("However, if it rains, we stay home.")).toBe(`However, if it rains,
  we stay home.`);
  });

  it("applies in a colon block", () => {
    expect(lay("One rule applies: if it rains, we stay home.")).toBe(`One rule applies:
  if it rains,
    we stay home.`);
  });
});

describe("rule 5: semicolons", () => {
  it("starts a new line at the same depth", () => {
    expect(lay("The code is done; the docs are not.")).toBe(`The code is done;
the docs are not.`);
    expect(lay("Wash the apples; peel them; slice them thinly.")).toBe(`Wash the apples;
peel them;
slice them thinly.`);
  });

  it("stays at the depth of the colon block", () => {
    expect(lay("Rules: no running; no shouting.")).toBe(`Rules:
  no running;
  no shouting.`);
  });
});

describe("rule 6: parentheses", () => {
  it("gives a long parenthesis its own line", () => {
    expect(lay("The committee (which met on Tuesday in the old hall) approved the plan.")).toBe(
      `The committee
  (which met on Tuesday in the old hall)
approved the plan.`,
    );
  });

  it("keeps the punctuation that follows", () => {
    expect(
      lay("The committee (which met on Tuesday in the old hall), however, approved the plan."),
    ).toBe(
      `The committee
  (which met on Tuesday in the old hall),
however, approved the plan.`,
    );
  });

  it("keeps short parentheses on the line", () => {
    expect(lay("The committee (which met Tuesday) approved the plan.")).toBe(
      "The committee (which met Tuesday) approved the plan.",
    );
    expect(lay("Payment is due within 30 days (net 30), and late fees apply after that.")).toBe(
      `Payment is due within 30 days (net 30),
  and late fees apply after that.`,
    );
  });

  it("returns to the depth of the line before", () => {
    expect(
      lay("We ship on Friday unless someone (who has seen the results in full) objects."),
    ).toBe(
      `We ship on Friday
  unless someone
    (who has seen the results in full)
  objects.`,
    );
  });
});

describe("rule 7: limits", () => {
  it("never goes deeper than 5", () => {
    expect(lay("If a b, c d unless e f when g h while i j until k l because m n.")).toBe(`If a b,
  c d
    unless e f
      when g h
        while i j
          until k l
          because m n.`);
  });
});

describe("real-world sentences", () => {
  it("stays on one line when nothing calls for a break", () => {
    for (const text of [
      "It was a long day.",
      "Yes.",
      "Please find the attached report for the third quarter.",
      "The function returns null for a missing key.",
      "Call me at 10:30 tomorrow.",
      "We met in Paris, France.",
      "Thank you for your time and consideration.",
    ]) {
      expect(lay(text)).toBe(text);
    }
  });

  it("lays out a colon block with a list", () => {
    expect(
      lay("The results were clear: the new method was faster, cheaper, and more accurate."),
    ).toBe(
      `The results were clear:
  the new method was faster,
  cheaper,
  and more accurate.`,
    );
  });

  it("lays out a long list in an email", () => {
    expect(
      lay("Please send me the signed contract, the invoice, and the bank details by Monday."),
    ).toBe(
      `Please send me the signed contract,
  the invoice,
  and the bank details by Monday.`,
    );
  });

  it("keeps an apposition on the line", () => {
    expect(lay("John, my brother, and Mary came.")).toBe("John, my brother, and Mary came.");
  });

  it("lays out instructions", () => {
    expect(
      lay("Preheat the oven to 200 degrees, then mix the flour, the sugar, and the eggs."),
    ).toBe(
      `Preheat the oven to 200 degrees,
  then mix the flour, the sugar, and the eggs.`,
    );
  });

  it("follows the rule even when an apposition looks like a list", () => {
    expect(lay("John, my brother, and Mary came to dinner.")).toBe(`John,
  my brother,
  and Mary came to dinner.`);
  });

  it("does not drop or reorder any token", () => {
    const tokens = sentence(
      "If the tests pass, we ship (after a final review by the whole team) unless: someone objects; then we wait, and wait.",
    );
    expect(layoutSentence(tokens).flatMap((s) => s.tokens)).toEqual(tokens);
  });

  it("returns nothing for an empty sentence", () => {
    expect(layoutSentence([])).toEqual([]);
  });
});

describe("branches", () => {
  it("returns to the depth of the if", () => {
    expect(
      lay(
        "If the tests pass, we ship on Friday unless someone objects, otherwise, if only the docs are broken, we ship anyway, but if the payment module fails, we stop.",
      ),
    ).toBe(`If the tests pass,
  we ship on Friday
    unless someone objects,
otherwise, if only the docs are broken,
  we ship anyway,
but if the payment module fails,
  we stop.`);
  });

  it("keeps a plain but in the body", () => {
    expect(lay("If it rains, we stay in, but nobody minds.")).toBe(`If it rains,
  we stay in,
  but nobody minds.`);
  });
});
