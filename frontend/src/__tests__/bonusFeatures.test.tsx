import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

function ThemeTester() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      Theme: {theme}
    </button>
  );
}

function ShortcutTester({ onOpen }: { onOpen: () => void }) {
  useKeyboardShortcuts({ onOpenShortcuts: onOpen });
  return <input type="search" aria-label="Search test" />;
}

describe("Bonus UI hooks", () => {
  it("toggles light and dark theme and persists data-theme attribute", () => {
    render(
      <ThemeProvider>
        <ThemeTester />
      </ThemeProvider>
    );

    const btn = screen.getByRole("button", { name: /Theme:/i });
    expect(btn).toHaveTextContent("Theme: light");
    fireEvent.click(btn);
    expect(btn).toHaveTextContent("Theme: dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(window.localStorage.getItem("r53_theme")).toBe("dark");
  });

  it("handles / search focus and ? shortcuts trigger outside text inputs", () => {
    const onOpen = vi.fn();
    render(<ShortcutTester onOpen={onOpen} />);

    fireEvent.keyDown(document.body, { key: "?" });
    expect(onOpen).toHaveBeenCalledTimes(1);

    // Should NOT fire ? when focused inside an input
    const input = screen.getByRole("searchbox");
    input.focus();
    fireEvent.keyDown(input, { key: "?" });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
