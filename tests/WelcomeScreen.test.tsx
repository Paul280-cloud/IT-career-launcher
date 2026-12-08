import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { WelcomeScreen } from "../src/screens/welcome/WelcomeScreen";

describe("WelcomeScreen", () => {
  it("renders the pitch and call-to-action links", () => {
    render(
      <MemoryRouter>
        <WelcomeScreen />
      </MemoryRouter>
    );

    expect(
      screen.getByText("Apply for IT jobs with a plan, not a guess.")
    ).toBeInTheDocument();
    expect(screen.getAllByText("Sign up").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Log in").length).toBeGreaterThan(0);
  });
});
