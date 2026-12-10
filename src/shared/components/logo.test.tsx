// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Logo } from "./logo";

describe("Logo", () => {
  it("has the product name as its accessible name", () => {
    render(<Logo />);
    expect(screen.getByRole("img", { name: "Tumira" })).toBeInTheDocument();
  });

  it("shows the wordmark by default", () => {
    render(<Logo />);
    expect(screen.getByRole("img", { name: "Tumira" })).toHaveTextContent("Tumira");
  });

  it("shows the mark alone without the wordmark, at the given size", () => {
    render(<Logo size={36} withWordmark={false} />);
    const logo = screen.getByRole("img", { name: "Tumira" });
    expect(logo).toHaveTextContent("");
    expect(logo.querySelector("svg")).toHaveAttribute("width", "36");
  });
});
