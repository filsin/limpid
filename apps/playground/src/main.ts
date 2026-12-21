import { analyze, toText } from "@limpid/core";

const source = document.querySelector<HTMLTextAreaElement>("#source")!;
const output = document.querySelector<HTMLPreElement>("#output")!;
const render = () => {
  output.textContent = toText(analyze(source.value));
};
source.addEventListener("input", render);
render();
