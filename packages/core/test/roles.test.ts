import { describe, expect, it } from "vite-plus/test";
import type { Group, Token } from "../src/types.ts";
import { assignRoles } from "../src/roles.ts";
import { sentence } from "./helpers.ts";

/** The coloured tokens of a sentence, as "text:role". */
function colored(text: string): string[] {
  return assignRoles(sentence(text))
    .filter((t) => t.role !== undefined)
    .map((t) => `${t.text}:${t.role}`);
}

/** Marks tokens [from, to] of a sentence as one group, as markGroups would. */
function grouped(text: string, kind: Group["kind"], from: number, to: number): Token[] {
  const tokens = sentence(text);
  const group: Group = { kind, start: tokens[from]?.start ?? 0, end: tokens[to]?.end ?? 0 };
  return tokens.map((t, k) => (k >= from && k <= to ? { ...t, group } : t));
}

const summary = (tokens: Token[]): string[] =>
  tokens.filter((t) => t.role !== undefined).map((t) => `${t.text}:${t.role}`);

describe("groups", () => {
  it("gives every token of a group the group's role, whatever the word", () => {
    // He said ( but not loudly ) twice
    expect(summary(assignRoles(grouped("He said (but not loudly) twice", "aside", 2, 6)))).toEqual([
      "(:aside",
      "but:aside",
      "not:aside",
      "loudly:aside",
      "):aside",
    ]);
    // She wrote " if and only if " 5 times
    expect(
      summary(assignRoles(grouped('She wrote "if and only if" 5 times', "quote", 2, 7))),
    ).toEqual([
      '":quote',
      "if:quote",
      "and:quote",
      "only:quote",
      "if:quote",
      '":quote',
      "5:number",
    ]);
  });

  it("does not mutate its input", () => {
    const tokens = sentence("It is not here");
    assignRoles(tokens);
    expect(tokens.every((t) => t.role === undefined)).toBe(true);
  });
});

describe("condition", () => {
  it("colours the usual conjunctions, in any case", () => {
    expect(colored("If it rains we stay")).toEqual(["If:condition"]);
    expect(colored("We stay unless it clears")).toEqual(["unless:condition"]);
    expect(colored("Wait until he leaves")).toEqual(["until:condition"]);
    expect(colored("Everyone came except Bob")).toEqual(["except:condition"]);
    expect(colored("Ask whether it works")).toEqual(["whether:condition"]);
    expect(colored("Take it. Otherwise we lose")).toEqual(["Otherwise:condition"]);
  });

  it("colours each word of a multi-word expression", () => {
    expect(colored("We go provided that it is dry")).toEqual([
      "provided:condition",
      "that:condition",
    ]);
    expect(colored("It works as long as you try")).toEqual([
      "as:condition",
      "long:condition",
      "as:condition",
    ]);
    expect(colored("We go even if it rains")).toEqual(["even:condition", "if:condition"]);
    expect(colored("Bring a coat in case it rains")).toEqual(["in:condition", "case:condition"]);
  });

  it("colours 'only' except as an adjective", () => {
    expect(colored("It opens only if you ask")).toEqual(["only:condition", "if:condition"]);
    expect(colored("He is the only one here")).toEqual([]);
    expect(colored("We only ship on Friday")).toEqual(["only:condition"]);
  });

  it("colours 'when' as a conjunction", () => {
    expect(colored("When it rains we stay")).toEqual(["When:condition"]);
    expect(colored("Call me whenever you can")).toEqual(["whenever:condition"]);
  });

  it("does not colour a relative 'when' or an embedded one", () => {
    expect(colored("It was the day when everything changed")).toEqual([]);
    expect(colored("I wonder when he left")).toEqual([]);
  });
});

describe("contrast", () => {
  it("colours the clear markers", () => {
    expect(colored("He tried but failed")).toEqual(["but:contrast"]);
    expect(colored("It works, however, slowly")).toEqual(["however:contrast"]);
    expect(colored("Although it hurt he smiled")).toEqual(["Although:contrast"]);
    expect(colored("It is red whereas that is blue")).toEqual(["whereas:contrast"]);
    expect(colored("He stayed despite the rain")).toEqual(["despite:contrast"]);
    expect(colored("Use this instead")).toEqual(["instead:contrast"]);
    expect(colored("Nevertheless, we won")).toEqual(["Nevertheless:contrast"]);
    expect(colored("He left even though it rained")).toEqual(["even:contrast", "though:contrast"]);
    expect(colored("He stayed in spite of the rain")).toEqual([
      "in:contrast",
      "spite:contrast",
      "of:contrast",
    ]);
  });

  it("does not colour 'but' meaning 'except'", () => {
    expect(colored("He ate nothing but bread")).toEqual(["nothing:negation"]);
    expect(colored("It was all but over")).toEqual([]);
    expect(colored("Anything but that")).toEqual([]);
    expect(colored("Not only fast but also cheap")).toEqual(["Not:negation", "only:condition"]);
  });

  it("does not colour 'as though'", () => {
    expect(colored("He acts as though he knew")).toEqual([]);
    expect(colored("It is fine, though")).toEqual(["though:contrast"]);
  });

  it("colours 'yet' only as a contrast", () => {
    expect(colored("It is old, yet it works")).toEqual(["yet:contrast"]);
    expect(colored("It is old, and yet it works")).toEqual(["and:addition", "yet:contrast"]);
    expect(colored("It is not done yet")).toEqual(["not:negation"]);
    expect(colored("Not yet.")).toEqual(["Not:negation"]);
    expect(colored("He has yet to arrive")).toEqual([]);
    expect(colored("Yet another bug")).toEqual([]);
  });

  it("colours 'still' only as a sentence opener", () => {
    expect(colored("Still, it works")).toEqual(["Still:contrast"]);
    expect(colored("He is still here")).toEqual([]);
  });

  it("colours 'while' only when it contrasts", () => {
    expect(colored("It is slow, while the other is fast")).toEqual(["while:contrast"]);
    expect(colored("While it is slow, it works")).toEqual(["While:contrast"]);
    expect(colored("Wait a while")).toEqual([]);
    expect(colored("He read while walking")).toEqual([]);
  });
});

describe("result", () => {
  it("colours the clear markers", () => {
    expect(colored("It rained, therefore we left")).toEqual(["therefore:result"]);
    expect(colored("It rained, so we left")).toEqual(["so:result"]);
    expect(colored("We left because it rained")).toEqual(["because:result"]);
    expect(colored("We left because of the rain")).toEqual(["because:result", "of:result"]);
    expect(colored("Hence the name")).toEqual(["Hence:result"]);
    expect(colored("It broke. Consequently we stopped")).toEqual(["Consequently:result"]);
    expect(colored("It broke, thus we stopped")).toEqual(["thus:result"]);
    expect(colored("We hurried so that we could win")).toEqual(["so:result", "that:result"]);
    expect(colored("As a result we stopped")).toEqual(["As:result", "a:result", "result:result"]);
    expect(colored("We trained in order to win")).toEqual([
      "in:result",
      "order:result",
      "to:result",
    ]);
  });

  it("does not colour 'so' as an intensifier or a pro-form", () => {
    expect(colored("It is so good")).toEqual([]);
    expect(colored("There are so many")).toEqual([]);
    expect(colored("So much for that")).toEqual([]);
    expect(colored("I think so")).toEqual([]);
    expect(colored("So far it works")).toEqual([]);
  });

  it("colours 'so' that opens a clause", () => {
    expect(colored("So, we left")).toEqual(["So:result"]);
    expect(colored("I was tired so I left")).toEqual(["so:result"]);
  });

  it("does not colour 'that' alone", () => {
    expect(colored("I know that he left")).toEqual([]);
  });

  it("colours 'then' as a consequence", () => {
    expect(colored("Open it, then read it")).toEqual(["then:result"]);
    expect(colored("If it breaks then we fix it")).toEqual(["If:condition", "then:result"]);
    expect(colored("Then we left")).toEqual(["Then:result"]);
  });

  it("does not colour 'then' as a time", () => {
    expect(colored("We met back then")).toEqual([]);
    expect(colored("Since then it works")).toEqual([]);
    expect(colored("Now and then we meet")).toEqual(["and:addition"]);
    expect(colored("Wait until then")).toEqual(["until:condition"]);
  });

  it("colours 'since' as a cause only when it is one", () => {
    expect(colored("We stay, since it is late")).toEqual(["since:result"]);
    expect(colored("Since it is late, we stay")).toEqual(["Since:result"]);
    expect(colored("It works since 2019")).toEqual(["2019:number"]);
    expect(colored("It works since Monday")).toEqual([]);
    expect(colored("It works since then")).toEqual([]);
  });

  it("does not colour 'thus far'", () => {
    expect(colored("It works thus far")).toEqual([]);
  });
});

describe("question", () => {
  it("always colours 'what', 'why' and 'how'", () => {
    expect(colored("What is it?")).toEqual(["What:question"]);
    expect(colored("Why did it fail?")).toEqual(["Why:question"]);
    expect(colored("Show how it works")).toEqual(["how:question"]);
    expect(colored("I know what he did")).toEqual(["what:question"]);
  });

  it("colours 'who', 'where', 'which' and 'when' that ask", () => {
    expect(colored("Who left?")).toEqual(["Who:question"]);
    expect(colored("Where is it?")).toEqual(["Where:question"]);
    expect(colored("Which one do you want?")).toEqual(["Which:question"]);
    expect(colored("When do we leave?")).toEqual(["When:question"]);
    expect(colored("Do you know who left?")).toEqual(["who:question"]);
  });

  it("does not colour relative 'who', 'where' and 'which'", () => {
    expect(colored("The man who left was tall")).toEqual([]);
    expect(colored("The town where I live is small")).toEqual([]);
    expect(colored("It broke, which was bad")).toEqual([]);
    expect(colored("Is that the man who left?")).toEqual([]);
  });
});

describe("addition", () => {
  it("colours 'and', 'or', 'nor' and 'as well as'", () => {
    expect(colored("Bread and butter")).toEqual(["and:addition"]);
    expect(colored("Tea or coffee")).toEqual(["or:addition"]);
    expect(colored("Not tea nor coffee")).toEqual(["Not:negation", "nor:addition"]);
    expect(colored("Bread as well as butter")).toEqual([
      "as:addition",
      "well:addition",
      "as:addition",
    ]);
  });
});

describe("negation", () => {
  it("colours negative words", () => {
    expect(colored("It is not here")).toEqual(["not:negation"]);
    expect(colored("He never came")).toEqual(["never:negation"]);
    expect(colored("No way")).toEqual(["No:negation"]);
    expect(colored("None came")).toEqual(["None:negation"]);
    expect(colored("Nothing works")).toEqual(["Nothing:negation"]);
    expect(colored("Nobody knew")).toEqual(["Nobody:negation"]);
    expect(colored("Neither came")).toEqual(["Neither:negation"]);
    expect(colored("Go without it")).toEqual(["without:negation"]);
    expect(colored("It cannot work")).toEqual(["cannot:negation"]);
  });

  it("colours n't contractions with either apostrophe", () => {
    expect(colored("It doesn't work")).toEqual(["doesn't:negation"]);
    expect(colored("It doesn’t work")).toEqual(["doesn’t:negation"]);
    expect(colored("I can't go")).toEqual(["can't:negation"]);
  });

  it("does not colour 'No.' before a number", () => {
    expect(colored("See No. 5 here")).toEqual(["5:number"]);
  });
});

describe("number", () => {
  it("colours digits, decimals, times and ordinals", () => {
    expect(colored("We have 42 cats")).toEqual(["42:number"]);
    expect(colored("It costs 5.50 today")).toEqual(["5.50:number"]);
    expect(colored("Meet at 10:30 sharp")).toEqual(["10:30:number"]);
    expect(colored("He came 3rd")).toEqual(["3rd:number"]);
    expect(colored("In 1990s")).toEqual(["1990s:number"]);
  });

  it("colours money, percentages and thousands separators", () => {
    expect(colored("It costs $5.50 today")).toEqual(["$5.50:number"]);
    expect(colored("It rose 50%")).toEqual(["50%:number"]);
    expect(colored("It has 1,000 users")).toEqual(["1,000:number"]);
    expect(colored("It rose 50 percent")).toEqual(["50:number", "percent:number"]);
  });

  it("colours am and pm after a time", () => {
    expect(colored("At 5 pm we met")).toEqual(["5:number", "pm:number"]);
  });

  it("colours spelled-out numbers from two", () => {
    expect(colored("Two cats")).toEqual(["Two:number"]);
    expect(colored("Seven dwarfs")).toEqual(["Seven:number"]);
    expect(colored("Twenty-one pilots")).toEqual(["Twenty-one:number"]);
    expect(colored("A hundred reasons")).toEqual(["hundred:number"]);
    expect(colored("One hundred reasons")).toEqual(["One:number", "hundred:number"]);
  });

  it("does not colour 'one' as a pronoun", () => {
    expect(colored("One should rest")).toEqual([]);
    expect(colored("The red one")).toEqual([]);
  });

  it("does not colour a lone dollar sign or percent sign", () => {
    expect(colored("Use the $ sign")).toEqual([]);
    expect(colored("Use the % sign")).toEqual([]);
  });
});
