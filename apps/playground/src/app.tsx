import { analyze } from "@limpid/core";
import { cn } from "cn";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OutputPane } from "./components/output-pane.tsx";
import { SourcePane } from "./components/source-pane.tsx";
import { Toolbar } from "./components/toolbar.tsx";
import type { OutputEditor } from "./output.ts";
import type { Range } from "./logic.ts";
import { loadState, saveState } from "./state.ts";
import type { State } from "./state.ts";

export function App() {
  const [state, setState] = useState(loadState);
  /** Source range of the line hovered on the right, painted on the left. */
  const [active, setActive] = useState<Range>();
  /** Selection on the left, painted on the right. */
  const [caret, setCaret] = useState<Range>();
  const editor = useRef<OutputEditor>(null);

  const update = useCallback(
    (change: Partial<State>) => setState((s) => ({ ...s, ...change })),
    [],
  );
  const setEdited = useCallback((edited?: string) => update({ edited }), [update]);
  useEffect(() => saveState(state), [state]);

  // No width: the editor folds long lines on screen, so none of its breaks end up in a copy.
  const doc = useMemo(() => analyze(state.text), [state.text]);

  return (
    <div className="flex h-dvh flex-col gap-3 p-3 md:gap-4 md:p-4">
      <Toolbar state={state} update={update} editor={editor} />
      <main
        className={cn(
          "grid min-h-0 flex-1 gap-3 md:gap-4",
          !state.reading && "grid-rows-2 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-1",
        )}
      >
        {!state.reading && (
          <SourcePane
            text={state.text}
            active={active}
            onText={(text) => update({ text })}
            onCaret={setCaret}
          />
        )}
        <OutputPane
          ref={editor}
          doc={doc}
          version={state.edited}
          caret={state.reading ? undefined : caret}
          styles={state.styles}
          onEdited={setEdited}
          onActive={setActive}
        />
      </main>
    </div>
  );
}
