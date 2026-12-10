// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Home from "./page";

describe("home page", () => {
  it("shows the logo lockup and the product name", () => {
    render(<Home />);
    expect(screen.getByRole("img", { name: "Tumira" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Tumira" })).toBeInTheDocument();
  });

  it("shows a badge with text for every transfer status", () => {
    render(<Home />);
    const list = screen.getByRole("list", { name: "Transfer statuses" });
    const labels = within(list)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(labels).toEqual(["Pending", "Paid", "Failed", "Cancelled"]);
  });
});
